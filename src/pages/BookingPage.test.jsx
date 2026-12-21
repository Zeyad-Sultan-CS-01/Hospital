import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import BookingPage from './BookingPage.jsx';

vi.mock('../services/mockApi.js', () => ({
  appointmentsApi: { create: vi.fn() },
  catalogApi: {
    listSpecialties: vi.fn(),
    listDoctors: vi.fn(),
    listDoctorAvailability: vi.fn(),
  },
}));
vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => ({ user: { id: 'pt_booking_test', name: 'مريض الاختبار' } }),
}));
vi.mock('qrcode.react', () => ({
  QRCodeSVG: ({ value }) => <svg data-testid="appointment-qr-svg" data-value={value} />,
}));

import { appointmentsApi, catalogApi } from '../services/mockApi.js';

const bookedAppointment = {
  id: 'ap_booking_1',
  patientId: 'pt_booking_test',
  patientName: 'مريض الاختبار',
  patientPhone: '01012345678',
  doctorId: 'dr_booking_1',
  doctorName: 'د. طبيب الاختبار',
  specialtyId: 'sp_booking_1',
  date: '2035-06-12',
  time: '09:30',
  bookingNumber: 'BK-BOOK01',
  appointmentQrReference: `apqr_v1_${'3c'.repeat(32)}`,
  status: 'pending',
};

function renderBooking() {
  return render(
    <MemoryRouter initialEntries={['/doctors/dr_booking_1/book?date=2035-06-12&time=09:30']}>
      <Routes>
        <Route path="/doctors/:doctorId/book" element={<BookingPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

async function confirmBooking() {
  fireEvent.change(await screen.findByLabelText(/رقم الهاتف/), {
    target: { value: '01012345678' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'التالي' }));
  fireEvent.click(await screen.findByRole('button', { name: 'التالي' }));
  fireEvent.click(await screen.findByRole('button', { name: 'تأكيد الحجز' }));
}

beforeEach(() => {
  vi.clearAllMocks();
  catalogApi.listSpecialties.mockResolvedValue([
    { id: 'sp_booking_1', name: 'طب الأسرة', description: '', doctorCount: 1 },
  ]);
  catalogApi.listDoctors.mockResolvedValue([
    {
      id: 'dr_booking_1',
      name: 'د. طبيب الاختبار',
      title: 'استشاري',
      specialtyId: 'sp_booking_1',
      rating: 4.8,
      experienceYears: 10,
      consultationFee: 250,
      photoUrl: '',
    },
  ]);
  catalogApi.listDoctorAvailability.mockResolvedValue([
    {
      id: 'slot_test',
      doctorId: 'dr_booking_1',
      date: '2035-06-12',
      startTime: '09:30',
      endTime: '10:00',
      available: true,
    },
  ]);
});
afterEach(cleanup);

describe('BookingPage Appointment QR confirmation', () => {
  it('shows the exact reference returned by the successful booking service', async () => {
    appointmentsApi.create.mockResolvedValue(bookedAppointment);
    renderBooking();

    await confirmBooking();

    expect(await screen.findByRole('heading', { name: 'تم تأكيد حجزك' })).toBeInTheDocument();
    expect(await screen.findByTestId('appointment-qr-svg')).toHaveAttribute(
      'data-value',
      bookedAppointment.appointmentQrReference,
    );
    expect(screen.getAllByText(/BK-BOOK01/)).toHaveLength(2);
    expect(screen.getByText('د. طبيب الاختبار')).toBeInTheDocument();
    expect(screen.getByText('09:30')).toBeInTheDocument();
    expect(appointmentsApi.create).toHaveBeenCalledTimes(1);
    expect(appointmentsApi.create).toHaveBeenCalledWith(
      expect.objectContaining({ patientId: 'pt_booking_test', date: '2035-06-12', time: '09:30' }),
    );
  });

  it('does not display a QR when booking fails', async () => {
    appointmentsApi.create.mockRejectedValue(new Error('تعذّر الحجز للاختبار.'));
    renderBooking();

    await confirmBooking();

    expect(await screen.findByRole('alert')).toHaveTextContent('تعذّر الحجز للاختبار.');
    expect(screen.queryByTestId('appointment-qr-svg')).not.toBeInTheDocument();
  });

  it('returns to date selection with an Arabic notice when link date is in the past', async () => {
    render(
      <MemoryRouter initialEntries={['/doctors/dr_booking_1/book?date=2020-01-01&time=09:00']}>
        <Routes>
          <Route path="/doctors/:doctorId/book" element={<BookingPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'التاريخ المطلوب غير متاح، اختر موعدًا آخر',
    );
    expect(await screen.findByLabelText(/التاريخ/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/رقم الهاتف/)).not.toBeInTheDocument();
  });

  it('returns to date selection with an Arabic notice when link time is unavailable', async () => {
    render(
      <MemoryRouter initialEntries={['/doctors/dr_booking_1/book?date=2035-06-12&time=10:00']}>
        <Routes>
          <Route path="/doctors/:doctorId/book" element={<BookingPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'التاريخ المطلوب غير متاح، اختر موعدًا آخر',
    );
    expect(await screen.findByLabelText(/التاريخ/)).toBeInTheDocument();
    expect(screen.queryByLabelText(/رقم الهاتف/)).not.toBeInTheDocument();
  });
});
