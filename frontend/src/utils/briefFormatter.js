/**
 * Formats the current edited brief state into clean, copy-ready Markdown text.
 */
export function formatBriefAsMarkdown(brief) {
  if (!brief) return "";

  const lines = [];
  lines.push(`# ${brief.title || "Untitled Project Brief"}`);
  lines.push("");
  lines.push("## Objective");
  lines.push(brief.objective || "_No objective provided._");
  lines.push("");

  lines.push("## Confirmed Requirements (Explicitly Stated)");
  if (brief.confirmed_requirements?.length) {
    brief.confirmed_requirements.forEach((item, idx) => {
      const tag = item.origin === "user_edited" ? "[User-Edited]" : "[Source-Verified]";
      lines.push(`${idx + 1}. ${item.text} ${tag}`);
      if (item.evidence_quote) {
        lines.push(`   - Evidence: "${item.evidence_quote}"`);
      }
    });
  } else {
    lines.push("- None explicitly confirmed.");
  }
  lines.push("");

  lines.push("## Unclear / Ambiguous Wording");
  if (brief.unclear_items?.length) {
    brief.unclear_items.forEach((item, idx) => {
      const tag = item.origin === "user_edited" ? "[User-Edited]" : "[Source-Verified]";
      lines.push(`${idx + 1}. ${item.text} ${tag}`);
      if (item.evidence_quote) {
        lines.push(`   - Quote: "${item.evidence_quote}"`);
      }
      if (item.reason) {
        lines.push(`   - Why unclear: ${item.reason}`);
      }
    });
  } else {
    lines.push("- None flagged.");
  }
  lines.push("");

  if (brief.unverified_findings?.length) {
    lines.push("## Unverified Findings (Quote Not Confirmed Verbatim)");
    brief.unverified_findings.forEach((item, idx) => {
      lines.push(`${idx + 1}. ${item.text}`);
      if (item.claimed_quote) {
        lines.push(`   - Unverified quote: "${item.claimed_quote}"`);
      }
    });
    lines.push("");
  }

  lines.push("## Missing Decisions (Proposed Gaps)");
  if (brief.missing_decisions?.length) {
    brief.missing_decisions.forEach((item, idx) => {
      lines.push(`${idx + 1}. **${item.topic}**: ${item.reason}`);
    });
  } else {
    lines.push("- None identified.");
  }
  lines.push("");

  lines.push("## Working Assumptions (Unconfirmed)");
  if (brief.assumptions?.length) {
    brief.assumptions.forEach((item, idx) => {
      lines.push(`${idx + 1}. ${item.text}`);
    });
  } else {
    lines.push("- None listed.");
  }
  lines.push("");

  lines.push("## Proposed Deliverables Checklist");
  if (brief.deliverables?.length) {
    brief.deliverables.forEach((item) => {
      const box = item.checked ? "[x]" : "[ ]";
      lines.push(`- ${box} ${item.text}`);
    });
  } else {
    lines.push("- None listed.");
  }
  lines.push("");

  lines.push("## Prioritized Client Clarification Questions");
  if (brief.client_questions?.length) {
    brief.client_questions.forEach((item, idx) => {
      lines.push(
        `${idx + 1}. [${item.priority}] (${item.related_topic}) ${item.question}`
      );
    });
  } else {
    lines.push("- None listed.");
  }

  return lines.join("\n");
}

/**
 * Copy text to clipboard using modern Clipboard API with an execCommand fallback.
 */
export async function copyTextToClipboard(text) {
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to legacy textarea fallback
    }
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.top = "-9999px";
    textarea.style.left = "-9999px";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}
