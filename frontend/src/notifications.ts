import { useEffect, useRef } from "react";
import { playAlertSentTone, unlockAudio } from "./audio";
import type { AlertRecord } from "./types";

export function registerServiceWorker(): void {
  if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("/sw.js").catch(() => {
    // Ignore registration errors in unsupported environments
  });
}

export async function requestBrowserNotifications(): Promise<NotificationPermission | "unsupported"> {
  if (typeof window === "undefined" || !("Notification" in window)) {
    return "unsupported";
  }
  unlockAudio();
  return window.Notification.requestPermission();
}

export function triggerDashboardAlertNotification(
  alert: AlertRecord,
  elderName: string,
  playTone = true
): void {
  if (playTone) {
    playAlertSentTone();
  }
  if (typeof window === "undefined" || !("Notification" in window)) return;
  if (window.Notification.permission !== "granted") return;

  const title = alert.is_test ? `[TEST] SevaSathi Alert: ${elderName}` : `SevaSathi Alert: ${elderName}`;
  const body = `Trigger: ${alert.trigger_type.replace(/_/g, " ")}. Tap to respond.`;
  try {
    new window.Notification(title, {
      body,
      icon: "/favicon.svg",
      tag: `sevasathi-${alert.id}`,
    });
  } catch {
    // Some mobile browsers require ServiceWorkerRegistration.showNotification
  }
}

export function useDashboardAlertNotifier(alerts: AlertRecord[], elderName: string): void {
  const seenIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    const activeAlerts = alerts.filter((a) => a.status === "Created" || a.status === "Notified");
    const activeIdSet = new Set(activeAlerts.map((a) => a.id));

    if (seenIdsRef.current === null) {
      seenIdsRef.current = activeIdSet;
      return;
    }

    // Prune resolved/cancelled IDs so seenIdsRef stays bounded over long sessions
    for (const id of Array.from(seenIdsRef.current)) {
      if (!activeIdSet.has(id)) {
        seenIdsRef.current.delete(id);
      }
    }

    let playedTone = false;
    for (const alert of activeAlerts) {
      if (!seenIdsRef.current.has(alert.id)) {
        seenIdsRef.current.add(alert.id);
        triggerDashboardAlertNotification(alert, elderName, !playedTone);
        playedTone = true;
      }
    }
  }, [alerts, elderName]);
}
