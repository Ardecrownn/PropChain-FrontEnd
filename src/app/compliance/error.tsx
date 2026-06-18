'use client';

import { RouteErrorBoundary } from '@/components/error/RouteErrorBoundary';
import { ErrorFactory } from '@/utils/errorFactory';
import { ErrorCategory } from '@/types/errors';

export default function ComplianceError({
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
          route: 'compliance',
          section: 'kyc-compliance',
          digest: error.digest,
        },
      })}
      routeName="Compliance"
      resetError={reset}
    />
  );
}
