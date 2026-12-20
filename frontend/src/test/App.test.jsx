import React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import App from "../App";
import * as analyzeApi from "../api/analyze";

const MOCK_BRIEF_RESPONSE = {
  original_request:
    "Build a clinic booking portal with SMS reminders. It should be super modern and launch ASAP.",
  title: "Clinic Booking Portal",
  objective:
    "Build a web booking portal for a clinic with automated SMS reminders.",
  confirmed_requirements: [
    {
      text: "Automated SMS appointment reminders",
      evidence_quote: "SMS reminders",
      origin: "source_verified",
    },
  ],
  unclear_items: [
    {
      text: "Vague design and launch expectations",
      evidence_quote: "super modern and launch ASAP",
      reason: "Modern styling and ASAP timeline are subjective and lack concrete dates.",
      origin: "source_verified",
    },
  ],
  unverified_findings: [
    {
      text: "HIPAA audit log required",
      claimed_quote: "must include HIPAA audit logs",
      source_category: "confirmed_requirements",
      reason: "Quote not found verbatim in original request.",
    },
  ],
  missing_decisions: [
    {
      topic: "SMS Provider",
      reason: "No SMS gateway or sender ID specified.",
      is_proposed: true,
    },
  ],
  assumptions: [
    {
      text: "Patients book in a single local timezone.",
      is_proposed: true,
    },
  ],
  deliverables: [
    { text: "Patient booking interface", checked: false, is_proposed: true },
    { text: "SMS reminder scheduler", checked: false, is_proposed: true },
  ],
  client_questions: [
    {
      question: "What is your exact target launch date?",
      priority: "High",
      related_topic: "Timeline",
      is_proposed: true,
    },
  ],
};

describe("BriefReady App", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("validates short input and disables analyze button", async () => {
    const user = userEvent.setup();
    render(<App />);

    const textarea = screen.getByLabelText(/client project request text/i);
    const analyzeBtn = screen.getByRole("button", { name: /analyze request/i });

    expect(analyzeBtn).toBeDisabled();
    expect(screen.getByText(/privacy notice:/i)).toBeInTheDocument();

    await user.type(textarea, "Too short");
    expect(screen.getByText(/enter at least 10 characters/i)).toBeInTheDocument();
    expect(analyzeBtn).toBeDisabled();
  });

  it("analyzes sample request, highlights quotes, allows editing, checklist, copy, and reset confirmation", async () => {
    const user = userEvent.setup();
    const writeTextMock = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: writeTextMock },
      configurable: true,
    });

    vi.spyOn(analyzeApi, "analyzeProjectRequest").mockResolvedValue(
      MOCK_BRIEF_RESPONSE
    );

    render(<App />);

    // Load sample
    await user.click(
      screen.getByRole("button", { name: /clear clinic booking portal/i })
    );
    const analyzeBtn = screen.getByRole("button", { name: /analyze request/i });
    expect(analyzeBtn).toBeEnabled();

    // Run analysis
    await user.click(analyzeBtn);

    await waitFor(() => {
      expect(screen.getByText("Clinic Booking Portal")).toBeInTheDocument();
    });

    // Verified & Unverified sections displayed
    expect(
      screen.getByText("Automated SMS appointment reminders")
    ).toBeInTheDocument();
    expect(
      screen.getByText(/unverified findings excluded from confirmed scope/i)
    ).toBeInTheDocument();

    // Click evidence quote -> highlights in Original Request
    await user.click(screen.getByRole("button", { name: /“SMS reminders”/i }));
    const mark = document.querySelector("mark");
    expect(mark).not.toBeNull();
    expect(mark.textContent).toBe("SMS reminders");

    // Toggle deliverable checkbox
    const checkboxes = screen.getAllByRole("checkbox");
    await user.click(checkboxes[0]);
    expect(screen.getByText(/\(1 of 2 checked\)/i)).toBeInTheDocument();

    // Switch view tabs cleanly
    await user.click(screen.getByRole("tab", { name: /gaps & questions/i }));
    expect(
      screen.getByText(/prioritized client clarification questions/i)
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/confirmed requirements/i)
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /overview \(all\)/i }));
    expect(screen.getByText(/confirmed requirements/i)).toBeInTheDocument();

    // Edit requirement -> becomes User-Edited (not source-verified)
    await user.click(
      screen.getByRole("button", { name: /edit requirement 1/i })
    );
    const reqInput = screen.getByDisplayValue(
      "Automated SMS appointment reminders"
    );
    await user.clear(reqInput);
    await user.type(reqInput, "Automated Twilio SMS reminders");
    await user.click(screen.getByRole("button", { name: /^save$/i }));

    expect(
      screen.getByText("Automated Twilio SMS reminders")
    ).toBeInTheDocument();
    expect(
      screen.getByText(/user-edited \(not source-verified\)/i)
    ).toBeInTheDocument();

    // Copy complete edited brief
    await user.click(
      screen.getByRole("button", { name: /copy complete brief/i })
    );
    await waitFor(() => {
      expect(writeTextMock).toHaveBeenCalledTimes(1);
    });
    const copiedText = writeTextMock.mock.calls[0][0];
    expect(copiedText).toContain("# Clinic Booking Portal");
    expect(copiedText).toContain("Automated Twilio SMS reminders [User-Edited]");
    expect(copiedText).toContain("- [x] Patient booking interface");
    expect(screen.getByText(/copied brief!/i)).toBeInTheDocument();

    // Reset triggers unsaved-change confirmation modal
    await user.click(screen.getByRole("button", { name: /reset/i }));
    expect(
      screen.getByText(/reset workspace and discard edits\?/i)
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /reset workspace/i }));
    expect(
      screen.queryByText("Clinic Booking Portal")
    ).not.toBeInTheDocument();
  });

  it("displays recoverable error banner and supports retry", async () => {
    const user = userEvent.setup();
    const spy = vi
      .spyOn(analyzeApi, "analyzeProjectRequest")
      .mockRejectedValueOnce(
        new analyzeApi.ApiClientError("Rate limit hit", {
          status: 429,
          code: "RATE_LIMITED",
        })
      )
      .mockResolvedValueOnce(MOCK_BRIEF_RESPONSE);

    render(<App />);
    const textarea = screen.getByLabelText(/client project request text/i);
    await user.type(
      textarea,
      "Build a clinic booking portal with SMS reminders."
    );
    await user.click(screen.getByRole("button", { name: /analyze request/i }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toBeInTheDocument();
    });
    expect(screen.getByText(/rate limit hit/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /retry analysis/i }));
    await waitFor(() => {
      expect(screen.getByText("Clinic Booking Portal")).toBeInTheDocument();
    });
    expect(spy).toHaveBeenCalledTimes(2);
  });
});
