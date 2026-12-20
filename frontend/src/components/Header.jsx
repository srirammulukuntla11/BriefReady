import React from "react";
import { FileCheck2, RotateCcw, ShieldCheck } from "lucide-react";

export function Header({ hasBrief, hasInput, onReset }) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-indigo-600 text-white shadow-sm">
            <FileCheck2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold tracking-tight text-slate-900">
                BriefReady
              </span>
              <span className="hidden rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-medium text-indigo-700 sm:inline-block">
                Evidence-Verified Scope Analyzer
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Separate confirmed facts from ambiguity before committing to scope
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className="hidden items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 md:flex"
            title="Drafts stay in browser memory only. No server database or login required."
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>In-memory only • No login</span>
          </div>

          {(hasBrief || hasInput) && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
