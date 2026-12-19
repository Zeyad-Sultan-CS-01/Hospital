/**
 * Client-side id helpers for mock/demo records.
 * These are NOT security primitives — they only need to be unique enough
 * for the in-memory data layer.
 */

/**
 * @param {string} [prefix]
 * @returns {string}
 */
export function generateId(prefix = 'id') {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

/** Human-friendly booking number, e.g. "BK-7F3K9A". @returns {string} */
export function generateBookingNumber() {
  const random = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `BK-${random}`;
}
