/**
 * Alias utility functions — client-side mirror of server's aliasGenerator.js
 * These are deterministic: same alias always maps to the same icon/color.
 * Safe to run client-side (no secret data involved).
 */

const AVATAR_ICONS = [
  'spa', 'water_drop', 'cloud', 'eco', 'forest', 'waves',
  'star', 'flare', 'blur_on', 'brightness_5', 'wb_sunny', 'bedtime',
];

const AVATAR_COLORS = [
  'surface-blue', 'surface-sage', 'surface-lavender',
  'surface-warm', 'secondary-container', 'primary-fixed',
];

function hashString(s) {
  let hash = 5381;
  for (const ch of s) hash = ((hash << 5) + hash) + ch.charCodeAt(0);
  return Math.abs(hash);
}

export function aliasToIcon(alias) {
  return AVATAR_ICONS[hashString(alias) % AVATAR_ICONS.length];
}

export function aliasToColor(alias) {
  return AVATAR_COLORS[(hashString(alias) * 31) % AVATAR_COLORS.length];
}
