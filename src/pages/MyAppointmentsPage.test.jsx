import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import MyAppointmentsPage from './MyAppointmentsPage.jsx';

vi.mock('../services/mockApi.js', () => ({
  appointmentsApi: { list: vi.fn(), cancel: vi.fn() },
  catalogApi: { listSpecialties: vi.fn() },
}));
vi.mock('../hooks/useAuth.js', () => ({
  useAuth: () => ({ user: { id: 'pt_owned', name: 'مريض صاحب المواعيد' } }),
}));
vi.mock('../hooks/useToast.js', () => ({ useToast: () => ({ toast: vi.fn() }) }));
vi.mock('qrcode.react', () => ({
  QRCodeSVG: ({ value }) => <svg data-testid="appointment-qr-svg" data-value={value} />,
}));

import { appointmentsApi, catalogApi } from '../services/mockApi.js';

const referenceOne = `apqr_v1_${'a1'.repeat(32)}`;
const referenceTwo = `apqr_v1_${'b2'.repeat(32)}`;

function appointment(id, status, patientId = 'pt_owned', reference = referenceOne) {
  return {
    id,
    patientId,
    patientName: 'مريض صاحب المواعيد',
    doctorId: 'dr_1',
    doctorName: 'د. أحمد الشريف',
    date: '2035-06-12',
    time: '09:30',
    bookingNumber: `BK-${id}`,
    appointmentQrReference: reference,
    status,
  };
}

const records = [
  appointment('ap_pending', 'pending', 'pt_owned', referenceOne),
  appointment('ap_waiting', 'waiting', 'pt_owned', referenceTwo),
  appointment('ap_completed', 'completed'),
  appointment('ap_cancelled', 'cancelled'),
  {
    ...appointment('ap_other_patient', 'pending', 'pt_other', `apqr_v1_${'c3'.repeat(32)}`),
    patientName: 'مريض آخر خارج الحساب',
  },
];

function renderPage() {
  return render(
    <MemoryRouter>
      <MyAppointmentsPage />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  appointmentsApi.list.mockImplementation(async ({ patientId }) =>
    records.filter((item) => item.patientId === patientId),
  );
  catalogApi.listSpecialties.mockResolvedValue([]);
});
afterEach(cleanup);

describe('MyAppointmentsPage Appointment QR access', () => {
  it('requests only the signed-in patient appointments and displays each exact reference', async () => {
    renderPage();
    const buttons = await screen.findAllByRole('button', { name: 'عرض QR الحجز' });

    expect(appointmentsApi.list).toHaveBeenCalledWith({ patientId: 'pt_owned' });
    expect(screen.queryByText('مريض آخر خارج الحساب')).not.toBeInTheDocument();
    expect(buttons).toHaveLength(2);
    expect(screen.getByText('تم الكشف', { selector: '.badge' })).toBeInTheDocument();
    expect(screen.getByText('أُلغي', { selector: '.badge' })).toBeInTheDocument();

    fireEvent.click(buttons[0]);
    expect(await screen.findByTestId('appointment-qr-svg')).toHaveAttribute(
      'data-value',
      referenceOne,
    );
    fireEvent.click(screen.getByRole('button', { name: 'إغلاق' }));
    await waitFor(() => expect(screen.queryByTestId('appointment-qr-svg')).not.toBeInTheDocument());

    fireEvent.click(buttons[1]);
    expect(await screen.findByTestId('appointment-qr-svg')).toHaveAttribute(
      'data-value',
      referenceTwo,
    );
    expect(
      screen.getByText('تم تسجيل وصولك بالفعل. لا يمكن استخدام الرمز لتسجيل وصول آخر.'),
    ).toBeInTheDocument();
  });

  it('shows a safe message when an eligible appointment has no stored reference', async () => {
    appointmentsApi.list.mockResolvedValueOnce([
      appointment('ap_missing_qr', 'confirmed', 'pt_owned', null),
    ]);
    renderPage();
    fireEvent.click(await screen.findByRole('button', { name: 'عرض QR الحجز' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('رمز QR غير متاح');
    expect(screen.queryByTestId('appointment-qr-svg')).not.toBeInTheDocument();
  });
});
