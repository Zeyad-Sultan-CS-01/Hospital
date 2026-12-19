import { useEffect, useState } from 'react';

/**
 * Avatar with an initials fallback (doctor photos are not shipped yet, so the
 * fallback is the normal case for now).
 *
 * The image is decorative — every caller renders the name as adjacent text — so
 * it uses an empty alt to avoid a duplicate announcement, and a load failure
 * degrades to the initials badge instead of a broken-image placeholder.
 */
export default function Avatar({ name = '', src = '', size = 48 }) {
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
        className="avatar"
        src={src}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span
      className="avatar avatar--fallback"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
