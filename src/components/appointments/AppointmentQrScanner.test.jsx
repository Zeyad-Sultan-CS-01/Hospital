import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AppointmentQrScanner from './AppointmentQrScanner.jsx';

const scannerHarness = vi.hoisted(() => ({
  decode: vi.fn(),
  callback: null,
  controls: { stop: vi.fn() },
}));

vi.mock('@zxing/browser', () => ({
  BrowserQRCodeReader: class {
    constructor(...args) {
      scannerHarness.constructorArgs = args;
    }

    decodeFromVideoDevice(...args) {
      return scannerHarness.decode(...args);
    }
  },
}));

let stream;

beforeEach(() => {
  vi.clearAllMocks();
  scannerHarness.callback = null;
  scannerHarness.decode.mockImplementation(async (_deviceId, video, callback) => {
    video.srcObject = stream;
    scannerHarness.callback = callback;
    return scannerHarness.controls;
  });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: { getUserMedia: vi.fn() },
  });
  stream = { getTracks: vi.fn(() => [{ stop: vi.fn() }]) };
});
afterEach(() => {
  cleanup();
  delete navigator.mediaDevices;
});

describe('AppointmentQrScanner', () => {
  it('starts with explicit user action, requests rear/default camera, then stops after one scan', async () => {
    const onReference = vi.fn();
    const trackStop = vi.fn();
    stream.getTracks.mockReturnValue([{ stop: trackStop }]);
    render(<AppointmentQrScanner onReference={onReference} />);

    expect(scannerHarness.decode).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'بدء المسح بالكاميرا' }));
    await screen.findByText('الكاميرا تعمل. وجّهها إلى رمز QR الخاص بالموعد.');
    expect(scannerHarness.decode).toHaveBeenCalledWith(
      undefined,
      expect.any(HTMLVideoElement),
      expect.any(Function),
    );
    expect(scannerHarness.constructorArgs[1]).toEqual({ delayBetweenScanAttempts: 300 });

    scannerHarness.callback(
      { getText: () => `apqr_v1_${'41'.repeat(32)}` },
      undefined,
      scannerHarness.controls,
    );
    scannerHarness.callback(
      { getText: () => `apqr_v1_${'41'.repeat(32)}` },
      undefined,
      scannerHarness.controls,
    );

    expect(onReference).toHaveBeenCalledTimes(1);
    expect(trackStop).toHaveBeenCalledTimes(1);
    expect(scannerHarness.controls.stop).toHaveBeenCalledTimes(1);
  });

  it('allows scanning to be stopped manually and cleans tracks on unmount', async () => {
    const trackStop = vi.fn();
    stream.getTracks.mockReturnValue([{ stop: trackStop }]);
    const view = render(<AppointmentQrScanner onReference={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'بدء المسح بالكاميرا' }));
    await screen.findByText('الكاميرا تعمل. وجّهها إلى رمز QR الخاص بالموعد.');
    fireEvent.click(screen.getByRole('button', { name: 'إيقاف المسح' }));

    expect(trackStop).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'بدء المسح بالكاميرا' })).toBeInTheDocument();
    view.unmount();
  });

  it('shows a specific permission-denied message and releases the preview stream', async () => {
    const trackStop = vi.fn();
    stream.getTracks.mockReturnValue([{ stop: trackStop }]);
    scannerHarness.decode.mockImplementationOnce(async (_deviceId, video) => {
      video.srcObject = stream;
      throw Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' });
    });
    render(<AppointmentQrScanner onReference={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'بدء المسح بالكاميرا' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('تم رفض إذن الكاميرا');
    expect(trackStop).toHaveBeenCalled();
  });

  it('handles browsers without camera access without attempting to start the decoder', () => {
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: undefined });
    render(<AppointmentQrScanner onReference={vi.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: 'بدء المسح بالكاميرا' }));

    expect(screen.getByRole('alert')).toHaveTextContent('الكاميرا غير متاحة');
    expect(scannerHarness.decode).not.toHaveBeenCalled();
  });
});
