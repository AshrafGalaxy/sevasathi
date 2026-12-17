import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "../api";
import * as audio from "../audio";
import { useDashboardAlertNotifier } from "../notifications";
import { enqueueOfflineAction, flushOfflineQueue, readOfflineQueue } from "../offlineQueue";
import type { AlertRecord, DemoStateResponse } from "../types";

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

function makeAlert(id: string, status: AlertRecord["status"] = "Notified"): AlertRecord {
  return {
    id,
    elder_id: "elder-1",
    trigger_type: "help_button",
    is_test: false,
    status,
    escalation_level: 1,
    next_escalation_at: null,
    accepted_by_name: null,
    accepted_by_role: null,
    accepted_at: null,
    resolved_by_name: null,
    resolved_by_role: null,
    resolved_at: null,
    notifications: [],
    created_at: "2026-12-17T00:00:00Z",
  };
}

function NotifierHarness({ alerts }: { alerts: AlertRecord[] }) {
  useDashboardAlertNotifier(alerts, "Kamala Devi");
  return null;
}

describe("frontend system design stress tests", () => {
  it("deduplicates concurrent offline flushes and preserves mid-flush enqueues", async () => {
    for (let i = 0; i < 10; i++) {
      enqueueOfflineAction({ kind: "alert", triggerType: "help_button", isTest: false });
    }

    let resolveFirst!: () => void;
    const firstGate = new Promise<void>((res) => {
      resolveFirst = res;
    });

    let callNum = 0;
    const alertSpy = vi.spyOn(api, "createAlert").mockImplementation(async () => {
      callNum += 1;
      if (callNum === 1) {
        await firstGate;
      }
      return makeAlert(`alt-${callNum}`);
    });

    // Launch 5 concurrent flushes while in flight
    const p1 = flushOfflineQueue();
    const p2 = flushOfflineQueue();
    const p3 = flushOfflineQueue();
    const p4 = flushOfflineQueue();
    const p5 = flushOfflineQueue();

    // Enqueue 2 new actions mid-flush
    enqueueOfflineAction({ kind: "checkin", status: "well", source: "i_am_fine_button" });
    enqueueOfflineAction({ kind: "checkin", status: "well", source: "checkin_card" });

    resolveFirst();
    const results = await Promise.all([p1, p2, p3, p4, p5]);

    expect(results).toEqual([10, 10, 10, 10, 10]);
    expect(alertSpy).toHaveBeenCalledTimes(10);
    expect(readOfflineQueue()).toHaveLength(2);
    expect(readOfflineQueue().every((item) => item.kind === "checkin")).toBe(true);
  });

  it("batches audio tone and prunes resolved alerts across rapid notification bursts", () => {
    const toneSpy = vi.spyOn(audio, "playAlertSentTone").mockImplementation(() => {});
    const notifSpy = vi.fn();
    Object.defineProperty(window, "Notification", {
      writable: true,
      value: class MockNotification {
        static permission = "granted";
        constructor(title: string, options?: NotificationOptions) {
          notifSpy(title, options);
        }
      },
    });

    const initial = [makeAlert("seed-1", "Notified")];
    const { rerender } = render(<NotifierHarness alerts={initial} />);
    expect(notifSpy).toHaveBeenCalledTimes(0);

    // Burst 25 new active alerts at once -> tone plays once, 25 notifications created
    const burst = [
      ...initial,
      ...Array.from({ length: 25 }, (_, i) => makeAlert(`burst-${i}`, "Notified")),
    ];
    rerender(<NotifierHarness alerts={burst} />);
    expect(toneSpy).toHaveBeenCalledTimes(1);
    expect(notifSpy).toHaveBeenCalledTimes(25);

    // Resolve all previous alerts and emit 1 fresh alert
    const next = [
      ...burst.map((a) => ({ ...a, status: "Resolved" as const })),
      makeAlert("fresh-1", "Created"),
    ];
    rerender(<NotifierHarness alerts={next} />);
    expect(toneSpy).toHaveBeenCalledTimes(2);
    expect(notifSpy).toHaveBeenCalledTimes(26);
  });

  it("handles 100 rapid SSE frames, malformed frames, and reconnect backoff", () => {
    vi.useFakeTimers();
    const instances: FakeEventSource[] = [];

    class FakeEventSource {
      static CLOSED = 2;
      readyState = 1;
      onopen: (() => void) | null = null;
      onerror: (() => void) | null = null;
      listeners = new Map<string, (ev: MessageEvent<string>) => void>();

      constructor(public url: string) {
        instances.push(this);
      }

      addEventListener(name: string, fn: (ev: MessageEvent<string>) => void) {
        this.listeners.set(name, fn);
      }

      close() {
        this.readyState = FakeEventSource.CLOSED;
      }

      emit(name: string, data: string) {
        this.listeners.get(name)?.({ data } as MessageEvent<string>);
      }
    }

    vi.stubGlobal("EventSource", FakeEventSource);

    const onState = vi.fn();
    const onConn = vi.fn();
    const unsubscribe = api.subscribeToState(onState, onConn);

    expect(instances).toHaveLength(1);
    instances[0].onopen?.();
    expect(onConn).toHaveBeenLastCalledWith(true);

    // Rapid 100 valid frames + 10 malformed frames
    for (let i = 0; i < 100; i++) {
      instances[0].emit("alert_updated", JSON.stringify({ seq: i } as unknown as DemoStateResponse));
      if (i % 10 === 0) {
        instances[0].emit("alert_updated", "{bad-json");
      }
    }
    expect(onState).toHaveBeenCalledTimes(100);

    // Simulate closed connection -> exponential backoff reconnect (1000ms)
    instances[0].readyState = FakeEventSource.CLOSED;
    instances[0].onerror?.();
    expect(onConn).toHaveBeenLastCalledWith(false);

    vi.advanceTimersByTime(1000);
    expect(instances).toHaveLength(2);

    unsubscribe();
    expect(instances[1].readyState).toBe(FakeEventSource.CLOSED);
  });
});
