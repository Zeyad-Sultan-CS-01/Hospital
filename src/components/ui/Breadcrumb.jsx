import { Link } from 'react-router-dom';

/**
 * RTL-aware breadcrumb trail. Items with `to` render as links; the last item
 * is marked with aria-current="page". Separators flow with the writing
 * direction so they mirror automatically under dir="rtl".
 *
 * @param {{
 *   items: Array<{ label: string, to?: string }>,
 *   label?: string,
 * }} props
 */
export default function Breadcrumb({ items, label = 'مسار التنقّل' }) {
  return (
    <nav className="breadcrumb" aria-label={label}>
      <ol className="breadcrumb__list">
        {items.map((item, index) => {
          const isLast = index === items.length - 1;
          return (
            <li key={`${item.label}-${index}`} className="breadcrumb__item">
              {item.to && !isLast ? (
                <Link to={item.to}>{item.label}</Link>
              ) : (
                <span aria-current={isLast ? 'page' : undefined}>{item.label}</span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
