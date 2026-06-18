'use client';

import { RouteErrorBoundary } from '@/components/error/RouteErrorBoundary';
import { ErrorFactory } from '@/utils/errorFactory';
import { ErrorCategory } from '@/types/errors';

export default function UxImprovementsDemoError({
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
          route: 'ux-improvements-demo',
          section: 'ux-demo',
          digest: error.digest,
        },
      })}
      routeName="UX Improvements Demo"
      resetError={reset}
    />
  );
}
