import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { ROLES } from '../models/enums.js';
import { useAuth } from './useAuth.js';
import { roleHomePath } from '../utils/labels.js';

/**
 * Home crumb for the current visitor: the role's own landing page when signed
 * in, otherwise the public catalog.
 * @param {string|null} role
 * @param {boolean} isAuthenticated
 */
function rootCrumb(role, isAuthenticated) {
  if (!isAuthenticated) return { label: 'التخصصات والأطباء', to: '/' };
  switch (role) {
    case ROLES.PATIENT:
      return { label: 'لوحة التحكم', to: '/dashboard' };
    case ROLES.RECEPTION:
      return { label: 'لوحة الاستقبال', to: '/reception' };
    case ROLES.DOCTOR:
      return { label: 'لوحة الطبيب', to: '/doctor' };
    default:
      return { label: 'الرئيسية', to: '/' };
  }
}

/**
 * Route-derived breadcrumb trail for the top bar. Kept in one place so every
 * page gets a consistent trail without each screen wiring its own.
 *
 * @returns {Array<{ label: string, to?: string }>}
 */
export function useBreadcrumbs() {
  const { pathname } = useLocation();
  const { role, isAuthenticated } = useAuth();

  return useMemo(() => {
    if (pathname === '/') return [{ label: 'التخصصات والأطباء' }];
    if (pathname === '/login') return [{ label: 'تسجيل الدخول' }];

    const home = roleHomePath(role);
    const root = rootCrumb(role, isAuthenticated);
    if (pathname === home) return [root];

    const items = [root];

    if (pathname.startsWith('/specialties/')) {
      items.push({ label: 'تفاصيل التخصص' });
    } else if (/^\/doctors\/[^/]+\/book$/.test(pathname)) {
      items.push({ label: 'ملف الطبيب', to: pathname.replace(/\/book$/, '') });
      items.push({ label: 'حجز موعد' });
    } else if (pathname.startsWith('/doctors/')) {
      items.push({ label: 'ملف الطبيب' });
    } else if (pathname === '/appointments') {
      items.push({ label: 'مواعيدي' });
    } else if (/^\/appointments\/[^/]+\/edit$/.test(pathname)) {
      items.push({ label: 'مواعيدي', to: '/appointments' });
      items.push({ label: 'تعديل الموعد' });
    } else if (pathname === '/record') {
      items.push({ label: 'ملفي الطبي' });
    } else if (pathname === '/reception/archive') {
      items.push({ label: 'الأرشيف' });
    } else if (pathname === '/reception/book') {
      items.push({ label: 'حجز يدوي', to: '/reception' });
    } else if (pathname.startsWith('/doctor/visits/')) {
      items.push({ label: 'تفاصيل الزيارة', to: '/doctor' });
    }

    return items;
  }, [pathname, role, isAuthenticated]);
}
