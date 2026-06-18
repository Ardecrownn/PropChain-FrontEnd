'use client';

import { RouteErrorBoundary } from '@/components/error/RouteErrorBoundary';
import { ErrorFactory } from '@/utils/errorFactory';
import { ErrorCategory } from '@/types/errors';

export default function AdminError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <RouteErrorBoundary
      error={ErrorFactory.fromError(error, ErrorCategory.PERMISSION, {
        context: {
          route: 'admin',
          section: 'admin-panel',
          digest: error.digest,
        },
      })}
      routeName="Admin"
      resetError={reset}
    />
  );
}
