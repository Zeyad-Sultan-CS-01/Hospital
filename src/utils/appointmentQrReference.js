export const APPOINTMENT_QR_REFERENCE_PATTERN = /^apqr_v1_[a-f0-9]{64}$/;

/** A random, opaque 256-bit identifier. It contains no appointment details. */
export function generateAppointmentQrReference() {
  const cryptoApi = globalThis.crypto;
  if (!cryptoApi || typeof cryptoApi.getRandomValues !== 'function') {
    throw new Error('المتصفح لا يدعم إنشاء معرّف QR آمن للموعد.');
  }

  const bytes = new Uint8Array(32);
  cryptoApi.getRandomValues(bytes);
  const encoded = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  return `apqr_v1_${encoded}`;
}

/**
 * Generate a reference that does not collide with values already in storage.
 * A bounded retry makes a broken/repeating randomness source fail safely.
 * @param {Set<string>} [reserved]
 */
export function generateUniqueAppointmentQrReference(reserved = new Set()) {
  for (let attempt = 0; attempt < 16; attempt += 1) {
    const reference = generateAppointmentQrReference();
    if (!reserved.has(reference)) return reference;
  }
  throw new Error('تعذّر إنشاء معرّف QR فريد للموعد.');
}

/** @param {unknown} value */
export function isAppointmentQrReference(value) {
  return typeof value === 'string' && APPOINTMENT_QR_REFERENCE_PATTERN.test(value);
}
