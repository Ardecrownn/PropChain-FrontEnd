'use client';

import { RouteErrorBoundary } from '@/components/error/RouteErrorBoundary';
import { ErrorFactory } from '@/utils/errorFactory';
import { ErrorCategory } from '@/types/errors';

export default function GovernanceError({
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
          route: 'governance',
          section: 'dao-governance',
          digest: error.digest,
        },
      })}
      routeName="Governance"
      resetError={reset}
    />
  );
}
