import { ROLES, ROLE_VALUES } from '../models/enums.js';
import { generateId } from '../utils/id.js';
import { storage } from '../utils/storage.js';
import { isValidEgyptianMobile, EGYPTIAN_MOBILE_ERROR } from '../utils/phone.js';

export const AUTH_SESSION_STORAGE_KEY = 'hospital.auth.session';
const REGISTERED_USERS_STORAGE_KEY = 'hospital.auth.registered-users';
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const PBKDF2_ITERATIONS = 310_000;
export const DEMO_CREDENTIALS = Object.freeze({
  [ROLES.PATIENT]: Object.freeze({ username: 'patient', password: 'patient123' }),
  [ROLES.RECEPTION]: Object.freeze({ username: 'reception', password: 'reception123' }),
  [ROLES.DOCTOR]: Object.freeze({ username: 'doctor', password: 'doctor123' }),
});
const DEMO_USERS = [
  {
    id: 'pt_1',
    name: 'محمد إبراهيم',
    role: ROLES.PATIENT,
    ...DEMO_CREDENTIALS[ROLES.PATIENT],
  },
  {
    id: 'u_reception_1',
    name: 'أحمد محمد',
    role: ROLES.RECEPTION,
    ...DEMO_CREDENTIALS[ROLES.RECEPTION],
  },
  {
    id: 'dr_1',
    name: 'د. أحمد الشريف',
    role: ROLES.DOCTOR,
    ...DEMO_CREDENTIALS[ROLES.DOCTOR],
  },
];

export class AuthServiceError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'AuthServiceError';
    this.code = code;
  }
}

const fail = (code, message) => {
  throw new AuthServiceError(code, message);
};

const normalizeEmail = (email) =>
  String(email ?? '')
    .trim()
    .toLowerCase();
const isValidEmail = (email) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

function readRegisteredUsers() {
  const raw = storage.get(REGISTERED_USERS_STORAGE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) throw new Error('Invalid user list');
    return parsed.filter(
      (user) =>
        user &&
        typeof user.id === 'string' &&
        typeof user.name === 'string' &&
        typeof user.email === 'string' &&
        user.role === ROLES.PATIENT &&
        typeof user.passwordSalt === 'string' &&
        /^[0-9a-f]{32}$/i.test(user.passwordSalt) &&
        typeof user.passwordVerifier === 'string' &&
        /^[0-9a-f]{64}$/i.test(user.passwordVerifier),
    );
  } catch {
    storage.remove(REGISTERED_USERS_STORAGE_KEY);
    return [];
  }
}

/** Returns registered patient account records; password verifiers stay service-only. */
export function getRegisteredUsers() {
  return readRegisteredUsers().map((user) => {
    const publicUser = { ...user };
    delete publicUser.passwordSalt;
    delete publicUser.passwordVerifier;
    return publicUser;
  });
}

function getStoredAccountRecords() {
  return readRegisteredUsers();
}

