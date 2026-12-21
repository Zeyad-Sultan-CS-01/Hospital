import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ProfilePhotoManager from './ProfilePhotoManager.jsx';

const updateProfilePhoto = vi.fn();

vi.mock('../../hooks/useAuth.js', () => ({
  useAuth: () => ({ updateProfilePhoto }),
}));

const user = { id: 'u_reception_1', name: 'أحمد محمد', role: 'reception', photoUrl: '' };

beforeEach(() => {
  vi.clearAllMocks();
  globalThis.URL.createObjectURL = vi.fn(() => 'blob:preview');
  globalThis.URL.revokeObjectURL = vi.fn();
  globalThis.Image = class MockImage {
    naturalWidth = 800;
    naturalHeight = 1000;

    set src(value) {
      this.currentSrc = value;
      queueMicrotask(() => this.onload?.());
    }
  };
});

afterEach(() => {
  vi.restoreAllMocks();
});

function openManager(currentUser = user) {
  render(<ProfilePhotoManager user={currentUser} role={currentUser.role} />);
  fireEvent.click(screen.getByRole('button', { name: 'إدارة الصورة الشخصية' }));
  return screen.getByRole('dialog');
}

describe('ProfilePhotoManager', () => {
  it('renders the manager as a body-level dialog and locks scroll', () => {
    const dialog = openManager();

    expect(dialog.closest('.photo-dialog-backdrop')?.parentElement).toBe(document.body);
    expect(document.body.style.overflow).toBe('hidden');
  });

  it('closes on Escape and restores page scrolling', () => {
    openManager();

    fireEvent.keyDown(document, { key: 'Escape' });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
  });

  it('closes when the backdrop itself is clicked', () => {
    const dialog = openManager();
    const backdrop = dialog.closest('.photo-dialog-backdrop');

    fireEvent.mouseDown(backdrop, { target: backdrop, currentTarget: backdrop });

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders the Reception manager and opens the real file input', () => {
    const inputClick = vi.spyOn(HTMLInputElement.prototype, 'click');
    const dialog = openManager();

    fireEvent.click(screen.getByRole('button', { name: 'رفع صورة' }));

    expect(dialog.querySelector('input[type="file"]')).toHaveAttribute(
      'accept',
      'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp',
    );
    expect(inputClick).toHaveBeenCalledTimes(1);
  });

  it('previews and saves an accepted Reception image without changing another account', async () => {
    const dialog = openManager();
    const file = new File(['portrait'], 'portrait.webp', { type: 'image/webp' });

    fireEvent.click(screen.getByRole('button', { name: 'رفع صورة' }));
    fireEvent.change(dialog.querySelector('input[type="file"]'), { target: { files: [file] } });

    expect(await screen.findByAltText('معاينة الصورة الجديدة')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'حفظ التغييرات' }));

    await waitFor(() => expect(updateProfilePhoto).toHaveBeenCalledWith(file));
  });

  it('rejects images that are too small before saving', async () => {
    globalThis.Image = class SmallImage {
      naturalWidth = 80;
      naturalHeight = 80;

      set src(value) {
        this.currentSrc = value;
        queueMicrotask(() => this.onload?.());
      }
    };
    const dialog = openManager();
    const file = new File(['tiny'], 'tiny.png', { type: 'image/png' });

    fireEvent.change(dialog.querySelector('input[type="file"]'), { target: { files: [file] } });

    expect(await screen.findByRole('alert')).toHaveTextContent('أبعاد الصورة');
    expect(screen.getByRole('button', { name: 'حفظ التغييرات' })).toBeDisabled();
    expect(updateProfilePhoto).not.toHaveBeenCalled();
  });

  it('removes the current upload and delegates deletion to the authenticated user', async () => {
    openManager({ ...user, photoUrl: 'blob:current' });

    fireEvent.click(screen.getByRole('button', { name: 'إزالة الصورة' }));

    await waitFor(() => expect(updateProfilePhoto).toHaveBeenCalledWith(null));
  });

  it('keeps the same manager available for doctor accounts', () => {
    openManager({ id: 'dr_1', name: 'د. أحمد الشريف', role: 'doctor', photoUrl: '' });
    expect(screen.getByRole('button', { name: 'رفع صورة' })).toBeInTheDocument();
  });
});
