'use client';

import { RouteErrorBoundary } from '@/components/error/RouteErrorBoundary';
import { ErrorFactory } from '@/utils/errorFactory';
import { ErrorCategory } from '@/types/errors';

export default function FormsError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorBoundary
      error={ErrorFactory.fromError(error, ErrorCategory.VALIDATION, {
        context: {
          route: 'forms',
          section: 'form-submissions',
          digest: error.digest,
        },
      })}
      routeName="Forms"
      resetError={reset}
    />
  );
}
