/**
 * Group a flat list of slots into [date, slots] pairs sorted chronologically.
 * @param {import('../models/index.js').TimeSlot[]|null|undefined} slots
 * @returns {[string, import('../models/index.js').TimeSlot[]][]}
 */
export function groupSlotsByDate(slots) {
  const map = new Map();
  (slots ?? []).forEach((slot) => {
    if (!map.has(slot.date)) map.set(slot.date, []);
    map.get(slot.date).push(slot);
  });
  return [...map.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => [
      date,
      [...items].sort((a, b) => a.startTime.localeCompare(b.startTime)),
    ]);
}

/**
 * Drop slots whose start time is already in the past (only affects today).
 * Past slots must never be bookable, so screens filter them before rendering.
 * @param {import('../models/index.js').TimeSlot[]|null|undefined} slots
 * @returns {import('../models/index.js').TimeSlot[]}
 */
export function filterUpcomingSlots(slots) {
  const now = new Date();
  const nowISO = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
  ].join('-');
  const nowMinutes = now.getHours() * 60 + now.getMinutes();

  return (slots ?? []).filter((slot) => {
    if (slot.date > nowISO) return true;
    if (slot.date < nowISO) return false;
    const [hours, minutes] = String(slot.startTime).split(':').map(Number);
    return hours * 60 + minutes > nowMinutes;
  });
}

/**
 * Group only the upcoming (not-yet-past) slots by date.
 * @param {import('../models/index.js').TimeSlot[]|null|undefined} slots
 */
export function groupUpcomingSlotsByDate(slots) {
  return groupSlotsByDate(filterUpcomingSlots(slots));
}
