import React, { useEffect, useRef } from "react";
import { FileText, SearchCheck } from "lucide-react";

export function OriginalRequestPanel({
  originalRequest,
  activeQuote,
  onClearHighlight,
  verifiedCount = 0,
}) {
  const highlightRef = useRef(null);

  useEffect(() => {
    if (activeQuote && highlightRef.current) {
      highlightRef.current.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
    }
  }, [activeQuote]);

  const renderHighlightedText = () => {
    if (!activeQuote) {
      return originalRequest;
    }

    const idx = originalRequest.indexOf(activeQuote);
    if (idx === -1) {
      return originalRequest;
    }

    const before = originalRequest.slice(0, idx);
    const match = originalRequest.slice(idx, idx + activeQuote.length);
    const after = originalRequest.slice(idx + activeQuote.length);

    return (
      <>
        {before}
        <mark
          ref={highlightRef}
          className="rounded bg-amber-200 px-1 py-0.5 font-medium text-slate-900 ring-2 ring-amber-400"
        >
          {match}
        </mark>
        {after}
      </>
    );
  };

  return (
    <section
      aria-labelledby="original-request-heading"
      className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-indigo-600" aria-hidden="true" />
          <h3
            id="original-request-heading"
            className="text-sm font-semibold text-slate-900"
          >
            Original Request (Preserved)
          </h3>
        </div>

        <div className="flex items-center gap-2">
          {verifiedCount > 0 && (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200">
              {verifiedCount} quotes linked
            </span>
          )}
          {activeQuote && (
            <button
              type="button"
              onClick={onClearHighlight}
              className="rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 hover:bg-indigo-100"
            >
              Clear highlight
            </button>
          )}
        </div>
      </div>

      <div className="mt-3.5 flex-1 overflow-y-auto rounded-xl bg-slate-50/90 p-4 text-sm leading-relaxed whitespace-pre-wrap text-slate-800 ring-1 ring-slate-200/80">
        {renderHighlightedText()}
      </div>

      <p className="mt-3 flex items-center gap-1.5 text-xs text-slate-500">
        <SearchCheck className="h-3.5 w-3.5 shrink-0 text-emerald-600" aria-hidden="true" />
        <span>
          Click any quote badge on the right to highlight its exact source position here.
        </span>
      </p>
    </section>
  );
}
