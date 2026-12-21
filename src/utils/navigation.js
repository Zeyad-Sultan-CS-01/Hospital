import { ROLES } from '../models/enums.js';

/**
 * Role-specific sidebar navigation. Kept in one place so the layout stays a
 * consistent shell across roles while the links themselves differ.
 *
 * `end` mirrors NavLink's exact-match flag (used for home links so they are not
 * marked active on their sub-pages).
 */
const NAV_BY_ROLE = Object.freeze({
  [ROLES.PATIENT]: [
    { to: '/dashboard', label: 'لوحة التحكم', icon: 'home', end: true },
    { to: '/appointments', label: 'مواعيدي', icon: 'calendar' },
    { to: '/record', label: 'ملفي الطبي', icon: 'file' },
    { to: '/', label: 'التخصصات والأطباء', icon: 'search', end: true },
  ],
  [ROLES.RECEPTION]: [
    { to: '/reception', label: 'لوحة الاستقبال', icon: 'home', end: true },
    { to: '/reception/archive', label: 'الأرشيف', icon: 'archive' },
    { to: '/reception/scan', label: 'مسح QR الموعد', icon: 'scan' },
    { to: '/reception/book', label: 'حجز يدوي', icon: 'plus' },
  ],
  [ROLES.DOCTOR]: [{ to: '/doctor', label: 'لوحة الطبيب', icon: 'home', end: true }],
});

/** @param {string|null} role */
export function getNavItems(role) {
  return NAV_BY_ROLE[role] ?? [];
}
