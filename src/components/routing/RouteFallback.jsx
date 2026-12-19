import LoadingState from '../ui/LoadingState.jsx';

/** Suspense fallback shown while a lazily-loaded route chunk is fetched. */
export default function RouteFallback() {
  return <LoadingState />;
}
