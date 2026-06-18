'use client';

import { RouteErrorBoundary } from '@/components/error/RouteErrorBoundary';
import { ErrorFactory } from '@/utils/errorFactory';
import { ErrorCategory } from '@/types/errors';

export default function DeveloperDetailError({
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
          route: 'developers/[id]',
          section: 'developer-detail',
          digest: error.digest,
        },
      })}
      routeName="Developer Detail"
      resetError={reset}
    />
  );
}
