import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ToastProvider } from '../../context/ToastContext.jsx';
import { useToast } from '../../hooks/useToast.js';

function Trigger({ tone = 'success' }) {
  const { toast } = useToast();
  return (
    <button type="button" onClick={() => toast('تم الحفظ بنجاح', { tone, duration: 0 })}>
      أضف إشعارًا
    </button>
  );
}

describe('ToastProvider / useToast', () => {
  it('renders no viewport before any toast is added', () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );
    expect(screen.queryByRole('region', { name: 'الإشعارات' })).not.toBeInTheDocument();
  });

  it('shows a toast when useToast().toast is called', async () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'أضف إشعارًا' }));

    expect(screen.getByText('تم الحفظ بنجاح')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('تم الحفظ بنجاح');
  });

  it('uses role="alert" for error toasts', async () => {
    render(
      <ToastProvider>
        <Trigger tone="error" />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'أضف إشعارًا' }));

    expect(screen.getByRole('alert')).toHaveTextContent('تم الحفظ بنجاح');
  });

  it('removes a toast when its close button is clicked', async () => {
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );

    await userEvent.click(screen.getByRole('button', { name: 'أضف إشعارًا' }));
    await userEvent.click(screen.getByRole('button', { name: 'إغلاق الإشعار' }));

    expect(screen.queryByText('تم الحفظ بنجاح')).not.toBeInTheDocument();
  });
});
