'use client';

import { RouteErrorBoundary } from '@/components/error/RouteErrorBoundary';
import { ErrorFactory } from '@/utils/errorFactory';
import { ErrorCategory } from '@/types/errors';

export default function I18nDemoError({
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
          route: 'i18n-demo',
          section: 'internationalisation-demo',
          digest: error.digest,
        },
      })}
      routeName="i18n Demo"
      resetError={reset}
    />
  );
}
