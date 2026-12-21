import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { getStoredProfilePhoto } from '../services/profilePhotoStore.js';
import { catalogApi } from '../services/mockApi.js';
import DoctorPage from './DoctorPage.jsx';
import BookingPage from './BookingPage.jsx';

vi.mock('../services/profilePhotoStore.js', () => ({
  getStoredProfilePhoto: vi.fn(),
}));
vi.mock('../services/mockApi.js', () => ({
  appointmentsApi: { create: vi.fn() },
  catalogApi: {
    getDoctorById: vi.fn(),
    getSpecialtyById: vi.fn(),
    listDoctorAvailability: vi.fn(),
    listSpecialties: vi.fn(),
    listDoctors: vi.fn(),
  },
}));
vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => ({ user: { id: 'pt_1', name: 'مريض اختبار' } }),
}));

const doctor = {
  id: 'dr_1',
  name: 'د. أحمد الشريف',
  title: 'استشاري قلب',
  specialtyId: 'sp_cardio',
  rating: 4.8,
  experienceYears: 12,
  consultationFee: 300,
  bio: 'نبذة',
  photoUrl: '/images/doctors/doctor-01.webp',
};

const specialty = { id: 'sp_cardio', name: 'القلب والأوعية', description: '', doctorCount: 2 };

beforeEach(() => {
  vi.clearAllMocks();
  getStoredProfilePhoto.mockReset();
  getStoredProfilePhoto.mockResolvedValue('');
  catalogApi.getDoctorById.mockResolvedValue(doctor);
  catalogApi.getSpecialtyById.mockResolvedValue(specialty);
  catalogApi.listDoctorAvailability.mockResolvedValue([]);
  catalogApi.listSpecialties.mockResolvedValue([specialty]);
  catalogApi.listDoctors.mockResolvedValue([doctor]);
});

afterEach(cleanup);

describe('doctor photo updates on profile and booking pages', () => {
  it('updates DoctorPage avatar when shifaa:profile-photo-change fires', async () => {
    getStoredProfilePhoto.mockResolvedValueOnce('').mockResolvedValueOnce('blob:doctor-new');
    const { container } = render(
      <MemoryRouter initialEntries={['/doctors/dr_1']}>
        <Routes>
          <Route path="/doctors/:doctorId" element={<DoctorPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(container.querySelector('.doctor-header img.avatar')).toHaveAttribute(
        'src',
        '/images/doctors/doctor-01.webp',
      );
    });

    act(() => {
      window.dispatchEvent(
        new CustomEvent('shifaa:profile-photo-change', { detail: { id: 'dr_1' } }),
      );
    });

    await waitFor(() => {
      expect(container.querySelector('.doctor-header img.avatar')).toHaveAttribute(
        'src',
        'blob:doctor-new',
      );
    });
  });

  it('updates BookingPage doctor avatar when shifaa:profile-photo-change fires', async () => {
    getStoredProfilePhoto.mockResolvedValueOnce('').mockResolvedValueOnce('blob:booking-new');
    const { container } = render(
      <MemoryRouter initialEntries={['/doctors/dr_1/book']}>
        <Routes>
          <Route path="/doctors/:doctorId/book" element={<BookingPage />} />
        </Routes>
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/التخصص/)).toHaveValue('sp_cardio');
    });
    fireEvent.click(screen.getByRole('button', { name: 'التالي' }));

    await waitFor(() => {
      expect(container.querySelector('.doctor-header img.avatar')).toHaveAttribute(
        'src',
        '/images/doctors/doctor-01.webp',
      );
    });

    act(() => {
      window.dispatchEvent(
        new CustomEvent('shifaa:profile-photo-change', { detail: { id: 'dr_1' } }),
      );
    });

    await waitFor(() => {
      expect(container.querySelector('.doctor-header img.avatar')).toHaveAttribute(
        'src',
        'blob:booking-new',
      );
    });
  });
});
