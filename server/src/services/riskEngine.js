const sentiment = require('sentiment');

const analyzer = new sentiment();

// ── Keyword flags for self-harm / crisis content (plan §7) ──────────────────
const CRISIS_KEYWORDS = [
  'suicide', 'suicidal', 'kill myself', 'end my life', 'want to die',
  'no reason to live', 'self-harm', 'hurt myself', 'cutting', 'overdose',
  'hopeless', 'worthless', 'can\'t go on', 'give up on life',
];

/**
 * Compute risk score (0-100) from a check-in.
 *
 * Plan §7 weighted rule-based approach:
 *   score = sum(factor * weight)
 *
 * Factors:
 *  1. moodDecline  — current mood score vs 7-day average
 *  2. missedCheckins — days without check-in in the last 7 days
 *  3. keywordFlags — crisis keywords detected in journalText
 *  4. energyLevel  — low energy contribution
 *  5. sleepQuality — sleep hours deviation from 7h target
 *
 * Returns { score (0-100), factors[], sentimentScore }
 */
function computeRiskScore(checkin, recentCheckins, config) {
  const weights = config?.weights || {
    moodDecline:    35,
    missedCheckins: 20,
    keywordFlags:   25,
    energyLevel:    10,
    sleepQuality:   10,
  };

  const factors = [];
  let totalScore = 0;

  // ── 1. Mood decline (weight: 35) ─────────────────────────────────────────
  // Current mood score → invert to risk (10 = great = 0 risk, 1 = awful = 100 risk)
  const moodRisk = ((10 - checkin.moodScore) / 9) * 100;

  // If we have history, amplify if mood is declining
  let moodDeclineBonus = 0;
  if (recentCheckins.length >= 3) {
    const recent3Avg = recentCheckins.slice(0, 3).reduce((s, c) => s + c.moodScore, 0) / 3;
    const prevAvg    = recentCheckins.slice(3).reduce((s, c) => s + c.moodScore, 0) / Math.max(recentCheckins.slice(3).length, 1);
    if (recent3Avg < prevAvg) {
      moodDeclineBonus = Math.min(20, (prevAvg - recent3Avg) * 5); // up to 20 pts bonus
    }
  }

  const moodContribution = Math.min(100, moodRisk + moodDeclineBonus);
  factors.push({ factor: 'moodDecline', weight: weights.moodDecline / 100, value: moodContribution });
  totalScore += (moodContribution * weights.moodDecline) / 100;

  // ── 2. Missed check-ins in last 7 days (weight: 20) ──────────────────────
  const uniqueDates = new Set(
    recentCheckins.map((c) => new Date(c.createdAt).toISOString().slice(0, 10))
  );
  const missedDays = Math.max(0, 7 - uniqueDates.size);
  const missedRisk = (missedDays / 7) * 100;
  factors.push({ factor: 'missedCheckins', weight: weights.missedCheckins / 100, value: missedRisk });
  totalScore += (missedRisk * weights.missedCheckins) / 100;

  // ── 3. Keyword flags in journal (weight: 25) ──────────────────────────────
  let keywordRisk = 0;
  let sentimentScore = 0;
  if (checkin.journalText) {
    const text = checkin.journalText.toLowerCase();
    const foundKeywords = CRISIS_KEYWORDS.filter((kw) => text.includes(kw));
    keywordRisk = Math.min(100, foundKeywords.length * 35);

    // Sentiment analysis (positive = low risk, negative = higher risk)
    const result = analyzer.analyze(checkin.journalText);
    sentimentScore = result.comparative; // range ~ -5 to +5
    const sentimentRisk = Math.max(0, (-sentimentScore / 5) * 100);
    keywordRisk = Math.max(keywordRisk, sentimentRisk * 0.5); // sentiment is secondary signal
  }
  factors.push({ factor: 'keywordFlags', weight: weights.keywordFlags / 100, value: keywordRisk });
  totalScore += (keywordRisk * weights.keywordFlags) / 100;

  // ── 4. Energy level (weight: 10) ─────────────────────────────────────────
  const energyRisk = checkin.energyLevel != null
    ? ((10 - checkin.energyLevel) / 9) * 100
    : 50; // unknown = moderate risk
  factors.push({ factor: 'energyLevel', weight: weights.energyLevel / 100, value: energyRisk });
  totalScore += (energyRisk * weights.energyLevel) / 100;

  // ── 5. Sleep quality (weight: 10) ─────────────────────────────────────────
  const TARGET_SLEEP = 7;
  const sleepRisk = checkin.sleepHours != null
    ? Math.min(100, Math.abs(checkin.sleepHours - TARGET_SLEEP) * 15)
    : 30; // unknown = mild risk
  factors.push({ factor: 'sleepQuality', weight: weights.sleepQuality / 100, value: sleepRisk });
  totalScore += (sleepRisk * weights.sleepQuality) / 100;

  return {
    score:         Math.round(Math.min(100, Math.max(0, totalScore))),
    factors,
    sentimentScore,
  };
}

/**
 * Map a numeric score to a risk level using configurable thresholds.
 */
function scoreToLevel(score, thresholds) {
  const t = thresholds || { moderate: 40, high: 70, critical: 90 };
  if (score >= t.critical) return 'critical';
  if (score >= t.high)     return 'high';
  if (score >= t.moderate) return 'moderate';
  return 'low';
}

module.exports = { computeRiskScore, scoreToLevel, CRISIS_KEYWORDS };
