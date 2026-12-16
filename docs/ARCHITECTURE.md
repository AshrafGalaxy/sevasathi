# System Architecture — SevaSathi

This guide explains how SevaSathi works for different readers: product/clinical reviewers, frontend developers, backend developers, and the hardware team.

---

## 1. High-Level Data Flow

```mermaid
flowchart LR
    Pendant["Wearable Pendant (HTTP POST)"] -->|"X-Device-Key"| Adapter["pendant_adapter.py"]
    Elder["Elder Bedside UI (React)"] -->|"/api/alerts, /api/checkins"| API["FastAPI (main.py)"]
    Adapter --> Service["service.py + Watcher"]
    API --> Service
    Service --> Store["storage.py (Supabase or SQLite)"]
    Service --> SSE["events.py (SSE Broadcaster)"]
    SSE -->|"/api/events/stream"| Elder
    SSE -->|"/api/events/stream"| Family["Family Dashboard (React)"]
    SSE -->|"/api/events/stream"| Doctor["Doctor / ASHA Dashboard (React)"]
```

---

## 2. Role-Based Guide

### For Clinical & Product Reviewers
- **No login barrier**: The role selector (`ChooseRoleScreen.tsx`) lets you open **Elder**, **Family**, and **Doctor / Care Partner** in separate browser tabs simultaneously.
- **Live sync**: Triggering HELP or a simulated fall in one tab updates all other tabs in real time via SSE.
- **Safety boundaries**: All voice/SMS alerts are marked `Simulated` and `is_test` falls show a `TEST` badge.

### For Frontend Developers (`frontend/src/`)
- `api.ts`: REST helpers + `EventSource` SSE subscription.
- `App.tsx`: Reads `?role=elder|family|doctor` from URL query params and manages live `DemoStateResponse`.
- `i18n.ts`: English (`en`), Hindi (`hi`), and Bengali (`bn`) strings for the Elder bedside unit.
- `audio.ts`: Web Audio chime and browser speech synthesis for medicine reminders.

### For Backend Developers (`backend/app/`)
- `main.py`: FastAPI routes, CORS middleware, SSE stream endpoint, optional static `frontend/dist` serving.
- `service.py`: Alert state machine (`Created` -> `Notified` -> `Accepted` -> `Resolved` / `Cancelled`), 30s escalation, 45s pendant offline timeout.
- `storage.py`: Unified `DemoStore` supporting Supabase REST API and automatic SQLite fallback (`sevasathi_demo.db`).

### For the Hardware Team (`backend/app/pendant_adapter.py`)
- Send `POST /api/pendant/event` with header `X-Device-Key: <PENDANT_DEVICE_KEY>`.
- All field-name aliases (`device_id`/`dev_id`, `event_type`/`type`, `battery_mv`/`vbat`, etc.) live exclusively in `pendant_adapter.py`.
