import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ROLES } from '../../models/enums.js';
import { ROLE_LABELS } from '../../utils/labels.js';
import { useDismiss } from '../../hooks/useDismiss.js';
import Icon from '../ui/Icon.jsx';
import ProfilePhotoManager from '../ui/ProfilePhotoManager.jsx';

/** Where each role's "workspace" lives, shown inside the profile menu. */
const WORKSPACE_PATH = {
  [ROLES.PATIENT]: '/dashboard',
  [ROLES.RECEPTION]: '/reception',
  [ROLES.DOCTOR]: '/doctor',
};

/**
 * Top-bar profile menu: identity header plus links relevant to the role and a
 * working logout action. Every entry navigates somewhere real.
 *
 * @param {{
 *   user: import('../../models/index.js').AuthUser,
 *   role: string,
 *   onLogout: () => void,
 * }} props
 */
export default function UserMenu({ user, role, onLogout }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  useDismiss({ open, onClose: () => setOpen(false), ref: containerRef });

  const handleLogout = () => {
    setOpen(false);
    onLogout();
  };

  return (
    <div className="menu" ref={containerRef}>
      <div className="menu__trigger">
        <ProfilePhotoManager
          user={user}
          role={role}
          onOpenChange={(editing) => {
            if (editing) setOpen(false);
          }}
        />
        <button
          type="button"
          className="menu__trigger-toggle"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => setOpen((value) => !value)}
        >
          <span className="menu__trigger-text">
            <span className="menu__trigger-name">
              {user.name?.trim() || ROLE_LABELS[role] || 'الحساب'}
            </span>
            <span className="menu__trigger-role">{ROLE_LABELS[role]}</span>
          </span>
          <Icon name="chevron" />
        </button>
      </div>

      {open && (
        <div className="menu__panel" role="menu" aria-label="قائمة الحساب">
          <div className="menu__header">
            <ProfilePhotoManager
              user={user}
              role={role}
              onOpenChange={(editing) => {
                if (editing) setOpen(false);
              }}
            />
            <div>
              <p className="menu__name">{user.name}</p>
              <p className="menu__role muted">{ROLE_LABELS[role]}</p>
            </div>
          </div>

          <Link
            className="menu__item"
            role="menuitem"
            to={WORKSPACE_PATH[role] ?? '/'}
            onClick={() => setOpen(false)}
          >
            <Icon name="home" />
            لوحة العمل
          </Link>

          {role === ROLES.PATIENT && (
            <>
              <Link
                className="menu__item"
                role="menuitem"
                to="/appointments"
                onClick={() => setOpen(false)}
              >
                <Icon name="calendar" />
                مواعيدي
              </Link>
              <Link
                className="menu__item"
                role="menuitem"
                to="/record"
                onClick={() => setOpen(false)}
              >
                <Icon name="file" />
                ملفي الطبي
              </Link>
            </>
          )}

          <button
            type="button"
            className="menu__item menu__item--danger"
            role="menuitem"
            onClick={handleLogout}
          >
            <Icon name="logout" />
            تسجيل الخروج
          </button>
        </div>
      )}
    </div>
  );
}
