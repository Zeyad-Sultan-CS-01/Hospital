import { describe, expect, it } from 'vitest';
import { filterAppointmentsByRange } from './appointments.js';

const appointments = [
  { id: 'past', date: '2030-04-09' },
  { id: 'today', date: '2030-04-10' },
  { id: 'future', date: '2030-04-11' },
];

describe('filterAppointmentsByRange', () => {
  it('keeps only local-date appointments for the today section', () => {
    expect(filterAppointmentsByRange(appointments, 'today', '2030-04-10')).toEqual([
      appointments[1],
    ]);
  });

  it('shows only dates after today in the upcoming section', () => {
    expect(filterAppointmentsByRange(appointments, 'upcoming', '2030-04-10')).toEqual([
      appointments[2],
    ]);
  });

  it('includes past, current, and future dates in all appointments', () => {
    expect(filterAppointmentsByRange(appointments, 'all', '2030-04-10')).toEqual(appointments);
  });
});
