import { useAsync } from './useAsync.js';
import { useAuth } from './useAuth.js';
import { ACTIVE_APPOINTMENT_STATUSES, appointmentsApi } from '../services/mockApi.js';
import { APPOINTMENT_STATUS, ROLES } from '../models/enums.js';
import { todayISO } from '../utils/format.js';

/**
 * Role-scoped notification feed for the top bar. Notifications are derived from
 * the user's own appointments so nothing decorative or fabricated is shown and
 * every item links to a real page.
 *
 * @returns {{ status: 'loading'|'success'|'error', data: Array<{ id: string, title: string, description: string, to: string, tone: string }>|null, error: Error|null, reload: () => void }}
 */
export function useNotifications() {
  const { user, role } = useAuth();
  const key = `notifications|${role ?? 'guest'}|${user?.id ?? ''}`;

  return useAsync(async () => {
    if (!user) return [];
    const today = todayISO();

    if (role === ROLES.PATIENT) {
      const mine = await appointmentsApi.list({ patientId: user.id });
      const upcoming = mine
        .filter((item) => ACTIVE_APPOINTMENT_STATUSES.has(item.status) && item.date >= today)
        .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));
      const done = mine.filter((item) => item.status === APPOINTMENT_STATUS.COMPLETED);

      const items = upcoming.slice(0, 3).map((item) => ({
        id: `upcoming-${item.id}`,
        title: 'موعد قادم',
        description: `${item.doctorName} — ${item.date} ${item.time}`,
        to: '/appointments',
        tone: 'info',
      }));
      done.slice(0, 2).forEach((item) => {
        items.push({
          id: `completed-${item.id}`,
          title: 'زيارة مكتملة',
          description: `${item.doctorName} — ${item.date}`,
          to: '/record',
          tone: 'success',
        });
      });
      return items;
    }

    if (role === ROLES.RECEPTION) {
      const todays = await appointmentsApi.list({ date: today });
      const waiting = todays.filter((item) => item.status === APPOINTMENT_STATUS.WAITING);
      const cancelled = todays.filter((item) => item.status === APPOINTMENT_STATUS.CANCELLED);
      const items = [];
      if (waiting.length) {
        items.push({
          id: 'reception-waiting',
          title: 'مرضى في الانتظار',
          description: `${waiting.length} موعد بحالة منتظر اليوم`,
          to: '/reception',
          tone: 'warning',
        });
      }
      if (cancelled.length) {
        items.push({
          id: 'reception-cancelled',
          title: 'مواعيد ملغاة اليوم',
          description: `${cancelled.length} موعد ملغي`,
          to: '/reception',
          tone: 'danger',
        });
      }
      items.push({
        id: 'reception-total',
        title: 'جدول اليوم',
        description: `${todays.length} موعد إجمالاً اليوم`,
        to: '/reception',
        tone: 'info',
      });
      return items;
    }

    if (role === ROLES.DOCTOR) {
      const todays = await appointmentsApi.list({ doctorId: user.id, date: today });
      const waiting = todays.filter((item) => item.status === APPOINTMENT_STATUS.WAITING);
      const completed = todays.filter((item) => item.status === APPOINTMENT_STATUS.COMPLETED);
      const items = [];
      if (waiting.length) {
        items.push({
          id: 'doctor-waiting',
          title: 'مرضى في الانتظار',
          description: `${waiting.length} مريض بانتظار الكشف`,
          to: '/doctor',
          tone: 'warning',
        });
      }
      if (completed.length) {
        items.push({
          id: 'doctor-completed',
          title: 'زيارات مكتملة',
          description: `${completed.length} زيارة مكتملة اليوم`,
          to: '/doctor',
          tone: 'success',
        });
      }
      if (!items.length) {
        items.push({
          id: 'doctor-empty',
          title: 'لا مواعيد اليوم',
          description: 'لا توجد مواعيد مجدولة اليوم',
          to: '/doctor',
          tone: 'info',
        });
      }
      return items;
    }

    return [];
  }, key);
}
