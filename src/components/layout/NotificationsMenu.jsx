import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth.js';
import { useDismiss } from '../../hooks/useDismiss.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import { storage } from '../../utils/storage.js';
import Icon from '../ui/Icon.jsx';

const NOTIFICATIONS_READ_KEY_PREFIX = 'shifaa.notifications.read.';

function getReadStorageKey(userId) {
  return `${NOTIFICATIONS_READ_KEY_PREFIX}${userId || 'guest'}`;
}

function readStoredReadIds(storageKey) {
  try {
    const raw = storage.get(storageKey);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

function persistReadIds(storageKey, ids) {
  try {
    storage.set(storageKey, JSON.stringify([...ids]));
  } catch {
    // Ignore storage write failures; session state still updates.
  }
}

/**
 * Top-bar notifications menu. Items are derived from the signed-in user's own
 * appointments (see useNotifications) and each one navigates to the relevant
 * page; read state is persisted per user.
 */
export default function NotificationsMenu() {
  const { user } = useAuth();
  const storageKey = getReadStorageKey(user?.id);
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState(() => readStoredReadIds(storageKey));
  const containerRef = useRef(null);
  useDismiss({ open, onClose: () => setOpen(false), ref: containerRef });

  useEffect(() => {
    setReadIds(readStoredReadIds(storageKey));
  }, [storageKey]);

  const { status, data, error, reload } = useNotifications();
  const items = data ?? [];
  const unreadCount = items.filter((item) => !readIds.has(item.id)).length;

  const markAllRead = () => {
    const next = new Set(readIds);
    items.forEach((item) => next.add(item.id));
    setReadIds(next);
    persistReadIds(storageKey, next);
  };
  const markRead = (id) => {
    setReadIds((current) => {
      const next = new Set(current);
      next.add(id);
      persistReadIds(storageKey, next);
      return next;
    });
  };

  return (
    <div className="menu" ref={containerRef}>
      <button
        type="button"
        className="iconbtn"
        aria-label={unreadCount ? `الإشعارات، ${unreadCount} غير مقروء` : 'الإشعارات'}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Icon name="bell" />
        {unreadCount > 0 && (
          <span className="iconbtn__badge" aria-hidden="true">
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="menu__panel menu__panel--wide" role="menu" aria-label="الإشعارات">
          <div className="menu__header menu__header--row">
            <p className="menu__name">الإشعارات</p>
            {status === 'success' && items.length > 0 && (
              <button type="button" className="linkbtn" onClick={markAllRead}>
                تعليم الكل كمقروء
              </button>
            )}
          </div>

          {status === 'loading' && <p className="menu__empty muted">جارٍ التحميل…</p>}

          {status === 'error' && (
            <div className="menu__empty">
              <p className="error">{error?.message ?? 'تعذّر تحميل الإشعارات.'}</p>
              <button type="button" className="linkbtn" onClick={reload}>
                إعادة المحاولة
              </button>
            </div>
          )}

          {status === 'success' && items.length === 0 && (
            <p className="menu__empty muted">لا توجد إشعارات.</p>
          )}

          {items.map((item) => (
            <Link
              key={item.id}
              className={`menu__item notif ${readIds.has(item.id) ? '' : 'notif--unread'}`.trim()}
              role="menuitem"
              to={item.to}
              onClick={() => {
                markRead(item.id);
                setOpen(false);
              }}
            >
              <span className={`notif__dot notif__dot--${item.tone}`} aria-hidden="true" />
              <span className="notif__body">
                <span className="notif__title">{item.title}</span>
                <span className="notif__desc muted">{item.description}</span>
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
