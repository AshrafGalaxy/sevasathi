# Technical Requirements Document (TRD) — SevaSathi

## 1. Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4, `lucide-react` |
| **Backend** | Python 3.11+, FastAPI, Pydantic v2, `uvicorn`, `httpx` |
| **Real-Time** | Server-Sent Events (SSE) via in-process `EventBroadcaster` (`asyncio.Queue`) |
| **Persistence** | Supabase REST API (PostgreSQL) with automatic local SQLite fallback (`sevasathi_demo.db`) |
| **Container** | Multi-stage `Dockerfile` (Node 22 build + Python 3.12 runtime serving static dist) |
| **CI / Testing** | `pytest` + `pytest-asyncio` (backend), `tsc -b && vite build` (frontend), GitHub Actions |

---

## 2. Backend API Contract

| Method | Endpoint | Purpose |
| --- | --- | --- |
| `GET` | `/api/health` | Returns `{"status": "ok", "mode": "sqlite_demo" \| "supabase"}` |
| `GET` | `/api/state` | Full `DemoStateResponse` snapshot (elder, medicines, check-ins, alerts, pendant) |
| `GET` | `/api/events/stream` | SSE stream emitting `state_updated`, `alert_created`, `alert_updated`, `checkin_created`, `medicine_updated`, `medicine_reminder`, `pendant_updated`, `demo_reset` |
| `POST` | `/api/alerts` | Create an alert (`help_button`, `fall_detected`, `pendant_sos`, `not_well_checkin`) |
| `POST` | `/api/alerts/{id}/accept` | Mark alert `Accepted` (`actor_name`, `actor_role`), halt escalation |
| `POST` | `/api/alerts/{id}/resolve` | Mark alert `Resolved` |
| `POST` | `/api/alerts/{id}/cancel` | Mark alert `Cancelled` |
| `POST` | `/api/checkins` | Record elder check-in (`well` or `not_well`) |
| `POST` | `/api/medicines/{id}/action` | Mark medicine `taken`, `snooze`, or `missed` |
| `POST` | `/api/pendant/event` | Hardware pendant ingestion (`X-Device-Key` protected) |
| `POST` | `/api/pendant/simulate-fall` | Trigger a simulated `[TEST]` fall event from dashboard |
| `POST` | `/api/demo/trigger-medicine-reminder` | Force next medicine to `due` for demo |
| `POST` | `/api/demo/reset` | Reset all demo tables to seeded defaults |

---

## 3. Background Watcher & Timers

`background_watcher_loop()` in `backend/app/service.py` ticks every `1.0s`:
1. **Alert Escalation (`ESCALATION_STEP_SECONDS`, default `30s`)**: Advances `Notified` alerts from Level 1 (Family) -> Level 2 (Care Partner) -> Level 3 (Doctor).
2. **Pendant Offline Timeout (`PENDANT_OFFLINE_SECONDS`, default `45s`)**: Marks pendant `is_online = false` when `now - last_seen_at >= threshold`.
3. **Medicine Reminders**: Transitions `upcoming` medicines matching `HH:MM` or expired `snoozed` medicines to `due` and broadcasts `medicine_reminder`.

---

## 4. Hardware Pendant Adapter & Deduplication

All hardware JSON parsing is isolated in `backend/app/pendant_adapter.py` (`normalize_pendant_payload`):
- **Event Aliases**: Maps variants (`fall_detected`, `hb`, `ping`, `panic`, etc.) to `fall`, `heartbeat`, or `sos`.
- **Boolean Parsing**: `_parse_bool` safely handles strings (`"false"`, `"0"`, `"no"` -> `False`).
- **Battery Voltage**: Converts `battery_mv` (or `battery_v > 20`) to Volts; returns `None` when omitted.
- **Deduplication Key Priority**:
  1. Explicit ID (`event_id`, `msg_id`, `seq`) -> `id:<device_id>:<id>`
  2. Explicit timestamp (`timestamp`, `ts`, `sent_at`) -> `ts:<device_id>:<type>:<ts>`
  3. 5-second canonical payload hash -> `win:<device_id>:<sha256[:16]>`

---

## 5. Configuration & Environment Variables

### Backend (`backend/.env`)
- `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`: Optional; if empty, uses local SQLite (`sqlite_path`).
- `PENDANT_DEVICE_KEY`: Shared secret for `X-Device-Key` header (default `sevasathi-demo-key-2026`).
- `PENDANT_OFFLINE_SECONDS`: Default `45`.
- `ESCALATION_STEP_SECONDS`: Default `30`.
- `CORS_ORIGINS`: Comma-separated allowed origins (default `http://localhost:5173,http://127.0.0.1:5173`).

### Frontend (`frontend/.env`)
- `VITE_API_BASE_URL`: Empty in local Vite dev (uses `/api` proxy to `127.0.0.1:8000`); set to backend URL for split deployments.
