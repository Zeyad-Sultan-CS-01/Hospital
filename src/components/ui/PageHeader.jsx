/**
 * Page-level header: title, optional description and optional actions.
 * Uses the shared `.page-header` styles (row layout when actions are present).
 *
 * @param {{
 *   title: import('react').ReactNode,
 *   description?: import('react').ReactNode,
 *   actions?: import('react').ReactNode,
 *   className?: string,
 * }} props
 */
export default function PageHeader({ title, description, actions, className = '' }) {
  return (
    <header className={`page-header ${actions ? 'page-header--row' : ''} ${className}`.trim()}>
      <div className="page-header__text">
        <h1>{title}</h1>
        {description && <p className="muted">{description}</p>}
      </div>
      {actions && <div className="page-header__actions">{actions}</div>}
    </header>
  );
}
