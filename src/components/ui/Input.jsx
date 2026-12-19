import { forwardRef, useId } from 'react';

/**
 * Labelled text input with optional hint and error message.
 * Extends the native input, so every native prop (type, value, onChange, ...) works.
 *
 * @param {{
 *   label?: string,
 *   id?: string,
 *   error?: string,
 *   hint?: string,
 *   required?: boolean,
 *   className?: string,
 * } & import('react').InputHTMLAttributes<HTMLInputElement>} props
 */
const Input = forwardRef(function Input(
  { label, id, error, hint, required = false, className = '', ...props },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const errorId = `${inputId}-error`;
  const hintId = `${inputId}-hint`;
  const describedBy =
    [error ? errorId : null, hint && !error ? hintId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`field ${className}`.trim()}>
      {label && (
        <label htmlFor={inputId}>
          {label}
          {required && (
            <span className="field__required" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </label>
      )}
      <input
        ref={ref}
        {...props}
        id={inputId}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
      />
      {hint && !error && (
        <p id={hintId} className="field__hint">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} className="field__error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
});

export default Input;
