'use client';

import { RouteErrorBoundary } from '@/components/error/RouteErrorBoundary';
import { ErrorFactory } from '@/utils/errorFactory';
import { ErrorCategory } from '@/types/errors';

export default function DevelopersError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorBoundary
      error={ErrorFactory.fromError(error, ErrorCategory.WEB3, {
        context: {
          route: 'developers',
          section: 'developer-portal',
          digest: error.digest,
        },
      })}
      routeName="Developers"
      resetError={reset}
    />
  );
}
