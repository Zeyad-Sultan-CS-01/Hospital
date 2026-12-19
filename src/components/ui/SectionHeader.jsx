/**
 * Section header for a block inside a page: heading (with optional id for
 * aria-labelledby), optional description and optional actions.
 *
 * @param {{
 *   title: import('react').ReactNode,
 *   description?: import('react').ReactNode,
 *   actions?: import('react').ReactNode,
 *   id?: string,
 *   level?: 2|3,
 * }} props
 */
export default function SectionHeader({ title, description, actions, id, level = 2 }) {
  const Heading = `h${level}`;

  return (
    <div className="section-header">
      <div>
        <Heading id={id} className="section-header__title">
          {title}
        </Heading>
        {description && <p className="muted">{description}</p>}
      </div>
      {actions && <div className="section-header__actions">{actions}</div>}
    </div>
  );
}
