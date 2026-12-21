import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAuth } from '../../hooks/useAuth.js';
import ProfileAvatar from './ProfileAvatar.jsx';

const TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const EXTENSIONS = /\.(jpe?g|png|webp)$/i;
const MAX = 5 * 1024 * 1024;
const MIN_DIMENSION = 160;
const MAX_DIMENSION = 4096;

function readImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('invalid-image'));
    reader.onabort = () => reject(new Error('invalid-image'));
    reader.onload = () => {
      const source = typeof reader.result === 'string' ? reader.result : '';
      if (!source) {
        reject(new Error('invalid-image'));
        return;
      }
      const image = new Image();
      image.onload = () =>
        resolve({
          src: source,
          width: image.naturalWidth || image.width,
          height: image.naturalHeight || image.height,
        });
      image.onerror = () => reject(new Error('invalid-image'));
      image.src = source;
    };
    reader.readAsDataURL(file);
  });
}

export default function ProfilePhotoManager({ user, role, onOpenChange }) {
  const { updateProfilePhoto } = useAuth();
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const input = useRef(null);
  const dialog = useRef(null);
  const opener = useRef(null);

  const close = useCallback(() => {
    if (busy) return;
    setOpen(false);
    setFile(null);
    setPreview('');
    setError('');
    onOpenChange?.(false);
    requestAnimationFrame(() => opener.current?.focus());
  }, [busy, onOpenChange]);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const frame = requestAnimationFrame(() => dialog.current?.querySelector('button')?.focus());
    const keydown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        close();
      }
      if (event.key !== 'Tab' || !dialog.current) return;
      const focusable = [
        ...dialog.current.querySelectorAll('button:not([disabled]), input:not([disabled])'),
      ].filter((node) => !node.hidden);
      if (!focusable.length) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', keydown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('keydown', keydown);
      previous?.focus?.();
    };
  }, [open, close]);

  useEffect(() => {
    if (!open) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  const choose = async (next) => {
    setFile(null);
    setPreview('');
    setError('');
    if (!next) return;
    if (next.size > MAX) {
      setError('حجم الصورة يتجاوز الحد الأقصى 5 ميغابايت.');
      return;
    }
    if (!TYPES.has(next.type) && !EXTENSIONS.test(next.name)) {
      setError('اختر صورة JPG أو JPEG أو PNG أو WebP.');
      return;
    }
    try {
      const image = await readImage(next);
      if (
        image.width < MIN_DIMENSION ||
        image.height < MIN_DIMENSION ||
        image.width > MAX_DIMENSION ||
        image.height > MAX_DIMENSION
      ) {
        setError(`يجب أن تكون أبعاد الصورة بين ${MIN_DIMENSION} و${MAX_DIMENSION} بكسل.`);
        return;
      }
      setFile(next);
      setPreview(image.src);
    } catch {
      setError('تعذّر قراءة الصورة. اختر ملف صورة صالحاً ثم حاول مجدداً.');
    }
  };

  const save = async (blob) => {
    setBusy(true);
    setError('');
    try {
      await updateProfilePhoto(blob);
      setOpen(false);
      setFile(null);
      setPreview('');
      onOpenChange?.(false);
      setNotice(blob ? 'تم تحديث الصورة الشخصية.' : 'تمت إزالة الصورة الشخصية.');
    } catch {
      setError('تعذّر حفظ الصورة. تحقق من مساحة التخزين ثم حاول مجدداً.');
    } finally {
      setBusy(false);
    }
  };

  if (!['doctor', 'reception'].includes(role))
    return <ProfileAvatar user={user} role={role} size={32} />;
  return (
    <>
      <button
        ref={opener}
        className="photo-edit-trigger"
        type="button"
        aria-label="إدارة الصورة الشخصية"
        title="إدارة الصورة الشخصية"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
          setNotice('');
          onOpenChange?.(true);
        }}
      >
        <ProfileAvatar user={user} role={role} size={32} />
        <span aria-hidden="true">✎</span>
      </button>
      {notice && (
        <span className="sr-only" role="status">
          {notice}
        </span>
      )}
      {open &&
        createPortal(
          <div
            className="photo-dialog-backdrop"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) close();
            }}
          >
            <section
              ref={dialog}
              className="photo-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="photo-dialog-title"
              tabIndex="-1"
            >
              <h2 id="photo-dialog-title">الصورة الشخصية</h2>
              <div className="photo-dialog__preview">
                <ProfileAvatar user={user} role={role} size={112} />
                {preview && <img src={preview} alt="معاينة الصورة الجديدة" />}
              </div>
              <p>JPG أو JPEG أو PNG أو WebP، بحد أقصى 5 ميغابايت.</p>
              <input
                ref={input}
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                hidden
                onChange={async (event) => {
                  const selectedFile = event.target.files?.[0];
                  await choose(selectedFile);
                  event.target.value = '';
                }}
              />
              <button
                className="btn btn--secondary"
                type="button"
                onClick={() => input.current?.click()}
              >
                {user.photoUrl ? 'تغيير الصورة' : 'رفع صورة'}
              </button>
              {error && (
                <p className="photo-dialog__error" role="alert">
                  {error}
                </p>
              )}
              <footer>
                <button className="btn btn--ghost" type="button" disabled={busy} onClick={close}>
                  إلغاء
                </button>
                {user.photoUrl && !file && (
                  <button
                    className="btn btn--danger"
                    type="button"
                    disabled={busy}
                    onClick={() => save(null)}
                  >
                    إزالة الصورة
                  </button>
                )}
                <button
                  className="btn btn--primary"
                  type="button"
                  disabled={!file || busy}
                  onClick={() => save(file)}
                >
                  {busy ? 'جارٍ الحفظ…' : 'حفظ التغييرات'}
                </button>
              </footer>
            </section>
          </div>,
          document.body,
        )}
    </>
  );
}
