'use client';

import React, { Component } from 'react';
import type { ReactNode, ErrorInfo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Home, RefreshCw, AlertTriangle, Search } from 'lucide-react';
import type { AppError } from '@/types/errors';
import { ErrorCategory } from '@/types/errors';
import { ErrorFactory } from '@/utils/errorFactory';
import { getWalletErrorMessage } from '@/utils/errorHandling';
import { logger } from '@/utils/logger';

// ─── Fallback UI ──────────────────────────────────────────────────────────────

interface RouteErrorFallbackProps {
  error: AppError;
  routeName: string;
  onRetry: () => void;
  onNavigateHome: () => void;
}

const RouteErrorFallback: React.FC<RouteErrorFallbackProps> = ({
  error,
  routeName,
  onRetry,
  onNavigateHome,
}) => {
  const getErrorIcon = () => {
    switch (error.category) {
      case ErrorCategory.WEB3:
        return (
          <div className="w-16 h-16 bg-orange-100 dark:bg-orange-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-orange-600 dark:text-orange-400" aria-hidden="true" />
          </div>
        );
      case ErrorCategory.NETWORK:
        return (
          <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-red-600 dark:text-red-400" aria-hidden="true" />
          </div>
        );
      default:
        return (
          <div className="w-16 h-16 bg-gray-100 dark:bg-gray-800 rounded-full flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-8 h-8 text-gray-600 dark:text-gray-400" aria-hidden="true" />
          </div>
        );
    }
  };

  const getErrorTitle = () => {
    switch (error.category) {
      case ErrorCategory.WEB3:
        return 'Wallet Connection Error';
      case ErrorCategory.NETWORK:
        return 'Network Error';
      case ErrorCategory.VALIDATION:
        return 'Validation Error';
      case ErrorCategory.PERMISSION:
        return 'Permission Error';
      case ErrorCategory.AUTHENTICATION:
        return 'Authentication Error';
      default:
        return 'Something went wrong';
    }
  };

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="min-h-[60vh] flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4"
    >
      <div className="max-w-md w-full mx-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-lg p-8 text-center">
          {getErrorIcon()}

          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">
            {getErrorTitle()}
          </h1>

          <p className="text-gray-600 dark:text-gray-300 mb-6">
            {process.env.NODE_ENV === 'production'
              ? 'An unexpected error occurred. Our team has been notified.'
              : getWalletErrorMessage(error)}
          </p>

          <div className="text-sm text-gray-500 dark:text-gray-400 mb-6">
            Error in:{' '}
            <span className="font-medium text-gray-700 dark:text-gray-300">
              {routeName}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              onClick={onRetry}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              Try Again
            </button>

            <button
              onClick={onNavigateHome}
              className="px-4 py-2 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg transition-colors flex items-center justify-center gap-2 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2"
            >
              <Home className="w-4 h-4" aria-hidden="true" />
              Go Home
            </button>

            <Link href="/properties" className="sm:col-span-2">
              <button className="w-full px-4 py-2 bg-gray-100 dark:bg-gray-800 border border-transparent hover:border-gray-300 dark:hover:border-gray-600 text-gray-600 dark:text-gray-400 font-medium rounded-lg transition-colors flex items-center justify-center gap-2 text-sm">
                <Search className="w-4 h-4" aria-hidden="true" />
                Browse All Properties
              </button>
            </Link>
          </div>

          {/* Dev-only: error context details */}
          {process.env.NODE_ENV === 'development' && (
            <details className="mt-6 text-left">
              <summary className="text-sm text-gray-500 dark:text-gray-400 cursor-pointer hover:text-gray-700 dark:hover:text-gray-300 select-none">
                Error Details (development only)
              </summary>
              <pre className="mt-2 p-3 bg-gray-100 dark:bg-gray-700 rounded text-xs text-gray-700 dark:text-gray-300 overflow-auto whitespace-pre-wrap break-all">
                {JSON.stringify(
                  {
                    id: error.id,
                    category: error.category,
                    severity: error.severity,
                    message: error.message,
                    stack: error.stack,
                    context: error.context,
                  },
                  null,
                  2
                )}
              </pre>
            </details>
          )}
        </div>
      </div>
    </div>
  );
};

