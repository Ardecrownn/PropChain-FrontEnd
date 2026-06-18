'use client';

import { RouteErrorBoundary } from '@/components/error/RouteErrorBoundary';
import { ErrorFactory } from '@/utils/errorFactory';
import { ErrorCategory } from '@/types/errors';

export default function SecondaryMarketError({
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
          route: 'secondary-market',
          section: 'token-trading',
          digest: error.digest,
        },
      })}
      routeName="Secondary Market"
      resetError={reset}
    />
  );
}
