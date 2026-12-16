# AGENTS.md — SevaSathi Repository Guide

This file defines the mandatory workflow, conventions, and project context for AI agents and contributors working in `seva-sathi`.

## 1. Project Context

**SevaSathi** is an Elderly-Care & Fall-Alert prototype:
- **Frontend (`frontend/`)**: React 19 + TypeScript + Vite + Tailwind CSS v4.
  - Role selector (`ChooseRoleScreen.tsx`): `Elder`, `Family`, `Doctor / Care Partner` (no login).
  - Elder bedside view (`ElderPage.tsx`): EN/HI/BN i18n, audio chime/speech, 5s HELP countdown + Cancel, "I AM FINE" check-in, medicine reminders.
  - Dashboards (`FamilyDashboard.tsx`, `DoctorDashboard.tsx`): Live SSE updates, Accept/Resolve alerts, 30s escalation tracker, pendant status (`PendantPanel.tsx`), demo controls (`DemoControlsBar.tsx`).
- **Backend (`backend/`)**: FastAPI + Pydantic v2 + SSE (`EventBroadcaster`) + background watcher (`30s` alert escalation, `45s` pendant offline timeout, medicine reminders).
  - `app/pendant_adapter.py`: Hardware payload normalizer (`fall`, `heartbeat`, `sos`).
  - `app/storage.py`: Supabase REST API adapter with automatic local SQLite fallback (`sevasathi_demo.db`).
- **Database (`supabase/schema.sql`)**: Optional PostgreSQL schema for Supabase.
- **Deployment / Local Run**: `Dockerfile` (single-container FastAPI + built Vite dist), `run-demo.ps1`, `run-demo.bat`.

## 2. Mandatory Contributor & Agent Git Flow

Never commit directly to `main`. Always follow this flow:

1. **Sync `main`**:
   `git checkout main` -> `git pull origin main`
2. **Create a scoped branch**:
   Use a simple, short one-word or two-word branch name (e.g. `backend`, `frontend`, `tests`, `e2e`, `fixes`).
   `git checkout -b <short-name>`
3. **Implement & verify locally**:
   - Run backend checks/tests from `backend/` using `backend/.venv`.
   - Run frontend typecheck/build (`npm run build`) and tests from `frontend/`.
4. **Stage & commit**:
   - Follow the **Commit Message Rule** below strictly.
   - Ensure git hooks are active: `git config core.hooksPath .githooks`.
5. **Rebase / sync with `main`** before pushing if `main` moved:
   `git fetch origin` -> `git rebase origin/main`
6. **Push & open a Pull Request**:
   `git push -u origin <branch>` -> open PR into `main` on GitHub.

## 3. Commit Message Rule (STRICT)

- **Format**: `<type>: <short imperative description>` (Conventional Commits).
  - Allowed types: `feat`, `fix`, `ui`, `docs`, `test`, `ci`, `chore`, `refactor`, `build`, `perf`.
  - Use `ui:` for UI/CSS/layout changes.
  - Lowercase imperative summary, no trailing period.
- **Keep commits small and separate**: Make one focused commit per logical change. Never stack or bundle unrelated changes into a single commit.
- **Maximum 50 characters** on the commit subject line (enforced by `.githooks/commit-msg` and CI).
- Good examples (all <= 50 chars):
  - `feat: add initial SevaSathi demo prototype`
  - `fix: resolve backend bugs and add pytest suite`
  - `ui: improve elder help button contrast`
  - `docs: add product requirements document`
  - `chore: add repo config, rules, and git hook`

## 4. Coding & Safety Rules

- Never commit `.env`, `backend/.env`, `frontend/.env`, `*.db`, `*.sqlite*`, `node_modules/`, or `.venv/`.
- Preserve existing comments and hardware-adapter boundaries (`backend/app/pendant_adapter.py`).
- Keep demo notifications clearly marked as simulated (`simulated=True`).
- Always run relevant tests and `npm run build` after edits before committing.
