import React, { useEffect, useRef, useState } from "react";
import { analyzeProjectRequest } from "./api/analyze";
import { BriefWorkspace } from "./components/BriefWorkspace";
import { ConfirmModal } from "./components/ConfirmModal";
import { ErrorBanner } from "./components/ErrorBanner";
import { Header } from "./components/Header";
import { OriginalRequestPanel } from "./components/OriginalRequestPanel";
import { RequestInput } from "./components/RequestInput";

export function App() {
  const [requestText, setRequestText] = useState("");
  const [brief, setBrief] = useState(null);
  const [hasUnsavedEdits, setHasUnsavedEdits] = useState(false);
  const [activeQuote, setActiveQuote] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [slowLoadNotice, setSlowLoadNotice] = useState(false);
  const [error, setError] = useState(null);
  const [pendingConfirm, setPendingConfirm] = useState(null);

  const resultsRef = useRef(null);

  useEffect(() => {
    if (!isLoading) {
      setSlowLoadNotice(false);
      return;
    }
    const timer = setTimeout(() => setSlowLoadNotice(true), 4500);
    return () => clearTimeout(timer);
  }, [isLoading]);

  const executeAnalysis = async (textToAnalyze) => {
    const trimmed = textToAnalyze.trim();
    if (trimmed.length < 10) return;

    setIsLoading(true);
    setError(null);
    setActiveQuote(null);

    try {
      const result = await analyzeProjectRequest(trimmed);
      setBrief(result);
      setHasUnsavedEdits(false);
      setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 100);
    } catch (err) {
      setError({
        message:
          err?.message || "Failed to analyze request. Please try again.",
        code: err?.code || "ANALYSIS_FAILED",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const guardUnsavedChanges = ({ title, message, confirmLabel, onProceed }) => {
    if (brief && hasUnsavedEdits) {
      setPendingConfirm({
        title,
        message,
        confirmLabel,
        onConfirm: () => {
          setPendingConfirm(null);
          onProceed();
        },
      });
      return;
    }
    onProceed();
  };

  const handleAnalyzeClick = () => {
    guardUnsavedChanges({
      title: "Replace edited brief?",
      message:
        "You have made manual edits to the current project brief. Re-analyzing will replace your edited brief with a fresh AI analysis.",
      confirmLabel: "Re-analyze",
      onProceed: () => executeAnalysis(requestText),
    });
  };

  const handleSelectSample = (sample) => {
    guardUnsavedChanges({
      title: "Discard edited brief and load sample?",
      message:
        "Loading a sample request will replace the current text and clear your unsaved edits.",
      confirmLabel: "Load Sample",
      onProceed: () => {
        setRequestText(sample.text);
        setBrief(null);
        setHasUnsavedEdits(false);
        setActiveQuote(null);
        setError(null);
      },
    });
  };

  const handleReset = () => {
    guardUnsavedChanges({
      title: "Reset workspace and discard edits?",
      message:
        "Your current brief contains manual edits that have not been saved on a server. Copy your brief first if you want to keep it.",
      confirmLabel: "Reset Workspace",
      onProceed: () => {
        setRequestText("");
        setBrief(null);
        setHasUnsavedEdits(false);
        setActiveQuote(null);
        setError(null);
      },
    });
  };

  const handleUpdateBrief = (updater) => {
    setBrief((prev) => (prev ? updater(prev) : prev));
    setHasUnsavedEdits(true);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Header
        hasBrief={Boolean(brief)}
        hasInput={requestText.trim().length > 0}
        onReset={handleReset}
      />

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <RequestInput
          value={requestText}
          onChange={setRequestText}
          onAnalyze={handleAnalyzeClick}
          onSelectSample={handleSelectSample}
          isLoading={isLoading}
          slowLoadNotice={slowLoadNotice}
          hasExistingBrief={Boolean(brief)}
        />

        <ErrorBanner
          error={error}
          onRetry={() => executeAnalysis(requestText)}
        />

        {brief && (
          <div
            ref={resultsRef}
            className="grid gap-6 lg:grid-cols-12 lg:items-start"
          >
            <div className="lg:col-span-5">
              <OriginalRequestPanel
                originalRequest={brief.original_request}
                activeQuote={activeQuote}
                onClearHighlight={() => setActiveQuote(null)}
              />
            </div>

            <div className="lg:col-span-7">
              <BriefWorkspace
                brief={brief}
                onUpdateBrief={handleUpdateBrief}
                activeQuote={activeQuote}
                onSelectQuote={(q) =>
                  setActiveQuote((prev) => (prev === q ? null : q))
                }
                hasUnsavedEdits={hasUnsavedEdits}
              />
            </div>
          </div>
        )}
      </main>

      <footer className="mt-12 border-t border-slate-200 bg-white py-5 text-center text-xs text-slate-500">
        BriefReady • CodeWarriors India 2026 Round 2 • Drafts stay in browser memory only
      </footer>

      <ConfirmModal
        isOpen={Boolean(pendingConfirm)}
        title={pendingConfirm?.title || ""}
        message={pendingConfirm?.message || ""}
        confirmLabel={pendingConfirm?.confirmLabel || "Continue"}
        onConfirm={() => pendingConfirm?.onConfirm()}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}

export default App;
