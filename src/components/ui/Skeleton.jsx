/**
 * Shimmering placeholder block used while async data loads. Purely decorative
 * (aria-hidden) — the surrounding region exposes the live loading message.
 *
 * @param {{
 *   width?: string|number,
 *   height?: string|number,
 *   radius?: string,
 *   className?: string,
 * }} props
 */
export default function Skeleton({ width, height, radius, className = '', ...props }) {
  const style = {};
  if (width) style.inlineSize = width;
  if (height) style.blockSize = height;
  if (radius) style.borderRadius = radius;

  return (
    <span className={`skeleton ${className}`.trim()} style={style} aria-hidden="true" {...props} />
  );
}
