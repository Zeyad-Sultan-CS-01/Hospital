import EmptyState from './EmptyState.jsx';
import ErrorState from './ErrorState.jsx';
import LoadingState from './LoadingState.jsx';

/**
 * Renders the right state for an async screen: loading / error / empty,
 * otherwise the children. Guarantees every data screen has all three states
 * by composing the shared Loading / Error / Empty components.
 */
export default function AsyncState({
  status,
  error,
  isEmpty = false,
  emptyMessage = 'لا توجد بيانات لعرضها.',
  emptyAction,
  onRetry,
  children,
}) {
  if (status === 'loading') {
    return <LoadingState />;
  }

  if (status === 'error') {
    return <ErrorState message={error?.message ?? 'تعذّر تحميل البيانات.'} onRetry={onRetry} />;
  }

  if (isEmpty) {
    return <EmptyState message={emptyMessage} action={emptyAction} />;
  }

  return children;
}
