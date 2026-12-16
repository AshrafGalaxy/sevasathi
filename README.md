# SevaSathi: Elderly-Care & Fall-Alert Demo

A working elderly-care and fall-alert prototype built with **React + TypeScript**, **FastAPI**, and **Supabase** (with automatic local SQLite fallback so it runs out of the box with zero configuration).

> **Sample Data Only:** Uses fictional data (Kamala Devi, Budbud pilot profile). Notifications are labeled **Simulated**; no real SMS or voice calls are placed. In a real emergency, always call **108 / 112**.

---

## Documentation Hub

| Document | Who It Helps | Link |
| --- | --- | --- |
| **Product Requirements (PRD)** | Product, clinical reviewers, stakeholders | [docs/PRD.md](docs/PRD.md) |
| **Technical Requirements (TRD)** | Full-stack & API developers | [docs/TRD.md](docs/TRD.md) |
| **Hardware Integration Guide** | ESP32, Arduino & third-party devices | [docs/HARDWARE_INTEGRATION.md](docs/HARDWARE_INTEGRATION.md) |
| **System Architecture** | All teams (visual flow & role map) | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) |
| **State Machines** | Alert, medicine & pendant lifecycles | [docs/STATE_MACHINES.md](docs/STATE_MACHINES.md) |
| **Deployment Guide** | Supabase, Docker, Render & Vercel | [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) |
| **Security Policy** | Deployment, hardware, and data safety | [SECURITY.md](SECURITY.md) |
| **Contributor Guide** | Developers opening PRs | [CONTRIBUTING.md](CONTRIBUTING.md) |
| **Agent & Git Rules** | AI agents & automation | [AGENTS.md](AGENTS.md) |

---

## Quickstart

### 1. Cross-Platform Runner (Recommended)

Works on Windows, macOS, and Linux (and via VS Code `Run Demo` task):

```bash
python scripts/run.py demo
```

- **Frontend:** `http://localhost:5173`
- **Backend:** `http://127.0.0.1:8000`
- Press `Ctrl+C` to stop both servers.

You can also use the Windows launcher (`.\run-demo.ps1` or `run-demo.bat`).

### 2. Run Tests & Build

```bash
python scripts/run.py test
```

Or run them individually:
- **Backend (`pytest`):** `cd backend` -> `PYTHONPATH=. .venv/Scripts/pytest -v` (Windows) or `.venv/bin/pytest -v` (macOS/Linux)
- **Frontend (`tsc` + `vite`):** `cd frontend` -> `npm run build`

### 3. Optional: Connect Supabase

1. Create a project at [supabase.com](https://supabase.com) and run `supabase/schema.sql` in the SQL Editor.
2. Copy `backend/.env.example` to `backend/.env` and set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
3. Restart the backend; the Choose Role screen will display `Store: Supabase`.

---

## Security Highlights

- **Never commit secrets**: `.env`, `backend/.env`, `frontend/.env`, and `*.db` are gitignored.
- **Pendant API Key**: `POST /api/pendant/event` requires `X-Device-Key` matching `PENDANT_DEVICE_KEY` (override the demo key before any public deployment).
- **Server-Side Keys Only**: `SUPABASE_SERVICE_ROLE_KEY` stays strictly in `backend/.env`.
- See [SECURITY.md](SECURITY.md) for full details and vulnerability reporting.

---

## Hardware Team Quick Reference

**Endpoint:** `POST /api/pendant/event`  
**Header:** `X-Device-Key: sevasathi-demo-key-2026` (override via `PENDANT_DEVICE_KEY`)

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

To adjust accepted field names later, edit only `backend/app/pendant_adapter.py`.
