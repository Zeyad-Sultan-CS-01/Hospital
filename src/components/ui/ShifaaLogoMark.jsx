/** Original Shifaa health mark, shared across navigation and auth branding. */
export default function ShifaaLogoMark({ className = '' }) {
  return (
    <span className={`shifaa-logo-mark ${className}`.trim()} aria-hidden="true">
      <svg viewBox="0 0 40 40" focusable="false">
        <path d="M20 33s-12-7.2-12-16a7 7 0 0 1 12-4.8A7 7 0 0 1 32 17c0 8.8-12 16-12 16Z" />
        <path d="M11 21h5l2.2-4.2 3.6 8.1 2.2-4H29" />
      </svg>
    </span>
  );
}
