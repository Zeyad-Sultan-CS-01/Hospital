import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { APPOINTMENT_STATUS } from '../../models/enums.js';
import AppointmentQrCode from './AppointmentQrCode.jsx';

vi.mock('qrcode.react', () => ({
  QRCodeSVG: ({ value, title }) => (
    <svg data-testid="appointment-qr-svg" data-value={value} aria-label={title} />
  ),
}));

const appointment = {
  appointmentQrReference: `apqr_v1_${'12'.repeat(32)}`,
  bookingNumber: 'BK-TEST01',
  patientName: 'اسم لا يدخل في QR',
  patientPhone: '01000000000',
  doctorName: 'طبيب الاختبار',
  notes: 'ملاحظة سرية لا تدخل في QR',
  status: APPOINTMENT_STATUS.CONFIRMED,
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('AppointmentQrCode', () => {
  it('renders only the appointment reference as the QR payload', () => {
    render(<AppointmentQrCode appointment={appointment} />);

    const qr = screen.getByTestId('appointment-qr-svg');
    expect(qr).toHaveAttribute('data-value', appointment.appointmentQrReference);
    expect(qr.getAttribute('data-value')).not.toContain(appointment.patientName);
    expect(qr.getAttribute('data-value')).not.toContain(appointment.patientPhone);
    expect(qr.getAttribute('data-value')).not.toContain(appointment.doctorName);
    expect(qr.getAttribute('data-value')).not.toContain(appointment.notes);
    expect(screen.getByText('اعرض هذا الكود لموظف الاستقبال عند وصولك.')).toBeInTheDocument();
    expect(screen.getByText(/BK-TEST01/)).toBeInTheDocument();
  });

  it('shows a safe error for missing or malformed references', () => {
    const { rerender } = render(
      <AppointmentQrCode appointment={{ ...appointment, appointmentQrReference: 'invalid' }} />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('غير صالح');
    expect(screen.queryByTestId('appointment-qr-svg')).not.toBeInTheDocument();

    rerender(<AppointmentQrCode appointment={{ ...appointment, appointmentQrReference: '' }} />);
    expect(screen.getByRole('alert')).toHaveTextContent('غير متاح');
  });

  it.each([APPOINTMENT_STATUS.CANCELLED, APPOINTMENT_STATUS.COMPLETED])(
    'does not render an active QR for terminal status %s',
    (status) => {
      render(<AppointmentQrCode appointment={{ ...appointment, status }} />);
      expect(screen.queryByTestId('appointment-qr-svg')).not.toBeInTheDocument();
      expect(screen.getByRole('status')).toBeInTheDocument();
    },
  );

  it('downloads an SVG image and revokes its object URL on unmount', () => {
    const createObjectUrl = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:appointment-qr');
    const revokeObjectUrl = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {});
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    const view = render(<AppointmentQrCode appointment={appointment} />);

    fireEvent.click(screen.getByRole('button', { name: 'تحميل صورة QR' }));

    expect(createObjectUrl).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'image/svg+xml;charset=utf-8' }),
    );
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalled();
    view.unmount();
    expect(revokeObjectUrl).toHaveBeenCalledWith('blob:appointment-qr');
  });
});