async function derivePasswordVerifier(password, salt) {
  const webCrypto = globalThis.crypto;
  if (!webCrypto?.subtle || !webCrypto?.getRandomValues) {
    fail('crypto_unavailable', 'المتصفح لا يدعم تشفير كلمات المرور المطلوب لهذا العرض التجريبي.');
  }
  const key = await webCrypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await webCrypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PBKDF2_ITERATIONS },
    key,
    256,
  );
  return [...new Uint8Array(bits)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function createSalt() {
  if (!globalThis.crypto?.getRandomValues) {
    fail('crypto_unavailable', 'المتصفح لا يدعم تشفير كلمات المرور المطلوب لهذا العرض التجريبي.');
  }
  const bytes = new Uint8Array(16);
  globalThis.crypto.getRandomValues(bytes);
  return [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function bytesFromHex(value) {
  return new Uint8Array(value.match(/.{2}/g).map((byte) => Number.parseInt(byte, 16)));
}

function constantTimeEqual(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function saveSession(user) {
  const session = {
    user: { ...user, token: generateId('demo-token') },
    expiresAt: Date.now() + SESSION_TTL_MS,
  };
  if (!storage.set(AUTH_SESSION_STORAGE_KEY, JSON.stringify(session))) {
    fail('storage_unavailable', 'تعذّر تسجيل الدخول لأن التخزين المحلي غير متاح. حاول مجددًا.');
  }
  return session;
}

/**
 * Create a patient-only demo account and sign the new patient in.
 * Browser LocalStorage is device-specific and does not synchronize between devices.
 */
export async function registerUser({ fullName, name, email, phone, password, confirmPassword }) {
  const normalizedName = String(fullName ?? name ?? '').trim();
  const normalizedEmail = normalizeEmail(email);
  const normalizedPhone = String(phone ?? '').trim();

  if (!normalizedName || !normalizedEmail || !normalizedPhone || !password || !confirmPassword) {
    fail('required_fields', 'يرجى تعبئة جميع الحقول المطلوبة.');
  }
  if (!isValidEmail(normalizedEmail)) fail('invalid_email', 'يرجى إدخال بريد إلكتروني صحيح.');
  if (!isValidEgyptianMobile(normalizedPhone)) {
    fail('invalid_phone', EGYPTIAN_MOBILE_ERROR);
  }
  if (password.length < 8 || !/\p{L}/u.test(password) || !/\d/.test(password)) {
    fail('weak_password', 'يجب أن تتكون كلمة المرور من 8 أحرف على الأقل وتتضمن حرفًا ورقمًا.');
  }
  if (password !== confirmPassword) fail('password_mismatch', 'كلمتا المرور غير متطابقتين.');

  const users = getStoredAccountRecords();
  if (users.some((user) => normalizeEmail(user.email) === normalizedEmail)) {
    fail('email_exists', 'يوجد حساب مسجل بهذا البريد الإلكتروني.');
  }

  const passwordSalt = createSalt();
  const passwordVerifier = await derivePasswordVerifier(password, bytesFromHex(passwordSalt));
  const user = {
    id: generateId('patient'),
    name: normalizedName,
    email: normalizedEmail,
    phone: normalizedPhone,
    role: ROLES.PATIENT,
    passwordSalt,
    passwordVerifier,
    createdAt: new Date().toISOString(),
  };

  const nextUsers = [...users, user];
  const persisted = storage.set(REGISTERED_USERS_STORAGE_KEY, JSON.stringify(nextUsers));
  if (!persisted) {
    fail(
      'storage_unavailable',
      'تعذّر حفظ الحساب في هذا المتصفح. فعّل التخزين المحلي ثم حاول مجددًا.',
    );
  }

  return saveSession({ id: user.id, name: user.name, role: ROLES.PATIENT });
}

/** Login with a seeded demo username or a registered patient's email. */
export async function loginUser({ role = ROLES.PATIENT, username, email, password }) {
  const identifier = String(email ?? username ?? '').trim();
  const demoUser = DEMO_USERS.find(
    (user) =>
      user.role === role &&
      user.username.toLowerCase() === identifier.toLowerCase() &&
      user.password === password,
  );
  if (demoUser) {
    return saveSession({ id: demoUser.id, name: demoUser.name, role: demoUser.role });
  }

  if (role === ROLES.PATIENT) {
    const normalizedEmail = normalizeEmail(identifier);
    const account = getStoredAccountRecords().find(
      (user) => normalizeEmail(user.email) === normalizedEmail,
    );
    if (account && typeof password === 'string') {
      const actual = await derivePasswordVerifier(password, bytesFromHex(account.passwordSalt));
      if (constantTimeEqual(actual, account.passwordVerifier)) {
        return saveSession({ id: account.id, name: account.name, role: ROLES.PATIENT });
      }
    }
  }

  fail('invalid_credentials', 'اسم المستخدم أو البريد الإلكتروني أو كلمة المرور غير صحيحة.');
}

/** Read a valid, unexpired browser session, clearing corrupted or stale data. */
export function getCurrentSession() {
  const raw = storage.get(AUTH_SESSION_STORAGE_KEY);
  if (!raw) return null;
  try {
    const session = JSON.parse(raw);
    if (
      !session?.user ||
      typeof session.user.id !== 'string' ||
      typeof session.user.name !== 'string' ||
      !ROLE_VALUES.includes(session.user.role) ||
      !Number.isFinite(session.expiresAt) ||
      Date.now() >= session.expiresAt
    ) {
      storage.remove(AUTH_SESSION_STORAGE_KEY);
      return null;
    }
    return session;
  } catch {
    storage.remove(AUTH_SESSION_STORAGE_KEY);
    return null;
  }
}

export function getCurrentUser() {
  return getCurrentSession()?.user ?? null;
}

export function logoutUser() {
  storage.remove(AUTH_SESSION_STORAGE_KEY);
}
