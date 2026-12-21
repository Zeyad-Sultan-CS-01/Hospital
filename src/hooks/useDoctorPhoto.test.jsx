import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getStoredProfilePhoto } from '../services/profilePhotoStore.js';
import { getProfilePhotoUrl } from '../services/profileImages.js';
import { resolveDoctorPhoto, useDoctorPhoto } from './useDoctorPhoto.js';

vi.mock('../services/profilePhotoStore.js', () => ({
  getStoredProfilePhoto: vi.fn(),
}));
vi.mock('../services/profileImages.js', () => ({
  getProfilePhotoUrl: vi.fn(),
}));

beforeEach(() => {
  vi.clearAllMocks();
  getProfilePhotoUrl.mockReturnValue('/images/doctors/doctor-01.webp');
  getStoredProfilePhoto.mockResolvedValue('');
});

describe('useDoctorPhoto', () => {
  it('prioritizes an uploaded photo over the mapped default', () => {
    expect(resolveDoctorPhoto('dr_1', 'blob:uploaded')).toBe('blob:uploaded');
    expect(resolveDoctorPhoto('dr_1')).toBe('/images/doctors/doctor-01.webp');
  });

  it('returns the mapped default after an uploaded photo is deleted', async () => {
    const { result } = renderHook(() => useDoctorPhoto('dr_1'));

    await waitFor(() => expect(result.current).toBe('/images/doctors/doctor-01.webp'));
    expect(getStoredProfilePhoto).toHaveBeenCalledWith('dr_1');
  });

  it('updates the reception-facing photo when the profile-photo event fires', async () => {
    getStoredProfilePhoto.mockResolvedValueOnce('').mockResolvedValueOnce('blob:uploaded');
    const { result } = renderHook(() => useDoctorPhoto('dr_1'));

    await waitFor(() => expect(result.current).toBe('/images/doctors/doctor-01.webp'));
    act(() => {
      window.dispatchEvent(
        new CustomEvent('shifaa:profile-photo-change', { detail: { id: 'dr_1' } }),
      );
    });
    await waitFor(() => expect(result.current).toBe('blob:uploaded'));
  });

  it('returns an empty source when there is no uploaded or mapped photo', async () => {
    getProfilePhotoUrl.mockReturnValue('');
    const { result } = renderHook(() => useDoctorPhoto('dr_missing'));

    await waitFor(() => expect(result.current).toBe(''));
  });
});
