/**
 * Neutral empty-state message with an optional action.
 * @param {{ message?: string, action?: import('react').ReactNode }} props
 */
export default function EmptyState({ message = 'لا توجد بيانات لعرضها.', action }) {
  return (
    <div className="state state--empty">
      <p>{message}</p>
      {action}
    </div>
  );
}
