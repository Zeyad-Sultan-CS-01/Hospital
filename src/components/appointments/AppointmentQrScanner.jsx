import { useEffect, useRef, useState } from 'react';
import { BrowserQRCodeReader } from '@zxing/browser';
import Button from '../ui/Button.jsx';
import Icon from '../ui/Icon.jsx';

function cameraErrorMessage(error) {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') {
    return 'تم رفض إذن الكاميرا. اسمح باستخدام الكاميرا من إعدادات المتصفح ثم أعد المحاولة.';
  }
  if (error?.name === 'NotFoundError' || error?.name === 'DevicesNotFoundError') {
    return 'لم يتم العثور على كاميرا متاحة في هذا الجهاز.';
  }
  if (error?.name === 'NotReadableError' || error?.name === 'TrackStartError') {
    return 'تعذّر تشغيل الكاميرا. قد تكون قيد الاستخدام في تطبيق آخر.';
  }
  return 'تعذّر بدء الكاميرا. تحقق من اتصال آمن وإذن الكاميرا ثم أعد المحاولة.';
}

/** Real camera-based QR scanner. Camera permission is requested only on click. */
export default function AppointmentQrScanner({ onReference }) {
  const videoRef = useRef(null);
  const controlsRef = useRef(null);
  const generationRef = useRef(0);
  const handledScanRef = useRef(false);
  const mountedRef = useRef(false);
  const [cameraStatus, setCameraStatus] = useState('idle');
  const [cameraError, setCameraError] = useState('');

  const statusLabel =
    cameraStatus === 'starting'
      ? 'يعمل الآن'
      : cameraStatus === 'scanning'
        ? 'جاهز للقراءة'
        : cameraStatus === 'error'
          ? 'تعذّر التشغيل'
          : 'جاهز للبدء';

  const releasePreviewTracks = () => {
    const stream = videoRef.current?.srcObject;
    if (stream && typeof stream.getTracks === 'function') {
      stream.getTracks().forEach((track) => track.stop());
    }
    if (videoRef.current) videoRef.current.srcObject = null;
  };

  const stopScanning = () => {
    generationRef.current += 1;
    try {
      controlsRef.current?.stop();
    } catch {
      // Track cleanup below remains authoritative if the decoder has already stopped.
    }
    controlsRef.current = null;
    releasePreviewTracks();
    setCameraStatus('idle');
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      generationRef.current += 1;
      try {
        controlsRef.current?.stop();
      } catch {
        // Ignore a decoder that has already stopped.
      }
      controlsRef.current = null;
      releasePreviewTracks();
    };
  }, []);

  const startScanning = async () => {
    if (cameraStatus === 'starting' || cameraStatus === 'scanning') return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraStatus('error');
      setCameraError(
        'الكاميرا غير متاحة في هذا المتصفح أو على هذا الاتصال. استخدم الإدخال اليدوي.',
      );
      return;
    }

    const generation = generationRef.current + 1;
    generationRef.current = generation;
    handledScanRef.current = false;
    setCameraError('');
    setCameraStatus('starting');

    try {
      const reader = new BrowserQRCodeReader(undefined, { delayBetweenScanAttempts: 300 });
      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result, _error, callbackControls) => {
          if (!result || generation !== generationRef.current || handledScanRef.current) return;
          const reference = result.getText();
          if (!reference) return;
          handledScanRef.current = true;
          controlsRef.current = callbackControls;
          stopScanning();
          onReference(reference);
        },
      );

      if (!mountedRef.current || generation !== generationRef.current) {
        if (!handledScanRef.current) controls.stop();
        releasePreviewTracks();
        return;
      }
      controlsRef.current = controls;
      setCameraStatus('scanning');
    } catch (error) {
      releasePreviewTracks();
      if (!mountedRef.current || generation !== generationRef.current) return;
      setCameraStatus('error');
      setCameraError(cameraErrorMessage(error));
    }
  };

  return (
    <section className="appointment-scanner card" aria-labelledby="appointment-scanner-heading">
      <div className="appointment-scanner__header">
        <div className="appointment-scanner__title">
          <span className="appointment-scanner__icon" aria-hidden="true">
            <Icon name="scan" size={22} />
          </span>
          <div>
            <h2 id="appointment-scanner-heading">مسح رمز QR للموعد</h2>
            <p className="muted">وجّه الكاميرا إلى الرمز للتحقق من الحجز بأمان.</p>
          </div>
        </div>
        <span className={`scanner-status scanner-status--${cameraStatus}`} role="status">
          <span aria-hidden="true" />
          {statusLabel}
        </span>
      </div>
      <div
        className={`appointment-scanner__viewport ${cameraStatus === 'scanning' ? 'is-active' : ''}`.trim()}
      >
        <video
          ref={videoRef}
          className="appointment-scanner__video"
          muted
          playsInline
          aria-label="معاينة كاميرا مسح رمز الموعد"
        />
        {cameraStatus !== 'scanning' && (
          <div className="appointment-scanner__placeholder">
            <span className="appointment-scanner__placeholder-icon" aria-hidden="true">
              <Icon name={cameraStatus === 'error' ? 'alert' : 'scan'} size={30} />
            </span>
            <strong>
              {cameraStatus === 'starting'
                ? 'جارٍ تجهيز الكاميرا…'
                : cameraStatus === 'error'
                  ? 'تعذّر تشغيل الكاميرا'
                  : 'الكاميرا جاهزة عند طلبك'}
            </strong>
            <span>
              {cameraStatus === 'error'
                ? 'يمكنك استخدام الإدخال اليدوي أدناه.'
                : 'اضغط بدء المسح لطلب إذن الكاميرا.'}
            </span>
          </div>
        )}
        <span className="appointment-scanner__frame" aria-hidden="true" />
      </div>
      <p className="muted appointment-scanner__permission-hint">
        ستظهر نافذة إذن المتصفح عند البدء. اختر السماح، ووجّه الكاميرا إلى رمز QR كامل وواضح.
      </p>
      <div className="row appointment-scanner__actions">
        {cameraStatus === 'scanning' || cameraStatus === 'starting' ? (
          <Button variant="secondary" onClick={stopScanning}>
            <Icon name="alert" size={17} />
            إيقاف المسح
          </Button>
        ) : (
          <Button onClick={startScanning} loading={cameraStatus === 'starting'}>
            {(cameraStatus === 'idle' || cameraStatus === 'error') && (
              <Icon name="scan" size={17} />
            )}
            بدء المسح بالكاميرا
          </Button>
        )}
      </div>
      {cameraStatus === 'scanning' && (
        <p className="appointment-scanner__live" role="status">
          الكاميرا تعمل. وجّهها إلى رمز QR الخاص بالموعد.
        </p>
      )}
      {cameraError && (
        <p className="error" role="alert">
          {cameraError}
        </p>
      )}
    </section>
  );
}
