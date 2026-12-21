const DIGIT_MAP = {
  '٠': '0',
  '١': '1',
  '٢': '2',
  '٣': '3',
  '٤': '4',
  '٥': '5',
  '٦': '6',
  '٧': '7',
  '٨': '8',
  '٩': '9',
  '۰': '0',
  '۱': '1',
  '۲': '2',
  '۳': '3',
  '۴': '4',
  '۵': '5',
  '۶': '6',
  '۷': '7',
  '۸': '8',
  '۹': '9',
};

const EGYPTIAN_MOBILE_LOCAL_PATTERN = /^01[0125]\d{8}$/;

/** Shared Arabic error shown by every form when a phone number is not a valid Egyptian mobile. */
export const EGYPTIAN_MOBILE_ERROR = 'أدخل رقم موبايل مصري صحيح من 11 رقم';

function toAsciiDigits(value) {
  return String(value ?? '').replace(/[٠-٩۰-۹]/g, (digit) => DIGIT_MAP[digit]);
}

export function normalizePhone(value) {
  const cleaned = toAsciiDigits(value).replace(/[\s\-()]/g, '');
  if (!cleaned) return '';

  let local = '';
  if (/^\+201[0125]\d{8}$/.test(cleaned)) {
    local = `0${cleaned.slice(3)}`;
  } else if (/^00201[0125]\d{8}$/.test(cleaned)) {
    local = `0${cleaned.slice(4)}`;
  } else if (/^201[0125]\d{8}$/.test(cleaned)) {
    local = `0${cleaned.slice(2)}`;
  } else if (EGYPTIAN_MOBILE_LOCAL_PATTERN.test(cleaned)) {
    local = cleaned;
  } else {
    return '';
  }

  return `20${local.slice(1)}`;
}

export function isValidEgyptianMobile(value) {
  return normalizePhone(value) !== '';
}
