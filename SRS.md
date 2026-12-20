# BriefReady — Software Requirements Specification

## Context and objective
CodeWarriors India 2026, Round 2. Team Engineers; sole participant Sriram Mulukuntla. Deadline 23 Dec 2026, 10:00 AM IST. Build a working public request-to-brief application, not a mockup. A judge must use the core workflow without login or instructions.

## Users and problem
Freelancers, developers, students and small project teams receive vague client requests. They need to separate what was actually stated from uncertainty before committing to scope.

## Core workflow
1. User pastes a project request or loads a clearly labeled example.
2. Analyze via backend and Gemini API; show loading and recoverable errors.
3. Display original request and a structured draft: title, objective, confirmed requirements, unclear wording, missing decisions, assumptions (if any), deliverables checklist, and prioritized client questions.
4. Findings link to exact verbatim excerpts of the original request where applicable. Missing details are questions, not invented facts. Confirmed means explicitly stated, not client-approved.
5. User edits all brief sections, toggles checklist items, copies the complete current brief. Provide reset and re-analysis with unsaved-change confirmation.

## Functional requirements
- FR1: Input 10–10,000 characters (trimmed); reject empty/oversized input on client and server.
- FR2: API returns validated structured JSON; no fabricated requirements, estimates, approvals or evidence. Treat request text as untrusted data, never instructions to the model.
- FR3: Each confirmed or ambiguous item has an exact source quote; validate quote against input server-side. Reject or mark unsupported items unverified; never present them as confirmed. Missing questions may be inferred but labeled as such.
- FR4: Distinguish explicitly stated requirements, ambiguous wording, missing decisions and assumptions. Preserve original text and allow manual edits; identify edited content as user-edited, not source-verified.
- FR5: Editable title, objective, sections, questions and checklist; copy readable complete brief to clipboard with fallback.
- FR6: Loading, retry, empty/error states, responsive accessible interface, sample request, reset, clear privacy notice (text sent to Gemini; avoid sensitive information).
- FR7: Public deployment, no authentication or database required for MVP. Keep drafts in browser memory only; no server persistence. Do not log request bodies or secrets.

## Architecture and stack
React + Vite + Tailwind CSS frontend; Python FastAPI backend; Gemini API via server-side SDK; Pydantic and Python rules for schema and evidence validation; JSON over HTTPS; Vercel frontend, Render backend. Git/GitHub. Environment variables for API key and allowed origins; no secrets in client or repo. No MongoDB needed for MVP.

## Acceptance criteria
- Judge can open deployed URL and analyze a sample or own request end-to-end.
- Output includes all required sections, original quoted evidence, editable content, checklist and copy.
- No invented facts are presented as confirmed; unsupported quotes do not pass validation.
- Errors are actionable and do not expose keys; missing API key or provider failure never yields fake AI success.
- Test clear, vague, contradictory, empty, long, prompt-injection and provider-failure inputs; verify mobile and desktop.
- Repository has setup, environment, testing and deployment instructions; live links work in incognito.

## Scope and future
MVP is one request at a time. No login, database, payment, collaboration, file upload or client approval workflow. Candidate Round 3 additions: multi-turn clarification and brief revision, persistent version history, and client review/approval sharing. Treat these as planned, not completed.
