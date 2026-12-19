import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Modal from './Modal.jsx';

function renderModal(props = {}) {
  const onClose = vi.fn();
  render(
    <Modal open onClose={onClose} title="تفاصيل الموعد" description="ملخص الحجز" {...props}>
      <p>المحتوى</p>
      <button type="button">إجراء</button>
    </Modal>,
  );
  return { onClose };
}

describe('Modal', () => {
  it('renders nothing when closed', () => {
    render(
      <Modal open={false} title="t">
        x
      </Modal>,
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('exposes a modal dialog labelled by its title and described by its text', () => {
    renderModal();
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleName('تفاصيل الموعد');
    expect(dialog).toHaveAccessibleDescription('ملخص الحجز');
  });

  it('moves focus into the dialog when it opens', () => {
    renderModal();
    expect(screen.getByRole('button', { name: 'إغلاق' })).toHaveFocus();
  });

  it('calls onClose when Escape is pressed', async () => {
    const { onClose } = renderModal();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps Tab focus inside the dialog', () => {
    renderModal();
    const closeButton = screen.getByRole('button', { name: 'إغلاق' });
    const actionButton = screen.getByRole('button', { name: 'إجراء' });

    // Tab from the last focusable wraps around to the first.
    actionButton.focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(closeButton).toHaveFocus();

    // Shift+Tab from the first focusable wraps around to the last.
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(actionButton).toHaveFocus();
  });

  it('locks background scrolling while open', () => {
    const { rerender } = render(
      <Modal open title="t" onClose={() => {}}>
        x
      </Modal>,
    );
    expect(document.body.style.overflow).toBe('hidden');

    rerender(
      <Modal open={false} title="t" onClose={() => {}}>
        x
      </Modal>,
    );
    expect(document.body.style.overflow).toBe('');
  });

  it('restores focus to the trigger when it closes', async () => {
    function Harness() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            فتح
          </button>
          <Modal open={open} title="t" onClose={() => setOpen(false)}>
            <button type="button">إجراء</button>
          </Modal>
        </>
      );
    }

    render(<Harness />);
    const trigger = screen.getByRole('button', { name: 'فتح' });
    await userEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();
  });
});
