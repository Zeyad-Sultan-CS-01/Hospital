import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import ReceptionAppointmentScannerPage from './ReceptionAppointmentScannerPage.jsx';
import { todayISO } from '../utils/format.js';

const services = vi.hoisted(() => ({
  lookup: vi.fn(),
  validate: vi.fn(),
  checkIn: vi.fn(),
}));

vi.mock('../components/appointments/AppointmentQrScanner.jsx', () => ({
  default: ({ onReference }) => (
    <button type="button" onClick={() => onReference(`apqr_v1_${'41'.repeat(32)}`)}>
      اختبار قراءة QR
    </button>
  ),
}));

vi.mock('../services/mockApi.js', () => ({
  appointmentsApi: { getByQrReference: services.lookup },
}));

vi.mock('../services/clinicWorkflow.js', () => ({
  clinicWorkflow: {
    validateAppointmentQrCheckIn: services.validate,
    checkInAndQueue: services.checkIn,
  },
}));

const reference = `apqr_v1_${'41'.repeat(32)}`;
const appointment = {
  id: 'appointment-1',
  patientId: 'patient-1',
  patientName: 'مريض تجريبي',
  bookingNumber: 'SH-101',
  doctorId: 'doctor-1',
  doctorName: 'د. طبيب تجريبي',
  date: '2026-12-20',
  time: '10:30',
  status: 'confirmed',
  checkedInAt: null,
};

function renderPage() {
  return render(
    <MemoryRouter>
      <ReceptionAppointmentScannerPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  services.lookup.mockResolvedValue({ ...appointment });
  services.validate.mockResolvedValue({ ...appointment });
  services.checkIn.mockResolvedValue({
    ...appointment,
    status: 'waiting',
    checkedInAt: '2026-12-20T07:30:00.000Z',
  });
});

afterEach(cleanup);

describe('ReceptionAppointmentScannerPage', () => {
  it('looks up a valid manual reference and requires explicit confirmation before check-in', async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('مرجع QR للحجز'), {
      target: { value: reference },
    });
    fireEvent.click(screen.getByRole('button', { name: 'البحث عن الموعد' }));

    expect(await screen.findByText('SH-101')).toBeInTheDocument();
    expect(screen.getByText('مريض تجريبي')).toBeInTheDocument();
    expect(screen.getByText('د. طبيب تجريبي')).toBeInTheDocument();
    expect(services.lookup).toHaveBeenCalledWith(reference);
    expect(services.validate).toHaveBeenCalledWith(reference, {
      expectedPatientId: 'patient-1',
      expectedDoctorId: 'doctor-1',
    });
    expect(screen.queryByText('01000000000')).not.toBeInTheDocument();
    expect(screen.queryByText('ملاحظات طبية سرية')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'تأكيد الوصول' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(services.checkIn).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'تأكيد الوصول وإضافة إلى الانتظار' }));
    await waitFor(() =>
      expect(services.checkIn).toHaveBeenCalledWith('appointment-1', 'patient-1'),
    );
    expect(await screen.findByText('تم تأكيد وصول المريض بنجاح')).toBeInTheDocument();
    expect(screen.getByText('وصل إلى العيادة')).toBeInTheDocument();
    expect(screen.getByText('في قائمة الانتظار')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'تأكيد الوصول' })).toBeDisabled();
  });

  it('keeps the same-day rule at confirmation and prevents repeat check-in', async () => {
    services.lookup.mockResolvedValueOnce({ ...appointment, date: todayISO() });
    renderPage();
    fireEvent.change(screen.getByLabelText('مرجع QR للحجز'), {
      target: { value: reference },
    });
    fireEvent.click(screen.getByRole('button', { name: 'البحث عن الموعد' }));
    expect(await screen.findByRole('button', { name: 'تأكيد الوصول' })).toBeInTheDocument();

    services.validate.mockRejectedValueOnce(new Error('لا يمكن تسجيل الوصول إلا في تاريخ الموعد.'));
    fireEvent.click(screen.getByRole('button', { name: 'تأكيد الوصول' }));
    fireEvent.click(screen.getByRole('button', { name: 'تأكيد الوصول وإضافة إلى الانتظار' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'لا يمكن تسجيل الوصول إلا في تاريخ الموعد.',
    );
    expect(services.checkIn).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'تأكيد الوصول' })).toBeDisabled();
  });

  it('rejects malformed input without looking up an appointment', async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText('مرجع QR للحجز'), {
      target: { value: 'not-a-qr-reference' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'البحث عن الموعد' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('صيغة رمز QR غير صالحة');
    expect(services.lookup).not.toHaveBeenCalled();
  });

  it('shows lookup failures and disables the check-in action for ineligible appointments', async () => {
    services.lookup.mockRejectedValueOnce(new Error('لم يتم العثور على موعد بهذا المعرّف.'));
    renderPage();
    fireEvent.change(screen.getByLabelText('مرجع QR للحجز'), { target: { value: reference } });
    fireEvent.click(screen.getByRole('button', { name: 'البحث عن الموعد' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('لم يتم العثور على موعد');

    services.lookup.mockResolvedValueOnce({ ...appointment, status: 'cancelled' });
    services.validate.mockRejectedValueOnce(new Error('لا يمكن تسجيل الوصول لموعد ملغى.'));
    fireEvent.click(screen.getByRole('button', { name: 'البحث عن الموعد' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('لا يمكن تسجيل الوصول لموعد ملغى');
    expect(screen.getByRole('button', { name: 'تأكيد الوصول' })).toBeDisabled();
    expect(services.checkIn).not.toHaveBeenCalled();
  });

  it('disables arrival with an Arabic same-day reason for a non-today appointment', async () => {
    services.validate.mockRejectedValueOnce(new Error('لا يمكن تسجيل الوصول إلا في تاريخ الموعد.'));
    renderPage();
    fireEvent.change(screen.getByLabelText('مرجع QR للحجز'), { target: { value: reference } });
    fireEvent.click(screen.getByRole('button', { name: 'البحث عن الموعد' }));

    expect(await screen.findByRole('button', { name: 'تأكيد الوصول' })).toBeDisabled();
    expect(await screen.findByRole('alert')).toHaveTextContent('وليس اليوم');
  });

  it('uses the same lookup and check-in workflow for a decoded camera reference', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'اختبار قراءة QR' }));
    expect(await screen.findByText('SH-101')).toBeInTheDocument();
    expect(services.lookup).toHaveBeenCalledWith(reference);
  });
});
