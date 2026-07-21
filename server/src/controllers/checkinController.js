const Checkin = require('../models/Checkin');
const { encrypt, decrypt } = require('../utils/crypto');
const { queueRiskScoreJob } = require('../jobs/queues');
const { createError } = require('../middleware/errorHandler');

const EDIT_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
const PAGE_SIZE = 20;

const ALLOWED_TAGS = [
  'sleep', 'anxious', 'energetic', 'lonely', 'calm', 'focused',
  'work', 'family', 'health', 'exercise', 'social', 'money', 'grateful',
  'stressed', 'sad', 'hopeful', 'tired', 'motivated',
];

// ── Helpers ───────────────────────────────────────────────────────────────

function encryptJournal(text) {
  if (!text || !text.trim()) return null;
  return encrypt(text.trim());
}

function decryptJournal(encrypted) {
  if (!encrypted) return null;
  try {
    return decrypt(encrypted);
  } catch {
    return null; // key rotation — return null rather than crashing
  }
}

function sanitizeCheckin(doc) {
  const obj = doc.toObject ? doc.toObject() : { ...doc };
  return {
    _id:               obj._id,
    userId:            obj.userId,
    moodScore:         obj.moodScore,
    tags:              obj.tags,
    journalText:       obj.journalText, // already decrypted by caller
    sleepHours:        obj.sleepHours,
    energyLevel:       obj.energyLevel,
    isEditable:        obj.editWindowExpires ? new Date() < new Date(obj.editWindowExpires) : false,
    createdAt:         obj.createdAt,
    updatedAt:         obj.updatedAt,
  };
}

/**
 * Build a streak object from an array of check-in dates (UTC).
 */
function computeStreak(checkins) {
  // Unique UTC dates (YYYY-MM-DD) sorted ascending
  const dateSet = new Set(
    checkins.map((c) => new Date(c.createdAt).toISOString().slice(0, 10))
  );
  const dates = [...dateSet].sort();

  // Current streak — walk backward from today
  let currentStreak = 0;
  const today = new Date().toISOString().slice(0, 10);
  let cursor = today;
  while (dateSet.has(cursor)) {
    currentStreak++;
    const d = new Date(cursor);
    d.setUTCDate(d.getUTCDate() - 1);
    cursor = d.toISOString().slice(0, 10);
  }

  // Longest streak — scan sorted dates
  let longest = 0, run = 0;
  for (let i = 0; i < dates.length; i++) {
    if (i === 0) { run = 1; continue; }
    const prev = new Date(dates[i - 1]);
    const curr = new Date(dates[i]);
    const diff = (curr - prev) / (1000 * 60 * 60 * 24);
    run = diff === 1 ? run + 1 : 1;
    if (run > longest) longest = run;
  }
  if (run > longest) longest = run;
  if (dates.length > 0 && longest === 0) longest = 1;

  // Last 7 days checkin status
  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setUTCDate(d.getUTCDate() - (6 - i));
    const dateStr = d.toISOString().slice(0, 10);
    return { date: dateStr, checked: dateSet.has(dateStr) };
  });

  return { currentStreak, longestStreak: longest, totalCheckins: checkins.length, last7 };
}

// ── 1. POST /api/checkins ─────────────────────────────────────────────────
async function create(req, res, next) {
  try {
    const { moodScore, tags = [], journalText, sleepHours, energyLevel } = req.body;

    if (!moodScore || moodScore < 1 || moodScore > 10) {
      return next(createError('moodScore must be between 1 and 10', 400));
    }
    const cleanTags = (tags || []).filter((t) => ALLOWED_TAGS.includes(t.toLowerCase()));

    const editExpires = new Date(Date.now() + EDIT_WINDOW_MS);

    const checkin = await Checkin.create({
      userId:            req.user._id,
      moodScore:         Number(moodScore),
      tags:              cleanTags,
      journalText:       encryptJournal(journalText),
      sleepHours:        sleepHours != null ? Number(sleepHours) : null,
      energyLevel:       energyLevel != null ? Number(energyLevel) : null,
      editWindowExpires: editExpires,
    });

    // Queue risk scoring (non-blocking — don't fail if queue is down)
    queueRiskScoreJob(checkin._id, checkin.userId).catch((err) =>
      console.error('[Queue] Failed to enqueue risk job:', err.message)
    );

    const result = sanitizeCheckin(checkin);
    result.journalText = decryptJournal(checkin.journalText);

    return res.status(201).json({ success: true, checkin: result });
  } catch (err) {
    next(err);
  }
}

