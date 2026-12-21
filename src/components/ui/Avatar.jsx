import { useEffect, useState } from 'react';
import { resolveDoctorPhoto, useDoctorPhoto } from '../../hooks/useDoctorPhoto.js';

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
  doctorId = '',
}) {
  const [failed, setFailed] = useState(false);
  const [failedFallback, setFailedFallback] = useState(false);
  const resolvedDoctorPhoto = useDoctorPhoto(doctorId);
  const imageSrc = doctorId ? resolvedDoctorPhoto : src;
  const doctorFallback = doctorId ? resolveDoctorPhoto(doctorId) : '';

  // A different source deserves a fresh attempt.
  useEffect(() => {
    setFailed(false);
    setFailedFallback(false);
  }, [imageSrc]);

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part.replace(/^د\.?/, '').charAt(0))
    .join('');

  if (imageSrc && !failed) {
    return (
      <img
        className={`avatar ${className}`.trim()}
        src={imageSrc}
        alt={alt}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    );
  }

  if (doctorId && doctorFallback && imageSrc !== doctorFallback && !failedFallback) {
    return (
      <img
        className={`avatar ${className}`.trim()}
        src={doctorFallback}
        alt={alt}
        width={size}
        height={size}
        loading="lazy"
        decoding="async"
        onError={() => setFailedFallback(true)}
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
      style={{ inlineSize: size, blockSize: size }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
