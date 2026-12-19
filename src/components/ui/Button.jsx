import { forwardRef } from 'react';

/**
 * Reusable button. Renders <button>; style-only variants come from index.css.
 * Link-shaped buttons use the same classes on <Link className="btn btn--primary">.
 *
 * When `loading` is set the button is disabled, flagged busy and shows a small
 * spinner before its label, so async submits give immediate visual feedback.
 */
const Button = forwardRef(function Button(
  {
    variant = 'primary',
    type = 'button',
    className = '',
    loading = false,
    disabled,
    children,
    ...props
  },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={`btn btn--${variant} ${className}`.trim()}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading && <span className="spinner spinner--sm" aria-hidden="true" />}
      {children}
    </button>
  );
});

export default Button;
