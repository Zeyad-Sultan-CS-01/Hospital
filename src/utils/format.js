/**
 * Date & string formatting helpers.
 * Latin numerals are forced so dates stay consistent in a technical UI.
 */

const AR_DATE = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const AR_DATE_SHORT = new Intl.DateTimeFormat('ar-EG-u-nu-latn', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/** @param {string} isoDate YYYY-MM-DD */
export function formatArabicDate(isoDate) {
  if (!isoDate) return '';
  const date = new Date(`${isoDate}T00:00:00`);
  return Number.isNaN(date.getTime()) ? isoDate : AR_DATE.format(date);
}

/** @param {string} isoDate YYYY-MM-DD */
export function formatArabicDateShort(isoDate) {
  if (!isoDate) return '';
  const date = new Date(`${isoDate}T00:00:00`);
  return Number.isNaN(date.getTime()) ? isoDate : AR_DATE_SHORT.format(date);
}

/** Today as YYYY-MM-DD in local time. */
export function todayISO() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/**
 * Mask the middle of a phone number for privacy (e.g. 0512***678).
 * Search still matches on the full value.
 * @param {string} phone
 */
export function maskPhone(phone) {
  const value = String(phone ?? '');
  if (value.length < 7) return value;
  return `${value.slice(0, 4)}***${value.slice(-3)}`;
}
