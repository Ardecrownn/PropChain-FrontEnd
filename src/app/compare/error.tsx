'use client';

import { RouteErrorBoundary } from '@/components/error/RouteErrorBoundary';
import { ErrorFactory } from '@/utils/errorFactory';
import { ErrorCategory } from '@/types/errors';

export default function CompareError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorBoundary
      error={ErrorFactory.fromError(error, ErrorCategory.UI, {
        context: {
          route: 'compare',
          section: 'property-comparison',
          digest: error.digest,
        },
      })}
      routeName="Compare Properties"
      resetError={reset}
    />
  );
}
