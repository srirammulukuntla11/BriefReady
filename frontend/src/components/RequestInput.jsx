import React, { useEffect, useState } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  FileText,
  Info,
  Loader2,
  Sparkles,
} from "lucide-react";
import { SAMPLE_REQUESTS } from "../data/samples";

export const MIN_CHARS = 10;
export const MAX_CHARS = 10000;

export function RequestInput({
  value,
  onChange,
  onAnalyze,
  onSelectSample,
  isLoading,
  slowLoadNotice,
  hasExistingBrief,
}) {
  const [isExpanded, setIsExpanded] = useState(true);

  // Automatically collapse the big editor once a brief is generated so results sit cleanly above the fold
  useEffect(() => {
    setIsExpanded(!hasExistingBrief);
  }, [hasExistingBrief]);

  const trimmed = value.trim();
  const trimmedLen = trimmed.length;
  const isTooShort = trimmedLen > 0 && trimmedLen < MIN_CHARS;
  const isTooLong = trimmedLen > MAX_CHARS;
  const canSubmit = !isLoading && trimmedLen >= MIN_CHARS && trimmedLen <= MAX_CHARS;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (canSubmit) {
      onAnalyze();
    }
  };

  if (hasExistingBrief && !isExpanded && !isLoading) {
    return (
      <section
        aria-label="Analyzed project request summary"
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
            <FileText className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-900">
                Source Request
              </span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-medium text-slate-600">
                {trimmedLen.toLocaleString()} chars
              </span>
            </div>
            <p className="truncate text-xs text-slate-500">{trimmed}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => setIsExpanded(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-50"
          >
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Edit / Try Another Request</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="request-input-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1
            id="request-input-heading"
            className="text-lg font-semibold text-slate-900 sm:text-xl"
          >
            Paste Client Project Request
          </h1>
          <p className="mt-0.5 text-sm text-slate-600">
            Paste an email, chat message, or rough RFP—or load a sample to see BriefReady in action.
          </p>
        </div>

        {hasExistingBrief && (
          <button
            type="button"
            onClick={() => setIsExpanded(false)}
            className="inline-flex shrink-0 items-center gap-1 self-start rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
          >
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Collapse</span>
          </button>
        )}
      </div>

      {/* Clearly labeled sample requests */}
      <div className="mt-4">
        <span className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
          Try a labeled sample
        </span>
        <div className="mt-2 flex flex-wrap gap-2">
          {SAMPLE_REQUESTS.map((sample) => (
            <button
              key={sample.id}
              type="button"
              disabled={isLoading}
              onClick={() => onSelectSample(sample)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition hover:border-indigo-300 hover:bg-indigo-50/70 hover:text-indigo-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>{sample.label}</span>
              <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-slate-500 ring-1 ring-slate-200">
                {sample.tag}
              </span>
            </button>
          ))}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-4">
        <label htmlFor="client-request-textarea" className="sr-only">
          Client project request text
        </label>
        <textarea
          id="client-request-textarea"
          rows={6}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={isLoading}
          placeholder="Example: We need a web portal for our clinic where patients can book appointments and get SMS reminders. Needs to look modern and launch next month..."
          className={`w-full rounded-xl border px-4 py-3 text-sm leading-relaxed text-slate-900 placeholder-slate-400 transition focus:outline-none focus:ring-2 ${
            isTooLong || isTooShort
              ? "border-amber-400 bg-amber-50/30 focus:border-amber-500 focus:ring-amber-200"
              : "border-slate-300 bg-white focus:border-indigo-500 focus:ring-indigo-200"
          } disabled:bg-slate-50 disabled:text-slate-500`}
        />

        {/* Character count and validation message */}
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5">
            {isTooShort && (
              <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Enter at least {MIN_CHARS} characters (currently {trimmedLen}).
              </span>
            )}
            {isTooLong && (
              <span className="inline-flex items-center gap-1 font-medium text-rose-700">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Request exceeds {MAX_CHARS.toLocaleString()} character limit.
              </span>
            )}
            {!isTooShort && !isTooLong && (
              <span className="text-slate-500">
                Minimum {MIN_CHARS} characters. Confirmed items require verbatim quotes from this text.
              </span>
            )}
          </div>

          <span
            className={`font-mono font-medium ${
              isTooLong
                ? "text-rose-700"
                : isTooShort
                  ? "text-amber-700"
                  : "text-slate-500"
            }`}
          >
            {trimmedLen.toLocaleString()} / {MAX_CHARS.toLocaleString()} chars
          </span>
        </div>

        {/* Privacy Notice + Submit */}
        <div className="mt-4 flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-start gap-2 text-xs text-slate-600">
            <Info
              className="mt-0.5 h-4 w-4 shrink-0 text-slate-400"
              aria-hidden="true"
            />
            <span>
              <strong>Privacy notice:</strong> Your text is sent to the Google Gemini API for analysis and stored only in browser memory. Avoid pasting secrets, passwords, or sensitive PII.
            </span>
          </p>

          <button
            type="submit"
            disabled={!canSubmit}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Analyzing Request…</span>
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                <span>{hasExistingBrief ? "Re-analyze Request" : "Analyze Request"}</span>
              </>
            )}
          </button>
        </div>

        {isLoading && slowLoadNotice && (
          <div
            role="status"
            className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50 px-3.5 py-2.5 text-xs text-indigo-800"
          >
            Still working — if the backend server just woke from idle (cold start), the first analysis can take 15–30 seconds. Hang tight!
          </div>
        )}
      </form>
    </section>
  );
}
