const Resource = require('../models/Resource');
const { createError } = require('../middleware/errorHandler');

// ── 1. GET /api/resources ─────────────────────────────────────────────────
async function listResources(req, res, next) {
  try {
    const { type, category, q, featured, page = 1, limit = 20 } = req.query;
    const filter = { isPublished: true };
    if (type)     filter.type = type;
    if (category) filter.category = category;
    if (featured === 'true') filter.isFeatured = true;
    if (q) {
      // Text search when MongoDB text index is available
      filter.$text = { $search: q };
    }

    const skip = (Math.max(1, Number(page)) - 1) * Math.min(50, Number(limit));
    const [resources, total] = await Promise.all([
      Resource.find(filter)
        .sort({ isFeatured: -1, createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .lean(),
      Resource.countDocuments(filter),
    ]);

    return res.json({
      success: true,
      resources,
      pagination: { page: Number(page), limit: Number(limit), total },
    });
  } catch (err) { next(err); }
}

// ── 2. GET /api/resources/:id ─────────────────────────────────────────────
async function getResource(req, res, next) {
  try {
    const resource = await Resource.findOne({ _id: req.params.id, isPublished: true }).lean();
    if (!resource) return next(createError('Resource not found', 404));

    // Increment view count (fire-and-forget)
    Resource.findByIdAndUpdate(req.params.id, { $inc: { viewCount: 1 } }).catch(() => {});

    return res.json({ success: true, resource });
  } catch (err) { next(err); }
}

// ── 3. POST /api/resources — admin creates ────────────────────────────────
async function createResource(req, res, next) {
  try {
    const { title, type, category = [], content, url, tags = [], duration, isFeatured } = req.body;
    if (!title?.trim()) return next(createError('title is required', 400));
    if (!type)          return next(createError('type is required', 400));

    const resource = await Resource.create({
      title: title.trim(),
      type,
      category: Array.isArray(category) ? category : [category],
      content: content || '',
      url: url || null,
      tags: Array.isArray(tags) ? tags : [],
      duration: duration || null,
      isFeatured: !!isFeatured,
      addedBy: req.user._id,
    });

    return res.status(201).json({ success: true, resource });
  } catch (err) { next(err); }
}

// ── 4. PUT /api/resources/:id — admin updates ─────────────────────────────
async function updateResource(req, res, next) {
  try {
    const resource = await Resource.findById(req.params.id);
    if (!resource) return next(createError('Resource not found', 404));

    const fields = ['title', 'type', 'category', 'content', 'url', 'tags', 'duration', 'isFeatured', 'isPublished'];
    for (const f of fields) {
      if (req.body[f] !== undefined) resource[f] = req.body[f];
    }
    await resource.save();
    return res.json({ success: true, resource });
  } catch (err) { next(err); }
}

// ── 5. DELETE /api/resources/:id — admin removes ──────────────────────────
async function deleteResource(req, res, next) {
  try {
    const resource = await Resource.findByIdAndDelete(req.params.id);
    if (!resource) return next(createError('Resource not found', 404));
    return res.json({ success: true, message: 'Resource deleted' });
  } catch (err) { next(err); }
}

module.exports = { listResources, getResource, createResource, updateResource, deleteResource };
