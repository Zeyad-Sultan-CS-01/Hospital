import { todayISO } from './format.js';

function parseISO(value) {
  return new Date(`${value}T00:00:00`);
}

function toISO(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function addDays(value, amount) {
  const date = parseISO(value);
  date.setDate(date.getDate() + amount);
  return toISO(date);
}

export function getDayRange(date = todayISO()) {
  return { start: date, end: date };
}

export function getWeekRange(date = todayISO()) {
  const day = parseISO(date).getDay();
  const daysSinceSaturday = (day + 1) % 7;
  const start = addDays(date, -daysSinceSaturday);
  return { start, end: addDays(start, 6) };
}

export function getMonthRange(date = todayISO()) {
  const current = parseISO(date);
  const start = new Date(current.getFullYear(), current.getMonth(), 1);
  const end = new Date(current.getFullYear(), current.getMonth() + 1, 0);
  return { start: toISO(start), end: toISO(end) };
}
