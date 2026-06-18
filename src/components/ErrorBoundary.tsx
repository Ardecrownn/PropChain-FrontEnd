"use client";

import React, { Component } from "react";
import type { ReactNode, ErrorInfo } from "react";
import { AlertTriangle, RefreshCw, Home } from "lucide-react";
import { logger } from "@/utils/logger";

// ─── Types ────────────────────────────────────────────────────────────────────

interface ErrorBoundaryProps {
  children: ReactNode;
  /** Optional custom fallback rendered instead of the default error UI */
  fallback?: ReactNode;
  /** Called whenever an uncaught error is captured */
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  /** Maximum number of inline retries before asking the user to reload */
  maxRetries?: number;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  retryCount: number;
}

// ─── Root Error Boundary ──────────────────────────────────────────────────────

/**
 * Root-level React error boundary.
 *
 * - Catches any uncaught render/lifecycle error below it in the tree.
 * - Renders a friendly fallback UI with Retry and Go Home actions.
 * - In development the full stack trace is shown; in production only a
 *   user-friendly message is displayed.
 * - Logs every caught error via the structured logger and optionally reports
 *   it to /api/errors for server-side monitoring.
 * - Resets automatically when the user navigates away (via key prop change —
 *   see ClientProviders where key={pathname} is applied).
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  private readonly defaultMaxRetries: number;

  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.defaultMaxRetries = props.maxRetries ?? 3;
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      retryCount: 0,
    };
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({ errorInfo });

    // Log with component stack for easier debugging
    logger.error("[ErrorBoundary] Uncaught error", {
      message: error.message,
      stack: error.stack,
      componentStack: errorInfo.componentStack,
    });

    // Always surface to DevTools in development
    if (process.env.NODE_ENV === "development") {
      console.error("[ErrorBoundary] Caught error:", error);
      console.error("[ErrorBoundary] Component stack:", errorInfo.componentStack);
    }

    // Report to server-side monitoring endpoint
    this.reportError(error, errorInfo);

    this.props.onError?.(error, errorInfo);
  }

  // ── Error Reporting ────────────────────────────────────────────────────────

  private reportError(error: Error, errorInfo: ErrorInfo): void {
    if (typeof window === "undefined") return;

    fetch("/api/errors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        errorId: `root-boundary-${Date.now()}`,
        category: "UI",
        severity: "high",
        message: error.message,
        userAgent: window.navigator.userAgent,
        url: window.location.href,
        timestamp: new Date().toISOString(),
        context: {
          boundary: "RootErrorBoundary",
          stack: error.stack,
          componentStack: errorInfo.componentStack,
        },
      }),
    }).catch((reportErr) => {
      logger.error("[ErrorBoundary] Failed to report error:", reportErr);
    });
  }

  // ── Actions ────────────────────────────────────────────────────────────────

  private handleRetry = (): void => {
    this.setState((prev) => ({
      hasError: false,
      error: null,
      errorInfo: null,
      retryCount: prev.retryCount + 1,
    }));
  };

  private handleGoHome = (): void => {
    this.setState(
      { hasError: false, error: null, errorInfo: null, retryCount: 0 },
      () => {
        window.location.href = "/";
      }
    );
  };

  private handleReload = (): void => {
    window.location.reload();
  };

  // ── Render ─────────────────────────────────────────────────────────────────

  render(): ReactNode {
    const { hasError, error, errorInfo, retryCount } = this.state;
    const { children, fallback } = this.props;
    const maxRetries = this.defaultMaxRetries;
    const isDev = process.env.NODE_ENV === "development";

    if (!hasError) return children;

    // Prefer a custom fallback if provided
    if (fallback) return fallback;

    const retriesExhausted = retryCount >= maxRetries;

    return (
      <div
        role="alert"
        aria-live="assertive"
        className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-4"
      >
        <div className="max-w-lg w-full bg-white dark:bg-gray-800 rounded-2xl shadow-xl p-8 text-center">
          {/* Icon */}
          <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-6">
            <AlertTriangle
              className="w-8 h-8 text-red-600 dark:text-red-400"
              aria-hidden="true"
            />
          </div>

          {/* Heading */}
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
            Something went wrong
          </h1>

          {/* User-facing message */}
          <p className="text-gray-600 dark:text-gray-300 mb-2">
            {isDev
              ? (error?.message ?? "An unexpected error occurred.")
              : "An unexpected error occurred. Our team has been notified."}
          </p>

          {/* Retry counter hint */}
          {!retriesExhausted && (
            <p className="text-sm text-gray-400 dark:text-gray-500 mb-6">
              {maxRetries - retryCount} retry attempt
              {maxRetries - retryCount !== 1 ? "s" : ""} remaining
            </p>
          )}

          {retriesExhausted && (
            <p className="text-sm text-amber-600 dark:text-amber-400 mb-6">
              The error persists. Please reload the page or go back home.
            </p>
          )}

          {/* Actions */}
          <div className="flex flex-col sm:flex-row gap-3 justify-center mb-6">
            {!retriesExhausted && (
              <button
                onClick={this.handleRetry}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2"
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Try Again
              </button>
            )}

            <button
              onClick={retriesExhausted ? this.handleReload : this.handleGoHome}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2"
            >
              {retriesExhausted ? (
                <>
                  <RefreshCw className="w-4 h-4" aria-hidden="true" />
                  Reload Page
                </>
              ) : (
                <>
                  <Home className="w-4 h-4" aria-hidden="true" />
                  Go Home
                </>
              )}
            </button>
          </div>

          {/* Dev-only: full stack trace */}
          {isDev && error && (
            <details className="text-left mt-2">
              <summary className="text-xs text-gray-400 dark:text-gray-500 cursor-pointer hover:text-gray-600 dark:hover:text-gray-300 select-none">
                Stack trace (development only)
              </summary>
              <div className="mt-3 space-y-3">
                <pre className="p-3 bg-red-50 dark:bg-red-900/20 rounded-lg text-xs text-red-700 dark:text-red-300 overflow-x-auto whitespace-pre-wrap break-all">
                  {error.stack}
                </pre>
                {errorInfo?.componentStack && (
                  <pre className="p-3 bg-gray-100 dark:bg-gray-700 rounded-lg text-xs text-gray-700 dark:text-gray-300 overflow-x-auto whitespace-pre-wrap break-all">
                    {errorInfo.componentStack}
                  </pre>
                )}
              </div>
            </details>
          )}
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
