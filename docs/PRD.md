# Product Requirements Document (PRD): SevaSathi

## 1. Overview & Problem Statement

Elderly individuals living alone, especially in semi-urban and rural areas, face delayed help during falls, sudden illness, or missed medication. Family members often live in other cities, while local community health workers (ASHA workers) and primary health clinics need timely, clear escalation without complex logins or heavy apps.

**SevaSathi** is a lightweight elderly-care and fall-alert prototype combining:
- A bedside web unit for the elder with large buttons, voice/chime prompts, and multilingual support (English, Hindi, Bengali).
- A wearable hardware pendant integration for automatic fall detection, SOS button presses, and periodic heartbeats.
- Live dashboards for Family and Doctor / Care Partner roles with real-time updates and tiered alert escalation.

> **Prototype Disclaimer:** All alerts, voice calls, and SMS notifications in this demo are **simulated** (`simulated: true`). No real calls or SMS are placed. In a real emergency, always contact **108 / 112**.

---

## 2. Target Personas

| Persona | Context | Primary Needs |
| --- | --- | --- |
| **Elder** (e.g., Kamala Devi, 74) | Lives alone; may have low tech literacy or vision/hearing challenges | One-tap HELP with accidental-press protection, daily "I AM FINE" check-in, clear medicine reminders with audio in EN/HI/BN |
| **Family** (e.g., Suman Chatterjee) | Lives in another city; primary responder | Instant alert notification, ability to Accept ("Help is coming") and Resolve alerts, daily check-in & medicine adherence visibility |
| **Care Partner / Doctor** (e.g., Mita Mondal / Dr. Anirban Sen) | Local ASHA worker or PHC doctor | Escalated alerts if family does not respond, elder medical profile & discharge notes, pendant online/offline status |

---

## 3. Core User Journeys

### 3.1 Bedside Emergency HELP
1. Elder taps the large **HELP** button.
2. A **5-second countdown** starts with a prominent **Cancel** option to prevent false alarms.
3. If not cancelled, an alert is created (`Created` -> `Notified`), and Level 1 simulated notification is sent to Family.
4. Elder screen displays clear live status (`Sent` -> `Help is coming` once accepted).

### 3.2 Three-Level Alert Escalation (30s Timer)
1. **Level 1 (0s)**: Simulated Voice Call + SMS to **Family**.
2. **Level 2 (+30s if unaccepted)**: Escalates to **Local Care Partner (ASHA Worker)**.
3. **Level 3 (+60s if unaccepted)**: Escalates to **Doctor / Clinic** with 108/112 emergency advisory.
4. **Accept vs. Resolve**: Accepting an alert stops further escalation and updates the elder's bedside screen to `"Help is coming"`, without prematurely closing the incident. Resolving closes the alert.

### 3.3 Daily Check-in & Medicine Reminders
- **Check-in**: Elder taps **"I AM FINE"** (`well`) or reports `not_well` (which automatically triggers a care alert).
- **Medicine Reminders**: Scheduled or demo-triggered reminders play an audio chime + spoken prompt in the selected language (EN/HI/BN). Elder can mark **Taken**, **Snooze**, or **Missed**.

### 3.4 Hardware Pendant Monitoring
- Receives `fall`, `sos`, or `heartbeat` events from a wearable pendant.
- Displays **Online / Offline** status (auto-marks offline after 45s without heartbeat).
- Shows optional battery voltage only when reported by the device, and tags simulated falls with a **TEST** badge.

---

## 4. Non-Functional Requirements

- **Zero-Friction Demo**: Runs out of the box using local SQLite when Supabase credentials are not configured.
- **Real-Time Sync**: All open role tabs (Elder, Family, Doctor) stay synchronized via Server-Sent Events (SSE).
- **Hardware Flexibility**: Pendant JSON field names can change without touching core business logic (`backend/app/pendant_adapter.py`).
- **Accessibility**: High-contrast, large touch targets on the Elder screen with audio feedback.
