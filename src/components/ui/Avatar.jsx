import { useEffect, useState } from 'react';

/**
 * Shared image avatar with an initials fallback when a remote portrait is
 * missing or unavailable.
 *
 * The image defaults to decorative when its name is adjacent; callers can pass
 * a meaningful alt when the image is the only visual identity cue.
 */
export default function Avatar({
  name = '',
  src = '',
  size = 48,
  className = '',
  alt = '',
  fallbackSrc = '',
}) {
  const [failed, setFailed] = useState(false);

  // A different source deserves a fresh attempt.
  useEffect(() => {
    setFailed(false);
  }, [src]);

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.replace(/^د\.?/, '').charAt(0))
    .join('');

  if (src && !failed) {
    return (
      <img
        className={`avatar ${className}`.trim()}
        src={src}
        alt={alt}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    );
  }

  if (fallbackSrc) {
    return (
      <img
        className={`avatar ${className}`.trim()}
        src={fallbackSrc}
        alt=""
        aria-hidden="true"
        width={size}
        height={size}
        decoding="async"
      />
    );
  }

  return (
    <span
      className={`avatar avatar--fallback ${className}`.trim()}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
