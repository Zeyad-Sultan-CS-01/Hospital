import { NavLink } from 'react-router-dom';
import { ROLE_LABELS, roleHomePath } from '../../utils/labels.js';
import ProfileAvatar from '../ui/ProfileAvatar.jsx';
import ShifaaLogoMark from '../ui/ShifaaLogoMark.jsx';
import Icon from '../ui/Icon.jsx';

/**
 * Responsive, role-aware sidebar. On desktop it is a sticky column; on small
 * screens it becomes an off-canvas drawer toggled from the top bar.
 *
 * @param {{
 *   items: Array<{ to: string, label: string, icon: string, end?: boolean }>,
 *   user: import('../../models/index.js').AuthUser,
 *   role: string,
 *   open: boolean,
 * }} props
 */
export default function Sidebar({ items, user, role, open }) {
  return (
    <aside
      id="app-sidebar"
      className={`sidebar ${open ? 'sidebar--open' : ''}`.trim()}
      aria-label="التنقّل الجانبي"
    >
      <NavLink className="sidebar__brand" to={roleHomePath(role)}>
        <ShifaaLogoMark className="sidebar__mark" />
        <span>شفاء</span>
      </NavLink>

      <nav className="sidebar__nav" aria-label="روابط التنقّل">
        {items.map((item) => (
          <NavLink key={item.to} to={item.to} end={item.end} className="sidebar__link">
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="sidebar__footer">
        <ProfileAvatar user={user} role={role} size={36} />
        <div className="sidebar__user">
          <span className="sidebar__user-name">{user.name}</span>
          <span className="sidebar__user-role">{ROLE_LABELS[role]}</span>
        </div>
      </div>
    </aside>
  );
}
