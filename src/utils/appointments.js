/**
 * Filter appointment records by their local ISO calendar date.
 * @param {import('../models/index.js').Appointment[]} appointments
 * @param {'today'|'upcoming'|'all'} range
 * @param {string} today Local YYYY-MM-DD date
 */
export function filterAppointmentsByRange(appointments, range, today) {
  if (range === 'today') return appointments.filter((item) => item.date === today);
  if (range === 'upcoming') return appointments.filter((item) => item.date > today);
  return appointments;
}