// ── 2. GET /api/checkins/me ───────────────────────────────────────────────
async function getMyCheckins(req, res, next) {
  try {
    const page  = Math.max(1, parseInt(req.query.page) || 1);
    const limit = Math.min(50, parseInt(req.query.limit) || PAGE_SIZE);
    const skip  = (page - 1) * limit;

    const [checkins, total] = await Promise.all([
      Checkin.find({ userId: req.user._id, isDeleted: false })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Checkin.countDocuments({ userId: req.user._id, isDeleted: false }),
    ]);

    const decrypted = checkins.map((c) => ({
      ...sanitizeCheckin(c),
      journalText: decryptJournal(c.journalText),
    }));

    return res.status(200).json({
      success: true,
      checkins: decrypted,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
        hasMore: skip + limit < total,
      },
    });
  } catch (err) {
    next(err);
  }
}

// ── 3. GET /api/checkins/streak/me ───────────────────────────────────────
async function getMyStreak(req, res, next) {
  try {
    // Fetch only createdAt for efficiency
    const checkins = await Checkin.find(
      { userId: req.user._id, isDeleted: false },
      { createdAt: 1 }
    ).lean();

    const streak = computeStreak(checkins);
    return res.status(200).json({ success: true, ...streak });
  } catch (err) {
    next(err);
  }
}

// ── 4. GET /api/checkins/:id ─────────────────────────────────────────────
async function getOne(req, res, next) {
  try {
    const checkin = await Checkin.findOne({
      _id: req.params.id,
      userId: req.user._id,
      isDeleted: false,
    }).lean();

    if (!checkin) return next(createError('Check-in not found', 404));

    const result = {
      ...sanitizeCheckin(checkin),
      journalText: decryptJournal(checkin.journalText),
    };

    return res.status(200).json({ success: true, checkin: result });
  } catch (err) {
    next(err);
  }
}

// ── 5. PUT /api/checkins/:id ─────────────────────────────────────────────
async function update(req, res, next) {
  try {
    const checkin = await Checkin.findOne({
      _id: req.params.id,
      userId: req.user._id,
      isDeleted: false,
    });

    if (!checkin) return next(createError('Check-in not found', 404));

    // Enforce 24-hour edit window
    if (checkin.editWindowExpires && new Date() > checkin.editWindowExpires) {
      return next(createError('Edit window has closed — check-ins can only be edited within 24 hours', 403));
    }

    const { moodScore, tags, journalText, sleepHours, energyLevel } = req.body;

    if (moodScore != null && (moodScore < 1 || moodScore > 10)) {
      return next(createError('moodScore must be between 1 and 10', 400));
    }

    if (moodScore  != null) checkin.moodScore   = Number(moodScore);
    if (tags       != null) checkin.tags        = tags.filter((t) => ALLOWED_TAGS.includes(t.toLowerCase()));
    if (journalText != null) checkin.journalText = encryptJournal(journalText);
    if (sleepHours != null) checkin.sleepHours  = Number(sleepHours);
    if (energyLevel != null) checkin.energyLevel = Number(energyLevel);

    await checkin.save();

    const result = {
      ...sanitizeCheckin(checkin),
      journalText: decryptJournal(checkin.journalText),
    };

    return res.status(200).json({ success: true, checkin: result });
  } catch (err) {
    next(err);
  }
}

// ── 6. DELETE /api/checkins/:id (soft delete) ────────────────────────────
async function remove(req, res, next) {
  try {
    const checkin = await Checkin.findOne({
      _id: req.params.id,
      userId: req.user._id,
      isDeleted: false,
    });

    if (!checkin) return next(createError('Check-in not found', 404));

    checkin.isDeleted = true;
    checkin.deletedAt = new Date();
    await checkin.save();

    return res.status(200).json({ success: true, message: 'Check-in deleted' });
  } catch (err) {
    next(err);
  }
}

module.exports = { create, getMyCheckins, getMyStreak, getOne, update, remove };
