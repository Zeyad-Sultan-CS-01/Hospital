import { useEffect, useRef, useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { APPOINTMENT_STATUS } from '../../models/enums.js';
import { isAppointmentQrReference } from '../../utils/appointmentQrReference.js';
import Button from '../ui/Button.jsx';

const TERMINAL_STATUSES = [APPOINTMENT_STATUS.COMPLETED, APPOINTMENT_STATUS.CANCELLED];

function statusNotice(status) {
  if (status === APPOINTMENT_STATUS.PENDING) return 'الحجز بانتظار التأكيد.';
  if (
    [
      APPOINTMENT_STATUS.CHECKED_IN,
      APPOINTMENT_STATUS.WAITING,
      APPOINTMENT_STATUS.IN_CONSULTATION,
    ].includes(status)
  ) {
    return 'تم تسجيل وصولك بالفعل. لا يمكن استخدام الرمز لتسجيل وصول آخر.';
  }
  return '';
}

/** Render the appointment's stored opaque reference as a QR code. */
export default function AppointmentQrCode({ appointment, size = 176 }) {
  const qrRef = useRef(null);
  const objectUrlRef = useRef(null);
  const revokeTimerRef = useRef(null);
  const [downloadError, setDownloadError] = useState('');
  const reference = appointment?.appointmentQrReference;

  useEffect(
    () => () => {
      if (revokeTimerRef.current) window.clearTimeout(revokeTimerRef.current);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    },
    [],
  );

  if (TERMINAL_STATUSES.includes(appointment?.status)) {
    return (
      <p className="appointment-qr__notice" role="status">
        {appointment.status === APPOINTMENT_STATUS.CANCELLED
          ? 'هذا الموعد ملغى، لذلك لا يمكن استخدام رمز QR لتسجيل الوصول.'
          : 'اكتمل هذا الموعد، ولم يعد رمز QR متاحًا لتسجيل الوصول.'}
      </p>
    );
  }

  if (!reference) {
    return (
      <p className="error appointment-qr__error" role="alert">
        رمز QR غير متاح لهذا الموعد.
      </p>
    );
  }

  if (!isAppointmentQrReference(reference)) {
    return (
      <p className="error appointment-qr__error" role="alert">
        تعذّر عرض رمز QR لأن مرجع الموعد غير صالح.
      </p>
    );
  }

  const downloadQr = () => {
    setDownloadError('');
    const svg = qrRef.current?.querySelector('svg');
    if (!svg) {
      setDownloadError('تعذّر تجهيز صورة QR للتنزيل.');
      return;
    }
    try {
      const source = new XMLSerializer().serializeToString(svg);
      const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = url;
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `appointment-${appointment.bookingNumber || 'qr'}.svg`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      revokeTimerRef.current = window.setTimeout(() => {
        URL.revokeObjectURL(url);
        if (objectUrlRef.current === url) objectUrlRef.current = null;
      }, 1000);
    } catch {
      setDownloadError('تعذّر تنزيل رمز QR. حاول مرة أخرى.');
    }
  };

  return (
    <section className="appointment-qr" aria-label="رمز QR للحجز">
      <p className="appointment-qr__instruction">اعرض هذا الكود لموظف الاستقبال عند وصولك.</p>
      {statusNotice(appointment.status) && (
        <p className="appointment-qr__notice" role="status">
          {statusNotice(appointment.status)}
        </p>
      )}
      <div className="appointment-qr__image" ref={qrRef}>
        <QRCodeSVG
          value={reference}
          size={size}
          level="M"
          marginSize={2}
          bgColor="#ffffff"
          fgColor="#102d36"
          title="رمز QR لمعرّف الموعد"
        />
      </div>
      <p className="appointment-qr__booking">
        رقم الحجز: <strong className="code">{appointment.bookingNumber}</strong>
      </p>
      <Button variant="secondary" onClick={downloadQr}>
        تحميل صورة QR
      </Button>
      {downloadError && (
        <p className="error appointment-qr__error" role="alert">
          {downloadError}
        </p>
      )}
    </section>
  );
}
