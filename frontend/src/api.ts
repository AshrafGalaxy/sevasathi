import type { AlertRecord, CheckinRecord, DemoStateResponse, MedicineItem } from "./types";

const BASE = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");

function apiUrl(path: string): string {
  return `${BASE}${path}`;
}

async function requestJson<T>(path: string, options?: RequestInit): Promise<T> {
  const resp = await fetch(apiUrl(path), {
    headers: { "Content-Type": "application/json", ...(options?.headers || {}) },
    ...options,
  });
  if (!resp.ok) {
    const text = await resp.text();
    throw new Error(text || `HTTP ${resp.status}`);
  }
  return resp.json() as Promise<T>;
}

export function fetchState(): Promise<DemoStateResponse> {
  return requestJson<DemoStateResponse>("/api/state");
}

export function subscribeToState(
  onState: (state: DemoStateResponse, eventName: string) => void,
  onConnectionChange?: (connected: boolean) => void
): () => void {
  let closed = false;
  let source: EventSource | null = null;
  let retryTimer: number | null = null;
  let backoffMs = 1000;

  const events = [
    "state_updated",
    "alert_created",
    "alert_updated",
    "checkin_created",
    "medicine_updated",
    "medicine_reminder",
    "pendant_updated",
    "demo_reset",
  ];

  const handleEvent = (eventName: string) => (ev: MessageEvent<string>) => {
    try {
      const parsed = JSON.parse(ev.data) as DemoStateResponse;
      onState(parsed, eventName);
    } catch {
      // Ignore malformed frames
    }
  };

  const connect = () => {
    if (closed) return;
    source = new EventSource(apiUrl("/api/events/stream"));

    source.onopen = () => {
      backoffMs = 1000;
      onConnectionChange?.(true);
    };

    source.onerror = () => {
      onConnectionChange?.(false);
      if (closed) return;
      if (source?.readyState === EventSource.CLOSED) {
        source.close();
        const delay = backoffMs;
        backoffMs = Math.min(backoffMs * 2, 15000);
        retryTimer = window.setTimeout(connect, delay);
      }
    };

    for (const name of events) {
      source.addEventListener(name, handleEvent(name) as EventListener);
    }
  };

  connect();

  return () => {
    closed = true;
    if (retryTimer !== null) window.clearTimeout(retryTimer);
    source?.close();
  };
}

export function createAlert(triggerType: "help_button" | "not_well_checkin", isTest = false): Promise<AlertRecord> {
  return requestJson<AlertRecord>("/api/alerts", {
    method: "POST",
    body: JSON.stringify({ trigger_type: triggerType, is_test: isTest }),
  });
}

export function acceptAlert(
  alertId: string,
  actorName: string,
  actorRole: "Family" | "Care Partner" | "Doctor"
): Promise<AlertRecord> {
  return requestJson<AlertRecord>(`/api/alerts/${alertId}/accept`, {
    method: "POST",
    body: JSON.stringify({ actor_name: actorName, actor_role: actorRole }),
  });
}

export function resolveAlert(
  alertId: string,
  actorName: string,
  actorRole: "Family" | "Care Partner" | "Doctor"
): Promise<AlertRecord> {
  return requestJson<AlertRecord>(`/api/alerts/${alertId}/resolve`, {
    method: "POST",
    body: JSON.stringify({ actor_name: actorName, actor_role: actorRole }),
  });
}

export function createCheckin(
  status: "well" | "not_well",
  source: "checkin_card" | "i_am_fine_button",
  note?: string
): Promise<CheckinRecord> {
  return requestJson<CheckinRecord>("/api/checkins", {
    method: "POST",
    body: JSON.stringify({ status, source, note }),
  });
}

export function performMedicineAction(
  medId: string,
  action: "taken" | "snooze" | "missed",
  snoozeMinutes = 5
): Promise<MedicineItem> {
  return requestJson<MedicineItem>(`/api/medicines/${medId}/action`, {
    method: "POST",
    body: JSON.stringify({ action, snooze_minutes: snoozeMinutes }),
  });
}

export function triggerMedicineReminderNow(): Promise<{ status: string; medicine: MedicineItem }> {
  return requestJson("/api/demo/trigger-medicine-reminder", { method: "POST" });
}

export function simulatePendantFall(): Promise<Record<string, unknown>> {
  return requestJson("/api/pendant/simulate-fall", { method: "POST" });
}

export function resetDemoData(): Promise<{ status: string }> {
  return requestJson("/api/demo/reset", { method: "POST" });
}