// ─── Presentation-only wrapper (used by Next.js error.tsx pages) ──────────────

/**
 * Used directly by Next.js App Router `error.tsx` files.
 * Receives the serialised error + reset callback from Next.js and renders
 * the friendly fallback UI.
 */
interface RouteErrorBoundaryProps {
  error: AppError;
  routeName: string;
  resetError: () => void;
}

export const RouteErrorBoundary: React.FC<RouteErrorBoundaryProps> = ({
  error,
  routeName,
  resetError,
}) => {
  const router = useRouter();

  const handleRetry = () => resetError();
  const handleNavigateHome = () => {
    router.push('/');
    resetError();
  };

  return (
    <RouteErrorFallback
      error={error}
      routeName={routeName}
      onRetry={handleRetry}
      onNavigateHome={handleNavigateHome}
    />
  );
};

// ─── Class-based per-route boundary (wraps children directly) ─────────────────

interface RouteBoundaryProps {
  children: ReactNode;
  routeName: string;
  category?: ErrorCategory;
  fallback?: ReactNode;
  onError?: (error: AppError) => void;
}

interface RouteBoundaryState {
  hasError: boolean;
  error: AppError | null;
  retryCount: number;
}

/**
 * Class-based per-route error boundary.
 *
 * Wraps an individual route's content and isolates failures so the top-level
 * shell (header, navigation, sidebar) remains functional.
 * Resets when the `routeName` prop changes (i.e. user navigates away).
 */
export class RouteBoundary extends Component<
  RouteBoundaryProps,
  RouteBoundaryState
> {
  constructor(props: RouteBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null, retryCount: 0 };
  }

  static getDerivedStateFromError(error: Error): Partial<RouteBoundaryState> {
    return {
      hasError: true,
      error: ErrorFactory.fromError(error, ErrorCategory.UI),
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    const appError = ErrorFactory.fromError(
      error,
      this.props.category ?? ErrorCategory.UI,
      {
        componentStack: errorInfo.componentStack ?? undefined,
        context: {
          route: this.props.routeName,
          errorBoundary: 'RouteBoundary',
        },
      }
    );

    this.setState({ error: appError });

    logger.error(`[RouteBoundary:${this.props.routeName}] Error caught`, {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
    });

    if (process.env.NODE_ENV === 'development') {
      console.error(`[RouteBoundary:${this.props.routeName}]`, error, errorInfo);
    }

    // Report to monitoring endpoint
    if (typeof window !== 'undefined') {
      fetch('/api/errors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          errorId: `route-${this.props.routeName}-${Date.now()}`,
          category: this.props.category ?? 'UI',
          severity: 'medium',
          message: error.message,
          userAgent: window.navigator.userAgent,
          url: window.location.href,
          timestamp: new Date().toISOString(),
          context: {
            route: this.props.routeName,
            stack: error.stack,
            componentStack: errorInfo.componentStack,
          },
        }),
      }).catch((err) =>
        logger.error('[RouteBoundary] Failed to report error:', err)
      );
    }

    this.props.onError?.(appError);
  }

  /** Reset when navigating to a different route */
  static getDerivedStateFromProps(
    props: RouteBoundaryProps,
    state: RouteBoundaryState & { _prevRoute?: string }
  ): Partial<RouteBoundaryState> | null {
    if (
      state._prevRoute !== undefined &&
      state._prevRoute !== props.routeName &&
      state.hasError
    ) {
      return { hasError: false, error: null, retryCount: 0 };
    }
    return null;
  }

  private handleRetry = (): void => {
    this.setState((prev) => ({
      hasError: false,
      error: null,
      retryCount: prev.retryCount + 1,
    }));
  };

  private handleGoHome = (): void => {
    this.setState({ hasError: false, error: null, retryCount: 0 }, () => {
      window.location.href = '/';
    });
  };

  render(): ReactNode {
    const { hasError, error } = this.state;
    const { children, fallback, routeName } = this.props;

    if (!hasError || !error) return children;
    if (fallback) return fallback;

    return (
      <RouteErrorFallback
        error={error}
        routeName={routeName}
        onRetry={this.handleRetry}
        onNavigateHome={this.handleGoHome}
      />
    );
  }
}
