import { afterEach, describe, expect, it, vi } from "vitest";
import * as audio from "../audio";
import { triggerDashboardAlertNotification } from "../notifications";
import type { AlertRecord } from "../types";

afterEach(() => {
  vi.restoreAllMocks();
});

const sampleAlert: AlertRecord = {
  id: "alt-123",
  elder_id: "elder-1",
  trigger_type: "fall_detected",
  is_test: true,
  status: "Notified",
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

describe("notifications", () => {
  it("plays alert chime and creates browser Notification when granted", () => {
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

    triggerDashboardAlertNotification(sampleAlert, "Kamala Devi");

    expect(toneSpy).toHaveBeenCalledTimes(1);
    expect(notifSpy).toHaveBeenCalledWith(
      "[TEST] SevaSathi Alert: Kamala Devi",
      expect.objectContaining({ tag: "sevasathi-alt-123" })
    );
  });
});
