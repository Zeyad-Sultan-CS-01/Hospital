import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDismiss } from '../../hooks/useDismiss.js';
import { useNotifications } from '../../hooks/useNotifications.js';
import Icon from '../ui/Icon.jsx';

/**
 * Top-bar notifications menu. Items are derived from the signed-in user's own
 * appointments (see useNotifications) and each one navigates to the relevant
 * page; read state is tracked for the session only.
 */
export default function NotificationsMenu() {
  const [open, setOpen] = useState(false);
  const [readIds, setReadIds] = useState(() => new Set());
  const containerRef = useRef(null);
  useDismiss({ open, onClose: () => setOpen(false), ref: containerRef });

  const { status, data, error, reload } = useNotifications();
  const items = data ?? [];
  const unreadCount = items.filter((item) => !readIds.has(item.id)).length;

  const markAllRead = () => setReadIds(new Set(items.map((item) => item.id)));
  const markRead = (id) => setReadIds((current) => new Set(current).add(id));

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
