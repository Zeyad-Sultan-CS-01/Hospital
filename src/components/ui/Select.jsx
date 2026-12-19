import { forwardRef, useId } from 'react';

/**
 * Labelled select. Provide options either as an `options` array or as
 * <option> children. A `placeholder` renders an empty first option.
 *
 * @param {{
 *   label?: string,
 *   id?: string,
 *   error?: string,
 *   hint?: string,
 *   required?: boolean,
 *   className?: string,
 *   placeholder?: string,
 *   options?: Array<{ value: string, label: string }>,
 *   children?: import('react').ReactNode,
 * } & import('react').SelectHTMLAttributes<HTMLSelectElement>} props
 */
const Select = forwardRef(function Select(
  {
    label,
    id,
    error,
    hint,
    required = false,
    className = '',
    placeholder,
    options,
    children,
    ...props
  },
  ref,
) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const errorId = `${selectId}-error`;
  const hintId = `${selectId}-hint`;
  const describedBy =
    [error ? errorId : null, hint && !error ? hintId : null].filter(Boolean).join(' ') || undefined;

  return (
    <div className={`field ${className}`.trim()}>
      {label && (
        <label htmlFor={selectId}>
          {label}
          {required && (
            <span className="field__required" aria-hidden="true">
              {' '}
              *
            </span>
          )}
        </label>
      )}
      <select
        ref={ref}
        {...props}
        id={selectId}
        required={required}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={describedBy}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options
          ? options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))
          : children}
      </select>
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

export default Select;
