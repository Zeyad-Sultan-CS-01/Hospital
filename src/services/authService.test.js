import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES } from '../models/enums.js';
import {
  AUTH_SESSION_STORAGE_KEY,
  getCurrentSession,
  getCurrentUser,
  getRegisteredUsers,
  loginUser,
  logoutUser,
  registerUser,
} from './authService.js';

const registration = {
  fullName: 'ليلى اختبار',
  email: 'LAYLA@example.com',
  phone: '01012345678',
  password: 'ShifaaPass123',
  confirmPassword: 'ShifaaPass123',
};

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('authService registration and login', () => {
  it('rejects login when the session cannot be persisted', async () => {
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    await expect(
      loginUser({ role: ROLES.PATIENT, username: 'patient', password: 'patient123' }),
    ).rejects.toThrow('تعذّر تسجيل الدخول');
    setItem.mockRestore();
  });
  it('registers a patient and stores a salted password verifier instead of plaintext', async () => {
    const session = await registerUser({ ...registration, role: ROLES.DOCTOR });
    const stored = JSON.parse(localStorage.getItem('hospital.auth.registered-users'))[0];

    expect(session.user).toMatchObject({ name: 'ليلى اختبار', role: ROLES.PATIENT });
    expect(stored.passwordSalt).toBeTruthy();
    expect(stored.passwordVerifier).toBeTruthy();
    expect(stored.passwordVerifier).not.toBe(registration.password);
    expect(stored.password).toBeUndefined();
    expect(getRegisteredUsers()[0]).not.toHaveProperty('passwordVerifier');
  });

  it('rejects a duplicate email regardless of case', async () => {
    await registerUser(registration);
    await expect(
      registerUser({ ...registration, email: 'layla@EXAMPLE.com' }),
    ).rejects.toMatchObject({
      code: 'email_exists',
    });
  });

  it('rejects invalid email addresses', async () => {
    await expect(registerUser({ ...registration, email: 'not-an-email' })).rejects.toMatchObject({
      code: 'invalid_email',
    });
  });

  it('rejects mismatched passwords', async () => {
    await expect(
      registerUser({ ...registration, confirmPassword: 'Different123' }),
    ).rejects.toMatchObject({ code: 'password_mismatch' });
  });

  it('rejects weak passwords', async () => {
    await expect(
      registerUser({ ...registration, password: 'short', confirmPassword: 'short' }),
    ).rejects.toMatchObject({ code: 'weak_password' });
  });

  it('logs in a newly registered patient using their email', async () => {
    await registerUser(registration);
    logoutUser();
    const session = await loginUser({
      role: ROLES.PATIENT,
      username: registration.email,
      password: registration.password,
    });
    expect(session.user).toMatchObject({ name: 'ليلى اختبار', role: ROLES.PATIENT });
  });

  it('rejects an incorrect password for a registered account', async () => {
    await registerUser(registration);
    await expect(
      loginUser({ role: ROLES.PATIENT, username: registration.email, password: 'WrongPass123' }),
    ).rejects.toMatchObject({ code: 'invalid_credentials' });
  });

  it('restores a non-expired session and clears it on logout', async () => {
    await registerUser(registration);
    expect(getCurrentUser()?.name).toBe('ليلى اختبار');
    expect(getCurrentSession()?.user.name).toBe('ليلى اختبار');
    logoutUser();
    expect(getCurrentUser()).toBeNull();
    expect(getCurrentSession()).toBeNull();
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it.each([
    [ROLES.PATIENT, 'patient', 'patient123', 'pt_1'],
    [ROLES.DOCTOR, 'doctor', 'doctor123', 'dr_1'],
    [ROLES.RECEPTION, 'reception', 'reception123', 'u_reception_1'],
  ])('keeps the %s demo credentials working', async (role, username, password, id) => {
    const session = await loginUser({ role, username, password });
    expect(session.user).toMatchObject({ id, role });
  });

  it('clears a corrupted persisted session gracefully', () => {
    localStorage.setItem(AUTH_SESSION_STORAGE_KEY, '{invalid');
    expect(getCurrentUser()).toBeNull();
    expect(localStorage.getItem(AUTH_SESSION_STORAGE_KEY)).toBeNull();
  });

  it('clears a corrupted registered-account list gracefully', () => {
    localStorage.setItem('hospital.auth.registered-users', '{invalid');
    expect(getRegisteredUsers()).toEqual([]);
    expect(localStorage.getItem('hospital.auth.registered-users')).toBeNull();
  });

  it('reports when browser storage cannot save a new account', async () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('storage disabled');
    });
    await expect(registerUser(registration)).rejects.toMatchObject({ code: 'storage_unavailable' });
  });
});
