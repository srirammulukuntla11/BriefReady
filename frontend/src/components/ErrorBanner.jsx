import React from "react";
import { AlertOctagon, RefreshCw } from "lucide-react";

export function ErrorBanner({ error, onRetry }) {
  if (!error) return null;

  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 bg-rose-50 p-4 shadow-xs sm:p-5"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <AlertOctagon
            className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
            aria-hidden="true"
          />
          <div>
            <h2 className="text-sm font-semibold text-rose-900">
              Could not complete brief analysis
            </h2>
            <p className="mt-1 text-sm text-rose-800">{error.message}</p>
            {error.code && (
              <p className="mt-1 font-mono text-xs text-rose-600">
                Error code: {error.code}
              </p>
            )}
          </div>
        </div>

        {onRetry && (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3.5 py-2 text-xs font-semibold text-rose-800 shadow-xs transition hover:bg-rose-100 focus:outline-none focus:ring-2 focus:ring-rose-500"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Retry Analysis</span>
          </button>
        )}
      </div>
    </div>
  );
}
