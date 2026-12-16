# State Machines & System Design: SevaSathi

This document defines the exact state machines and transition rules enforced across the backend, frontend, and hardware pendant integration.

---

## 1. Alert State Machine

```mermaid
stateDiagram-v2
    [*] --> Created: HELP / Fall / SOS / Not-well
    Created --> Notified: Level 1 Family notified
    Notified --> Notified: +30s Escalation (L1 -> L2 -> L3)
    Created --> Accepted: Responder accepts
    Notified --> Accepted: Responder accepts
    Created --> Cancelled: Elder cancels
    Notified --> Cancelled: Elder cancels
    Created --> Resolved: Responder resolves
    Notified --> Resolved: Responder resolves
    Accepted --> Resolved: Responder resolves
    Resolved --> [*]
    Cancelled --> [*]
```

### Guard Rules (`backend/app/service.py`)
- `accept_alert`: Allowed only from `Created` or `Notified`. Halts escalation (`next_escalation_at = None`).
- `resolve_alert`: Allowed only from `Created`, `Notified`, or `Accepted`. `Cancelled` alerts cannot be resolved.
- `cancel_alert`: Allowed only from `Created` or `Notified`. Already `Accepted` or `Resolved` alerts cannot be cancelled.

---

## 2. Medicine State Machine

```mermaid
stateDiagram-v2
    [*] --> upcoming: Scheduled dose
    upcoming --> due: Scheduled HH:MM reached (elder timezone)
    due --> taken: Elder marks Taken
    due --> snoozed: Elder snoozes (5 min)
    snoozed --> due: Snooze timer expires
    due --> missed: Elder marks Missed OR 60m auto-timeout
```

- `due_at` is recorded when a dose transitions to `due`.
- If unacknowledged for `MEDICINE_MISSED_MINUTES` (default `60`), `background_watcher_loop()` transitions it to `missed` with `reported_by = "auto-timeout"`.

---

## 3. Pendant & Hardware State Machine

```mermaid
stateDiagram-v2
    [*] --> Offline: Initial / No recent heartbeat
    Offline --> Online: Valid heartbeat / fall / sos
    Online --> Online: Heartbeat resets 45s timer
    Online --> Alerting: Fall or SOS event (creates Alert)
    Alerting --> Online: Alert created & broadcast
    Online --> Offline: 45s without event (watcher timeout)
```

---

## 4. Multi-Worker Scaling Notes

- Currently, `EventBroadcaster` (`backend/app/events.py`) uses in-process `asyncio.Queue` subscribers and `background_watcher_loop()` runs in the single FastAPI worker.
- Before scaling to `> 1` backend worker or container replica, replace `EventBroadcaster` with Redis Pub/Sub (or Supabase Realtime) and guard `background_watcher_loop()` with a distributed/database advisory lock.
