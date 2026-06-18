'use client';

import { RouteErrorBoundary } from '@/components/error/RouteErrorBoundary';
import { ErrorFactory } from '@/utils/errorFactory';
import { ErrorCategory } from '@/types/errors';

export default function TransactionsError({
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
          route: 'transactions',
          section: 'transaction-history',
          digest: error.digest,
        },
      })}
      routeName="Transactions"
      resetError={reset}
    />
  );
}
