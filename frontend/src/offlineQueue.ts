import { createAlert, createCheckin } from "./api";

export type QueuedAction =
  | { kind: "alert"; triggerType: "help_button" | "not_well_checkin"; isTest: boolean }
  | { kind: "checkin"; status: "well" | "not_well"; source: "checkin_card" | "i_am_fine_button"; note?: string };

const STORAGE_KEY = "sevasathi_offline_queue";
let inFlightFlush: Promise<number> | null = null;

export function readOfflineQueue(): QueuedAction[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as QueuedAction[]) : [];
  } catch {
    return [];
  }
}

export function enqueueOfflineAction(action: QueuedAction): number {
  const queue = readOfflineQueue();
  queue.push(action);
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
  }
  return queue.length;
}

export async function flushOfflineQueue(): Promise<number> {
  if (inFlightFlush) {
    return inFlightFlush;
  }

  inFlightFlush = (async () => {
    const queue = readOfflineQueue();
    if (queue.length === 0) return 0;

    const batchLen = queue.length;
    const remaining: QueuedAction[] = [];
    let sentCount = 0;

    for (let i = 0; i < queue.length; i++) {
      const item = queue[i];
      try {
        if (item.kind === "alert") {
          await createAlert(item.triggerType, item.isTest);
        } else {
          await createCheckin(item.status, item.source, item.note);
        }
        sentCount += 1;
      } catch {
        remaining.push(...queue.slice(i));
        break;
      }
    }

    if (typeof window !== "undefined") {
      // Preserve any new actions enqueued while this flush was in flight
      const newlyQueued = readOfflineQueue().slice(batchLen);
      const merged = [...remaining, ...newlyQueued];
      if (merged.length === 0) {
        window.localStorage.removeItem(STORAGE_KEY);
      } else {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      }
    }
    return sentCount;
  })();

  try {
    return await inFlightFlush;
  } finally {
    inFlightFlush = null;
  }
}
