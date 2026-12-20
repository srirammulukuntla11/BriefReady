# BriefReady

**BriefReady** converts messy, vague, or contradictory client project requests into structured, evidence-verified project briefs. Built for **CodeWarriors India 2026 Hackathon – Round 2** (Team Engineers — Solo Participant: Sriram Mulukuntla).

Unlike generic AI summarizers that invent scope or treat guesses as facts, BriefReady enforces **verbatim source-quote verification** on the server: every confirmed requirement and ambiguous item must quote the client's exact words, and any unsupported AI claim is quarantined as unverified.

## Links

- **Live Web App (Vercel):** https://brief-ready-iota-ebon.vercel.app/
- **Live Backend API (Render):** https://briefready-api-8y4x.onrender.com (Health: https://briefready-api-8y4x.onrender.com/health)
- **GitHub Repository:** https://github.com/srirammulukuntla11/BriefReady

## Key Features

- **Untrusted Input Handling & Validation:** Accepts 10–10,000 characters (trimmed) on both client and server; defends against prompt injection by isolating request text inside `<CLIENT_REQUEST>` data delimiters.
- **AI Requirement Extraction (Google Gemini):** Uses `google-genai` structured output (`gemini-3.5-flash-lite` by default) to extract title, objective, confirmed requirements, unclear/contradictory wording, missing decisions, assumptions, deliverables, and prioritized client questions.
- **Python Rule & Verbatim Quote Validation:** Verifies every `evidence_quote` character-for-character against the original request; retries at most once on mismatch and quarantines any remaining unverified claims into `unverified_findings`.
- **Interactive Evidence Highlighting:** Clicking any quote badge highlights and scrolls to that exact substring in the preserved **Original Request** panel.
- **Full Brief Editing & Transparency:** Edit title, objective, or any item (add/edit/delete); manually edited items are labeled **User-Edited (not source-verified)** to preserve auditability.
- **Deliverables Checklist & One-Click Copy:** Interactive deliverables checklist and complete Markdown brief copy (with clipboard fallback modal).
- **Safe Error Handling & Privacy:** In-memory only (no server database or login), zero secret/raw-request logging, recoverable error banners, and unsaved-change confirmation dialogs.

## Architecture & Tech Stack

- **Frontend:** React 19, Vite 6, Tailwind CSS v4, Lucide React (`frontend/`)
- **Backend:** Python 3.13, FastAPI, Pydantic v2, `google-genai` SDK (`backend/`)
- **Validation:** Python rule engine (`backend/app/validator.py`) + Pydantic schemas (`backend/app/schemas.py`)
- **Testing:** `pytest` + FastAPI `TestClient` (backend), `vitest` + `@testing-library/react` (frontend)
- **Deployment Targets:** Vercel (frontend) & Render (backend)

## Project Structure

```text
BriefReady/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI app, CORS, /health, /api/analyze, error handlers
│   │   ├── config.py        # Pydantic Settings (env variables)
│   │   ├── schemas.py       # Request, Gemini output, and API response schemas
│   │   ├── prompts.py       # Prompt-injection-safe prompt & retry builders
│   │   ├── validator.py     # Verbatim quote verification & rule checks
│   │   └── analyzer.py      # Gemini API client, timeout, bounded retry, error mapping
│   ├── tests/               # Unit & API integration tests (mocked Gemini)
│   ├── requirements.txt
│   ├── render.yaml
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── api/analyze.js
│   │   ├── components/
│   │   ├── data/samples.js
│   │   ├── utils/briefFormatter.js
│   │   └── test/
│   ├── package.json
│   ├── vercel.json
│   └── .env.example
├── SRS.md
├── IMPLEMENTATION.md
├── BUILD_STATUS.md
└── README.md
```

## Local Setup & Running

### 1. Backend Setup

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` and set your `GEMINI_API_KEY` (from Google AI Studio). Never commit `.env`.

Start the FastAPI server:

```powershell
uvicorn app.main:app --reload --port 8000
```

Verify health: `http://localhost:8000/health`

### 2. Frontend Setup

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Open `http://localhost:5173`.

## Running Tests

### Backend Tests (no live API key required)
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Tests & Production Build
```powershell
cd frontend
npm run test
npm run build
```

## Deployment Guide

### Backend on Render
1. Create a **New Web Service** connected to your GitHub repo (or use `backend/render.yaml`).
2. Root Directory: `backend`
3. Build Command: `pip install -r requirements.txt`
4. Start Command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
5. Health Check Path: `/health`
6. Environment Variables:
   - `GEMINI_API_KEY` = your Google AI Studio key (secret)
   - `GEMINI_MODEL` = `gemini-3.5-flash-lite`
   - `ALLOWED_ORIGINS` = `https://<your-vercel-app>.vercel.app`

### Frontend on Vercel
1. Import your GitHub repo into Vercel.
2. Root Directory: `frontend`
3. Framework Preset: `Vite` (build command `npm run build`, output directory `dist`).
4. Environment Variable:
   - `VITE_API_BASE_URL` = `https://<your-render-service>.onrender.com`
5. After deploying Vercel, ensure `ALLOWED_ORIGINS` on Render matches the exact Vercel production URL (without trailing slash) and redeploy/restart Render if needed.

## Known Limitations (MVP Scope)
- Single-request workflow only; drafts are stored strictly in browser memory (no database persistence or version history).
- No user accounts, multi-turn clarification threads, or external client review/approval links (planned for Round 3).
- Free-tier Render instances may experience a 15–30 second cold start after inactivity (the UI displays a cold-start notice and retry action).
