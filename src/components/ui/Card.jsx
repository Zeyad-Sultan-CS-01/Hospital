/**
 * Surface container. Renders <div> by default; pass `as` to change the tag
 * (e.g. `as={Link}` for a clickable card) and `link` to add the hover lift.
 *
 * @param {{
 *   as?: import('react').ElementType,
 *   link?: boolean,
 *   flush?: boolean,
 *   className?: string,
 *   children?: import('react').ReactNode,
 * } & Record<string, unknown>} props
 */
export default function Card({
  as: Tag = 'div',
  link = false,
  flush = false,
  className = '',
  children,
  ...props
}) {
  const classes = ['card', link && 'card--link', flush && 'card--flush', className]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag className={classes} {...props}>
      {children}
    </Tag>
  );
}
