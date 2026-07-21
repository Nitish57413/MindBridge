/**
 * Anonymous alias generator — plan §8
 * Generates unique, nature-themed aliases like "Quiet Willow", "Mellow Brook".
 * Aliases are assigned per user per room (same user = same alias in same room).
 * Different rooms give a different alias (no cross-room tracking by peers).
 */

const ADJECTIVES = [
  'Quiet', 'Mellow', 'Silver', 'Golden', 'Gentle', 'Soft', 'Bright', 'Calm',
  'Drifting', 'Morning', 'Evening', 'Azure', 'Jade', 'Misty', 'Serene',
  'Amber', 'Velvet', 'Wandering', 'Distant', 'Flowing', 'Hidden', 'Still',
  'Warm', 'Cool', 'Tender', 'Ancient', 'Slow', 'Steady', 'Humble', 'Open',
];

const NOUNS = [
  'Willow', 'Brook', 'Fern', 'Cloud', 'Wave', 'Maple', 'Pine', 'River',
  'Moon', 'Star', 'Breeze', 'Harbor', 'Meadow', 'Stone', 'Tide', 'Birch',
  'Ember', 'Flame', 'Pebble', 'Canyon', 'Driftwood', 'Glacier', 'Mist',
  'Lantern', 'Compass', 'Anchor', 'Shore', 'Hollow', 'Crest', 'Reef',
];

/**
 * Generate a random alias not already used in the room.
 * Tries up to 50 combinations before appending a short number suffix.
 *
 * @param {string[]} usedAliases - aliases already taken in the room
 * @returns {string}
 */
function generateAlias(usedAliases = []) {
  const usedSet = new Set(usedAliases);

  for (let attempt = 0; attempt < 50; attempt++) {
    const adj  = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
    const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
    const alias = `${adj} ${noun}`;
    if (!usedSet.has(alias)) return alias;
  }

  // Fallback: append a 3-digit suffix
  const adj  = ADJECTIVES[Math.floor(Math.random() * ADJECTIVES.length)];
  const noun = NOUNS[Math.floor(Math.random() * NOUNS.length)];
  return `${adj} ${noun} ${Math.floor(Math.random() * 900 + 100)}`;
}

/**
 * Assign an avatar icon from a fixed set of Material Symbols.
 * Mapped deterministically from the alias so it's consistent for a session.
 */
const AVATAR_ICONS = [
  'spa', 'water_drop', 'cloud', 'eco', 'forest', 'waves',
  'star', 'flare', 'blur_on', 'brightness_5', 'wb_sunny', 'bedtime',
];

function aliasToIcon(alias) {
  let hash = 0;
  for (const ch of alias) hash = (hash * 31 + ch.charCodeAt(0)) & 0xffffffff;
  return AVATAR_ICONS[Math.abs(hash) % AVATAR_ICONS.length];
}

const AVATAR_COLORS = [
  'surface-blue',    'surface-sage',    'surface-lavender',
  'surface-warm',    'secondary-container', 'primary-fixed',
];

function aliasToColor(alias) {
  let hash = 5381;
  for (const ch of alias) hash = ((hash << 5) + hash) + ch.charCodeAt(0);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

module.exports = { generateAlias, aliasToIcon, aliasToColor };
