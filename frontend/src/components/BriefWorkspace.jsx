import React, { useState } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Edit3,
  HelpCircle,
  LayoutGrid,
  Lightbulb,
  ListChecks,
  Plus,
  Quote,
  ShieldAlert,
  Trash2,
  X,
} from "lucide-react";
import {
  copyTextToClipboard,
  formatBriefAsMarkdown,
} from "../utils/briefFormatter";
import { OriginalRequestPanel } from "./OriginalRequestPanel";

function OriginBadge({ origin, isProposed }) {
  if (origin === "user_edited") {
    return (
      <span
        className="inline-flex items-center rounded-full bg-indigo-50 px-2 py-0.5 text-[11px] font-medium text-indigo-700 ring-1 ring-indigo-200"
        title="Edited or added manually by you — not verified verbatim against the original request"
      >
        User-Edited (not source-verified)
      </span>
    );
  }
  if (origin === "source_verified") {
    return (
      <span
        className="inline-flex items-center rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700 ring-1 ring-emerald-200"
        title="Supported by an exact verbatim quote verified against the original request"
      >
        Source-Verified
      </span>
    );
  }
  if (isProposed) {
    return (
      <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
        Proposed
      </span>
    );
  }
  return null;
}

function PriorityBadge({ priority }) {
  const styles = {
    High: "bg-rose-50 text-rose-700 ring-rose-200",
    Medium: "bg-amber-50 text-amber-700 ring-amber-200",
    Low: "bg-slate-100 text-slate-700 ring-slate-200",
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ring-1 ${
        styles[priority] || styles.Medium
      }`}
    >
      {priority} Priority
    </span>
  );
}

const VIEW_TABS = [
  { id: "all", label: "All Sections" },
  { id: "evidence", label: "Confirmed & Unclear" },
  { id: "gaps", label: "Gaps & Questions" },
  { id: "deliverables", label: "Deliverables" },
];

export function BriefWorkspace({
  brief,
  onUpdateBrief,
  activeQuote,
  onSelectQuote,
  onClearHighlight,
  hasUnsavedEdits,
}) {
  const [activeTab, setActiveTab] = useState("all");
  const [copied, setCopied] = useState(false);
  const [fallbackCopyText, setFallbackCopyText] = useState(null);

  // Header editing
  const [editingHeader, setEditingHeader] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftObjective, setDraftObjective] = useState("");

  // Active item editor: { section: string, index: number | "new", data: object }
  const [editingItem, setEditingItem] = useState(null);

  const handleCopyBrief = async () => {
    const markdown = formatBriefAsMarkdown(brief);
    const ok = await copyTextToClipboard(markdown);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } else {
      setFallbackCopyText(markdown);
    }
  };

  const startHeaderEdit = () => {
    setDraftTitle(brief.title);
    setDraftObjective(brief.objective);
    setEditingHeader(true);
  };

  const saveHeaderEdit = (e) => {
    e.preventDefault();
    if (!draftTitle.trim() || !draftObjective.trim()) return;
    onUpdateBrief((prev) => ({
      ...prev,
      title: draftTitle.trim(),
      objective: draftObjective.trim(),
      headerEdited: true,
    }));
    setEditingHeader(false);
  };

  const deleteItem = (section, idx) => {
    onUpdateBrief((prev) => ({
      ...prev,
      [section]: prev[section].filter((_, i) => i !== idx),
    }));
  };

  const toggleDeliverable = (idx) => {
    onUpdateBrief((prev) => ({
      ...prev,
      deliverables: prev.deliverables.map((item, i) =>
        i === idx ? { ...item, checked: !item.checked } : item
      ),
    }));
  };

  const openEditor = (section, index, initialData) => {
    setEditingItem({ section, index, data: { ...initialData } });
  };

  const saveEditor = (e) => {
    e.preventDefault();
    if (!editingItem) return;
    const { section, index, data } = editingItem;

    let cleanItem = null;
    if (section === "confirmed_requirements") {
      if (!data.text?.trim()) return;
      cleanItem = {
        text: data.text.trim(),
        evidence_quote: data.evidence_quote?.trim() || "",
        origin: "user_edited",
      };
    } else if (section === "unclear_items") {
      if (!data.text?.trim() || !data.reason?.trim()) return;
      cleanItem = {
        text: data.text.trim(),
        evidence_quote: data.evidence_quote?.trim() || "",
        reason: data.reason.trim(),
        origin: "user_edited",
      };
    } else if (section === "missing_decisions") {
      if (!data.topic?.trim() || !data.reason?.trim()) return;
      cleanItem = {
        topic: data.topic.trim(),
        reason: data.reason.trim(),
        is_proposed: true,
        origin: "user_edited",
      };
    } else if (section === "assumptions") {
      if (!data.text?.trim()) return;
      cleanItem = {
        text: data.text.trim(),
        is_proposed: true,
        origin: "user_edited",
      };
    } else if (section === "deliverables") {
      if (!data.text?.trim()) return;
      cleanItem = {
        text: data.text.trim(),
        checked: Boolean(data.checked),
        is_proposed: true,
        origin: "user_edited",
      };
    } else if (section === "client_questions") {
      if (!data.question?.trim() || !data.related_topic?.trim()) return;
      cleanItem = {
        question: data.question.trim(),
        priority: data.priority || "Medium",
        related_topic: data.related_topic.trim(),
        is_proposed: true,
        origin: "user_edited",
      };
    }

    if (!cleanItem) return;

    onUpdateBrief((prev) => {
      const list = prev[section] || [];
      const updated =
        index === "new"
          ? [...list, cleanItem]
          : list.map((item, i) => (i === index ? cleanItem : item));
      return { ...prev, [section]: updated };
    });
    setEditingItem(null);
  };

  const checkedCount =
    brief.deliverables?.filter((d) => d.checked).length || 0;
  const totalDeliverables = brief.deliverables?.length || 0;

  // Reusable section cards so both "All Sections" and focused tabs share identical logic
  const confirmedSection = (
    <section
      aria-labelledby="confirmed-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckCircle2
            className="h-5 w-5 text-emerald-600"
            aria-hidden="true"
          />
          <div>
            <h3
              id="confirmed-heading"
              className="text-base font-semibold text-slate-900"
            >
              Confirmed Requirements
            </h3>
            <p className="text-xs text-slate-500">
              Explicitly stated in the client request (not client-approved).
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            openEditor("confirmed_requirements", "new", {
              text: "",
              evidence_quote: "",
            })
          }
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>

      <ul className="mt-3.5 space-y-2.5">
        {brief.confirmed_requirements?.length === 0 && (
          <li className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">
            No explicitly confirmed requirements found in the request.
          </li>
        )}
        {brief.confirmed_requirements?.map((item, idx) => (
          <li
            key={idx}
            className="rounded-xl border border-slate-200 bg-slate-50/50 p-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-slate-900">
                    {item.text}
                  </p>
                  <OriginBadge origin={item.origin} />
                </div>
                {item.evidence_quote && (
                  <button
                    type="button"
                    onClick={() => onSelectQuote(item.evidence_quote)}
                    className={`inline-flex items-start gap-1.5 rounded-lg px-2.5 py-1 text-left text-xs transition ${
                      activeQuote === item.evidence_quote
                        ? "bg-amber-100 text-amber-950 ring-1 ring-amber-400"
                        : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-amber-50 hover:text-slate-900"
                    }`}
                  >
                    <Quote
                      className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600"
                      aria-hidden="true"
                    />
                    <span>“{item.evidence_quote}”</span>
                  </button>
                )}
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() =>
                    openEditor("confirmed_requirements", idx, item)
                  }
                  aria-label={`Edit requirement ${idx + 1}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteItem("confirmed_requirements", idx)}
                  aria-label={`Delete requirement ${idx + 1}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {editingItem?.section === "confirmed_requirements" && (
        <form
          onSubmit={saveEditor}
          className="mt-3 space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5"
        >
          <input
            type="text"
            required
            placeholder="Requirement statement"
            value={editingItem.data.text || ""}
            onChange={(e) =>
              setEditingItem({
                ...editingItem,
                data: { ...editingItem.data, text: e.target.value },
              })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
          <input
            type="text"
            placeholder="Supporting quote or note (optional for manual edit)"
            value={editingItem.data.evidence_quote || ""}
            onChange={(e) =>
              setEditingItem({
                ...editingItem,
                data: {
                  ...editingItem.data,
                  evidence_quote: e.target.value,
                },
              })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );

  const unclearSection = (
    <section
      aria-labelledby="unclear-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <AlertTriangle
            className="h-5 w-5 text-amber-600"
            aria-hidden="true"
          />
          <div>
            <h3
              id="unclear-heading"
              className="text-base font-semibold text-slate-900"
            >
              Unclear or Contradictory Wording
            </h3>
            <p className="text-xs text-slate-500">
              Vague phrases, subjective targets, or conflicting expectations flagged from the source.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            openEditor("unclear_items", "new", {
              text: "",
              evidence_quote: "",
              reason: "",
            })
          }
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>

      <ul className="mt-3.5 space-y-2.5">
        {brief.unclear_items?.length === 0 && (
          <li className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">
            No ambiguous or contradictory wording flagged.
          </li>
        )}
        {brief.unclear_items?.map((item, idx) => (
          <li
            key={idx}
            className="rounded-xl border border-amber-200/80 bg-amber-50/30 p-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium text-slate-900">
                    {item.text}
                  </p>
                  <OriginBadge origin={item.origin} />
                </div>
                {item.evidence_quote && (
                  <button
                    type="button"
                    onClick={() => onSelectQuote(item.evidence_quote)}
                    className={`inline-flex items-start gap-1.5 rounded-lg px-2.5 py-1 text-left text-xs transition ${
                      activeQuote === item.evidence_quote
                        ? "bg-amber-200 text-amber-950 ring-1 ring-amber-500"
                        : "bg-white text-slate-600 ring-1 ring-amber-200 hover:bg-amber-50 hover:text-slate-900"
                    }`}
                  >
                    <Quote
                      className="mt-0.5 h-3 w-3 shrink-0 text-amber-600"
                      aria-hidden="true"
                    />
                    <span>“{item.evidence_quote}”</span>
                  </button>
                )}
                <p className="text-xs text-slate-600">{item.reason}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => openEditor("unclear_items", idx, item)}
                  aria-label={`Edit unclear item ${idx + 1}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteItem("unclear_items", idx)}
                  aria-label={`Delete unclear item ${idx + 1}`}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {editingItem?.section === "unclear_items" && (
        <form
          onSubmit={saveEditor}
          className="mt-3 space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5"
        >
          <input
            type="text"
            required
            placeholder="Summary of ambiguity or contradiction"
            value={editingItem.data.text || ""}
            onChange={(e) =>
              setEditingItem({
                ...editingItem,
                data: { ...editingItem.data, text: e.target.value },
              })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
          <input
            type="text"
            placeholder="Source quote (optional)"
            value={editingItem.data.evidence_quote || ""}
            onChange={(e) =>
              setEditingItem({
                ...editingItem,
                data: {
                  ...editingItem.data,
                  evidence_quote: e.target.value,
                },
              })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          />
          <input
            type="text"
            required
            placeholder="Why this is unclear or risky"
            value={editingItem.data.reason || ""}
            onChange={(e) =>
              setEditingItem({
                ...editingItem,
                data: { ...editingItem.data, reason: e.target.value },
              })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );

  const missingDecisionsSection = (
    <section
      aria-labelledby="missing-decisions-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <HelpCircle
            className="h-5 w-5 text-indigo-600"
            aria-hidden="true"
          />
          <div>
            <h3
              id="missing-decisions-heading"
              className="text-base font-semibold text-slate-900"
            >
              Missing Decisions
            </h3>
            <p className="text-xs text-slate-500">
              Critical gaps inferred from missing context.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            openEditor("missing_decisions", "new", {
              topic: "",
              reason: "",
            })
          }
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>

      <ul className="mt-3.5 space-y-2.5">
        {brief.missing_decisions?.length === 0 && (
          <li className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            No missing decisions listed.
          </li>
        )}
        {brief.missing_decisions?.map((item, idx) => (
          <li
            key={idx}
            className="rounded-xl border border-slate-200 bg-slate-50/50 p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-sm font-semibold text-slate-900">
                    {item.topic}
                  </span>
                  <OriginBadge
                    origin={item.origin}
                    isProposed={item.is_proposed}
                  />
                </div>
                <p className="mt-1 text-xs text-slate-600">{item.reason}</p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => openEditor("missing_decisions", idx, item)}
                  aria-label={`Edit missing decision ${idx + 1}`}
                  className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteItem("missing_decisions", idx)}
                  aria-label={`Delete missing decision ${idx + 1}`}
                  className="rounded p-1 text-slate-400 hover:bg-white hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {editingItem?.section === "missing_decisions" && (
        <form
          onSubmit={saveEditor}
          className="mt-3 space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3"
        >
          <input
            type="text"
            required
            placeholder="Missing topic (e.g., User Authentication)"
            value={editingItem.data.topic || ""}
            onChange={(e) =>
              setEditingItem({
                ...editingItem,
                data: { ...editingItem.data, topic: e.target.value },
              })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
          />
          <input
            type="text"
            required
            placeholder="Why this decision is needed"
            value={editingItem.data.reason || ""}
            onChange={(e) =>
              setEditingItem({
                ...editingItem,
                data: { ...editingItem.data, reason: e.target.value },
              })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );

  const assumptionsSection = (
    <section
      aria-labelledby="assumptions-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Lightbulb className="h-5 w-5 text-sky-600" aria-hidden="true" />
          <div>
            <h3
              id="assumptions-heading"
              className="text-base font-semibold text-slate-900"
            >
              Working Assumptions
            </h3>
            <p className="text-xs text-slate-500">
              Unconfirmed assumptions requiring client sign-off.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => openEditor("assumptions", "new", { text: "" })}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>

      <ul className="mt-3.5 space-y-2">
        {brief.assumptions?.length === 0 && (
          <li className="rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
            No working assumptions listed.
          </li>
        )}
        {brief.assumptions?.map((item, idx) => (
          <li
            key={idx}
            className="rounded-xl border border-slate-200 bg-slate-50/50 p-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="space-y-1">
                <p className="text-sm text-slate-800">{item.text}</p>
                <OriginBadge
                  origin={item.origin}
                  isProposed={item.is_proposed}
                />
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => openEditor("assumptions", idx, item)}
                  aria-label={`Edit assumption ${idx + 1}`}
                  className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteItem("assumptions", idx)}
                  aria-label={`Delete assumption ${idx + 1}`}
                  className="rounded p-1 text-slate-400 hover:bg-white hover:text-rose-600"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      {editingItem?.section === "assumptions" && (
        <form
          onSubmit={saveEditor}
          className="mt-3 space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3"
        >
          <input
            type="text"
            required
            placeholder="Working assumption"
            value={editingItem.data.text || ""}
            onChange={(e) =>
              setEditingItem({
                ...editingItem,
                data: { ...editingItem.data, text: e.target.value },
              })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );

  const deliverablesSection = (
    <section
      aria-labelledby="deliverables-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <ListChecks
            className="h-5 w-5 text-indigo-600"
            aria-hidden="true"
          />
          <div>
            <h3
              id="deliverables-heading"
              className="text-base font-semibold text-slate-900"
            >
              Proposed Deliverables Checklist
              <span className="ml-2 text-xs font-medium text-slate-500">
                ({checkedCount} of {totalDeliverables} checked)
              </span>
            </h3>
            <p className="text-xs text-slate-500">
              Proposed deliverables inferred from the request — toggle items to include in scope.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() =>
            openEditor("deliverables", "new", { text: "", checked: false })
          }
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>

      <ul className="mt-3.5 space-y-2">
        {brief.deliverables?.length === 0 && (
          <li className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">
            No deliverables listed.
          </li>
        )}
        {brief.deliverables?.map((item, idx) => (
          <li
            key={idx}
            className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/50 px-3.5 py-2.5"
          >
            <label className="flex flex-1 cursor-pointer items-center gap-3">
              <input
                type="checkbox"
                checked={Boolean(item.checked)}
                onChange={() => toggleDeliverable(idx)}
                className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span
                className={`text-sm ${
                  item.checked
                    ? "font-medium text-slate-900"
                    : "text-slate-700"
                }`}
              >
                {item.text}
              </span>
              <OriginBadge
                origin={item.origin}
                isProposed={item.is_proposed}
              />
            </label>

            <div className="flex shrink-0 gap-1">
              <button
                type="button"
                onClick={() => openEditor("deliverables", idx, item)}
                aria-label={`Edit deliverable ${idx + 1}`}
                className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => deleteItem("deliverables", idx)}
                aria-label={`Delete deliverable ${idx + 1}`}
                className="rounded p-1 text-slate-400 hover:bg-white hover:text-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          </li>
        ))}
      </ul>

      {editingItem?.section === "deliverables" && (
        <form
          onSubmit={saveEditor}
          className="mt-3 space-y-2 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3"
        >
          <input
            type="text"
            required
            placeholder="Deliverable description"
            value={editingItem.data.text || ""}
            onChange={(e) =>
              setEditingItem({
                ...editingItem,
                data: { ...editingItem.data, text: e.target.value },
              })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-3 py-1 text-xs font-semibold text-white"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );

  const clientQuestionsSection = (
    <section
      aria-labelledby="questions-heading"
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h3
            id="questions-heading"
            className="text-base font-semibold text-slate-900"
          >
            Prioritized Client Clarification Questions
          </h3>
          <p className="text-xs text-slate-500">
            Targeted questions to resolve ambiguity before estimating or signing scope.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            openEditor("client_questions", "new", {
              question: "",
              priority: "High",
              related_topic: "",
            })
          }
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Add</span>
        </button>
      </div>

      <ol className="mt-3.5 space-y-2.5">
        {brief.client_questions?.length === 0 && (
          <li className="rounded-xl bg-slate-50 p-3 text-sm text-slate-500">
            No clarification questions listed.
          </li>
        )}
        {brief.client_questions?.map((item, idx) => (
          <li
            key={idx}
            className="rounded-xl border border-slate-200 bg-slate-50/50 p-3"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <PriorityBadge priority={item.priority} />
                  <span className="rounded bg-slate-200/70 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                    {item.related_topic}
                  </span>
                  <OriginBadge
                    origin={item.origin}
                    isProposed={item.is_proposed}
                  />
                </div>
                <p className="text-sm font-medium text-slate-900">
                  {idx + 1}. {item.question}
                </p>
              </div>
              <div className="flex shrink-0 gap-1">
                <button
                  type="button"
                  onClick={() => openEditor("client_questions", idx, item)}
                  aria-label={`Edit question ${idx + 1}`}
                  className="rounded p-1 text-slate-400 hover:bg-white hover:text-slate-700"
                >
                  <Edit3 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => deleteItem("client_questions", idx)}
                  aria-label={`Delete question ${idx + 1}`}
                  className="rounded p-1 text-slate-400 hover:bg-white hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ol>

      {editingItem?.section === "client_questions" && (
        <form
          onSubmit={saveEditor}
          className="mt-3 space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3.5"
        >
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              value={editingItem.data.priority || "Medium"}
              onChange={(e) =>
                setEditingItem({
                  ...editingItem,
                  data: { ...editingItem.data, priority: e.target.value },
                })
              }
              aria-label="Question priority"
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium"
            >
              <option value="High">High Priority</option>
              <option value="Medium">Medium Priority</option>
              <option value="Low">Low Priority</option>
            </select>
            <input
              type="text"
              required
              placeholder="Related topic (e.g., Timeline)"
              value={editingItem.data.related_topic || ""}
              onChange={(e) =>
                setEditingItem({
                  ...editingItem,
                  data: {
                    ...editingItem.data,
                    related_topic: e.target.value,
                  },
                })
              }
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            />
          </div>
          <input
            type="text"
            required
            placeholder="Clarification question for client"
            value={editingItem.data.question || ""}
            onChange={(e) =>
              setEditingItem({
                ...editingItem,
                data: { ...editingItem.data, question: e.target.value },
              })
            }
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
          />
          <div className="flex gap-2">
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingItem(null)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );

  return (
    <div className="space-y-5">
      {/* Full-Width Top Brief Header, Metrics Strip & Section Filter Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            {editingHeader ? (
              <form onSubmit={saveHeaderEdit} className="space-y-3">
                <div>
                  <label
                    htmlFor="brief-title-input"
                    className="block text-xs font-semibold text-slate-600"
                  >
                    Brief Title
                  </label>
                  <input
                    id="brief-title-input"
                    type="text"
                    required
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-base font-semibold text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                  />
                </div>
                <div>
                  <label
                    htmlFor="brief-objective-input"
                    className="block text-xs font-semibold text-slate-600"
                  >
                    Project Objective
                  </label>
                  <textarea
                    id="brief-objective-input"
                    rows={3}
                    required
                    value={draftObjective}
                    onChange={(e) => setDraftObjective(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-800 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    Save Header
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingHeader(false)}
                    className="rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-xl font-bold text-slate-900 sm:text-2xl">
                    {brief.title}
                  </h2>
                  {brief.headerEdited && <OriginBadge origin="user_edited" />}
                  {hasUnsavedEdits && (
                    <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-700 ring-1 ring-amber-200">
                      Edited in browser
                    </span>
                  )}
                </div>
                <p className="mt-2 max-w-4xl text-sm leading-relaxed text-slate-700">
                  {brief.objective}
                </p>
              </>
            )}
          </div>

          {!editingHeader && (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={startHeaderEdit}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
              >
                <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit Title & Objective</span>
              </button>
              <button
                type="button"
                onClick={handleCopyBrief}
                className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold shadow-xs transition focus:outline-none focus:ring-2 focus:ring-indigo-500 ${
                  copied
                    ? "bg-emerald-600 text-white"
                    : "bg-indigo-600 text-white hover:bg-indigo-700"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copied Brief!</span>
                  </>
                ) : (
                  <>
                    <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy Complete Brief</span>
                  </>
                )}
              </button>
            </div>
          )}
        </div>

        {/* Summary Metrics Strip (Interactive quick-jump) */}
        <div className="mt-5 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-4 sm:grid-cols-5">
          <button
            type="button"
            onClick={() => setActiveTab("evidence")}
            className="rounded-xl bg-emerald-50/70 px-3.5 py-2.5 text-left ring-1 ring-emerald-200/70 transition hover:bg-emerald-100/70"
          >
            <div className="text-[11px] font-semibold text-emerald-800 uppercase">
              Confirmed
            </div>
            <div className="mt-0.5 text-lg font-bold text-emerald-950">
              {brief.confirmed_requirements?.length || 0}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("evidence")}
            className="rounded-xl bg-amber-50/70 px-3.5 py-2.5 text-left ring-1 ring-amber-200/70 transition hover:bg-amber-100/70"
          >
            <div className="text-[11px] font-semibold text-amber-800 uppercase">
              Unclear Wording
            </div>
            <div className="mt-0.5 text-lg font-bold text-amber-950">
              {brief.unclear_items?.length || 0}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("gaps")}
            className="rounded-xl bg-slate-100/80 px-3.5 py-2.5 text-left ring-1 ring-slate-200 transition hover:bg-slate-200/70"
          >
            <div className="text-[11px] font-semibold text-slate-700 uppercase">
              Missing Decisions
            </div>
            <div className="mt-0.5 text-lg font-bold text-slate-900">
              {brief.missing_decisions?.length || 0}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("gaps")}
            className="rounded-xl bg-indigo-50/70 px-3.5 py-2.5 text-left ring-1 ring-indigo-200/70 transition hover:bg-indigo-100/70"
          >
            <div className="text-[11px] font-semibold text-indigo-800 uppercase">
              Client Questions
            </div>
            <div className="mt-0.5 text-lg font-bold text-indigo-950">
              {brief.client_questions?.length || 0}
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("deliverables")}
            className="col-span-2 rounded-xl bg-sky-50/70 px-3.5 py-2.5 text-left ring-1 ring-sky-200/70 transition hover:bg-sky-100/70 sm:col-span-1"
          >
            <div className="text-[11px] font-semibold text-sky-800 uppercase">
              Deliverables
            </div>
            <div className="mt-0.5 text-lg font-bold text-sky-950">
              {checkedCount}/{totalDeliverables}
            </div>
          </button>
        </div>

        {/* Section Filter Tabs */}
        <div
          role="tablist"
          aria-label="Brief section views"
          className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3.5"
        >
          <span className="mr-1 inline-flex items-center gap-1 text-xs font-medium text-slate-500">
            <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View:</span>
          </span>
          {VIEW_TABS.map((tab) => {
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  isSelected
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-slate-100 text-slate-700 hover:bg-slate-200/80"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Unverified Findings Warning (if any quotes failed server validation) */}
      {brief.unverified_findings?.length > 0 && (
        <section
          aria-labelledby="unverified-heading"
          className="rounded-2xl border border-rose-200 bg-rose-50/70 p-5"
        >
          <div className="flex items-start gap-2.5">
            <ShieldAlert
              className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <div className="flex-1">
              <h3
                id="unverified-heading"
                className="text-sm font-semibold text-rose-900"
              >
                Unverified Findings Excluded from Confirmed Scope (
                {brief.unverified_findings.length})
              </h3>
              <p className="mt-1 text-xs text-rose-800">
                These claims failed server-side verbatim quote verification against the original request and were automatically quarantined so they are never treated as confirmed.
              </p>
              <ul className="mt-3 grid gap-2 md:grid-cols-2">
                {brief.unverified_findings.map((item, idx) => (
                  <li
                    key={idx}
                    className="flex items-start justify-between gap-3 rounded-xl bg-white p-3 text-xs ring-1 ring-rose-200"
                  >
                    <div>
                      <p className="font-medium text-slate-900">{item.text}</p>
                      {item.claimed_quote && (
                        <p className="mt-1 text-rose-700">
                          Unmatched quote: “{item.claimed_quote}”
                        </p>
                      )}
                      <p className="mt-1 text-slate-500">{item.reason}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteItem("unverified_findings", idx)}
                      aria-label="Dismiss unverified finding"
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      )}

      {/* Balanced Content Layout by Active Tab */}
      {activeTab === "all" && (
        <div className="space-y-5">
          {/* Tier 1: Original Request + Working Assumptions (left 5 cols) vs Confirmed & Unclear (right 7 cols) */}
          <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
            <div className="space-y-5 lg:col-span-5">
              <OriginalRequestPanel
                originalRequest={brief.original_request}
                activeQuote={activeQuote}
                onClearHighlight={onClearHighlight}
              />
              {assumptionsSection}
            </div>
            <div className="space-y-5 lg:col-span-7">
              {confirmedSection}
              {unclearSection}
            </div>
          </div>

          {/* Tier 2: Full-width balanced 2-column grid (Zero dead whitespace) */}
          <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
            <div className="space-y-5 lg:col-span-6">
              {missingDecisionsSection}
              {deliverablesSection}
            </div>
            <div className="space-y-5 lg:col-span-6">
              {clientQuestionsSection}
            </div>
          </div>
        </div>
      )}

      {activeTab === "evidence" && (
        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-5">
            <OriginalRequestPanel
              originalRequest={brief.original_request}
              activeQuote={activeQuote}
              onClearHighlight={onClearHighlight}
            />
          </div>
          <div className="space-y-5 lg:col-span-7">
            {confirmedSection}
            {unclearSection}
          </div>
        </div>
      )}

      {activeTab === "gaps" && (
        <div className="grid gap-5 lg:grid-cols-12 lg:items-start">
          <div className="space-y-5 lg:col-span-6">
            {missingDecisionsSection}
            {assumptionsSection}
          </div>
          <div className="space-y-5 lg:col-span-6">
            {clientQuestionsSection}
          </div>
        </div>
      )}

      {activeTab === "deliverables" && (
        <div className="mx-auto max-w-4xl">{deliverablesSection}</div>
      )}

      {/* Clipboard Fallback Modal (only shown if browser blocks automatic clipboard write) */}
      {fallbackCopyText !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="fallback-copy-title"
        >
          <div className="w-full max-w-2xl rounded-xl border border-slate-200 bg-white p-5 shadow-xl">
            <div className="flex items-center justify-between">
              <h2
                id="fallback-copy-title"
                className="text-base font-semibold text-slate-900"
              >
                Copy Brief Manually
              </h2>
              <button
                type="button"
                onClick={() => setFallbackCopyText(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              Automatic clipboard access was blocked by your browser. Press Ctrl+C (or Cmd+C) to copy the selected text below.
            </p>
            <textarea
              readOnly
              rows={12}
              value={fallbackCopyText}
              onFocus={(e) => e.target.select()}
              className="mt-3 w-full rounded-lg border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-800"
            />
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setFallbackCopyText(null)}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
