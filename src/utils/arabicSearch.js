export function normalizeArabicSearch(value) {
  return String(value ?? '')
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word.length > 2 && word.startsWith('ال') ? word.slice(2) : word))
    .join(' ');
}

export function matchesArabicSearch(haystack, query) {
  const normalizedQuery = normalizeArabicSearch(query);
  if (!normalizedQuery) return true;
  return normalizeArabicSearch(haystack).includes(normalizedQuery);
}
