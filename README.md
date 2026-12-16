# SevaSathi — Elderly-Care & Fall-Alert Demo

A simple, working prototype built with **React + TypeScript**, **FastAPI**, and **Supabase** (with automatic local SQLite fallback so it runs out of the box with zero configuration).

> **Sample Data Only:** Uses fictional data (Kamala Devi, Budbud pilot profile). Notifications are labeled **Simulated** — no real SMS or voice calls are placed. In a real emergency, always call **108 / 112**.

---

## Project Structure

- `frontend/` — React + TypeScript + Vite + Tailwind CSS UI
  - Choose Role screen (no passwords: **Elder**, **Family**, **Doctor / Care Partner**)
  - **Elder Page** (`src/components/ElderPage.tsx`): Bedside unit, Start audio gate, En/Hi/Bn switch, big HELP (5s countdown + Cancel) & I AM FINE, medicine reminder with chime + read-aloud, daily check-in, live status ("Sent", "Not sent, please call family", "Help is coming").
  - **Family Dashboard** (`src/components/FamilyDashboard.tsx`) & **Doctor / Care Partner Dashboard** (`src/components/DoctorDashboard.tsx`): Active alerts with Accept & Resolve, 30s escalation tracker, elder profile, check-ins, medicine schedule, alert history, demo controls.
  - **Pendant Panel** (`src/components/PendantPanel.tsx`): Device ID, Online/Offline status, last message, fall events (`TEST` badge for simulated falls), conditional battery voltage.
- `backend/` — FastAPI + SSE live updates + background escalation & offline watcher
  - `app/pendant_adapter.py` — Isolated payload normalizer (easy to edit when hardware JSON format is finalized)
  - `app/storage.py` — Supabase REST API adapter + automatic local SQLite fallback (`sevasathi_demo.db`)
- `supabase/schema.sql` — Postgres schema to paste into Supabase SQL Editor
- `Dockerfile` — Single-container build serving both FastAPI and built React frontend

---

## Local Quickstart

### Option A: One-command launcher (Frontend + Backend together)

Double-click `run-demo.bat` or run from PowerShell:

```powershell
.\run-demo.ps1
```

This starts FastAPI on `http://127.0.0.1:8000` and Vite React on `http://localhost:5173`. Press `Ctrl+C` to stop both.

### Option B: Run manually in two terminals

#### 1. Start the Backend (FastAPI)

```powershell
cd backend
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

### 2. Start the Frontend (React + Vite)

In a second terminal:

```powershell
cd frontend
npm run dev
```

Open `http://localhost:5173`.

---

## Connecting Supabase (Optional)

1. Create a free project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run `supabase/schema.sql`.
3. Copy `backend/.env.example` to `backend/.env` and fill in:
   - `SUPABASE_URL=https://<your-project-ref>.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY=<your-service-role-key>`
4. Restart the FastAPI backend. The Choose Role screen will show `Store: Supabase`.

---

## Sample Request for the Hardware Team

**Endpoint:** `POST /api/pendant/event`  
**Header:** `X-Device-Key: sevasathi-demo-key-2026` (override via `PENDANT_DEVICE_KEY` env var)

### Fall event (with optional battery voltage):
```bash
curl -X POST http://localhost:8000/api/pendant/event \
  -H "Content-Type: application/json" \
  -H "X-Device-Key: sevasathi-demo-key-2026" \
  -d '{
    "device_id": "SS-PND-001",
    "event_type": "fall",
    "event_id": "evt-0001",
    "battery_mv": 3850
  }'
```

### Heartbeat (without battery voltage):
```bash
curl -X POST http://localhost:8000/api/pendant/event \
  -H "Content-Type: application/json" \
  -H "X-Device-Key: sevasathi-demo-key-2026" \
  -d '{
    "device_id": "SS-PND-001",
    "event_type": "heartbeat",
    "event_id": "hb-0001"
  }'
```

To change accepted field names later, edit only `backend/app/pendant_adapter.py`.
