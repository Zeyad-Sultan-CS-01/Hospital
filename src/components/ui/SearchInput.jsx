/**
 * Labelled search input. Debouncing is handled by the caller via useDebouncedValue.
 */
export default function SearchInput({ id, label = 'بحث', value, onChange, placeholder = 'ابحث…' }) {
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  );
}
