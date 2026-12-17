import { afterEach, describe, expect, it, vi } from "vitest";
import * as api from "../api";
import { enqueueOfflineAction, flushOfflineQueue, readOfflineQueue } from "../offlineQueue";

afterEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("offlineQueue", () => {
  it("enqueues failed actions and flushes them when online", async () => {
    enqueueOfflineAction({ kind: "alert", triggerType: "help_button", isTest: false });
    enqueueOfflineAction({ kind: "checkin", status: "well", source: "i_am_fine_button" });
    expect(readOfflineQueue()).toHaveLength(2);

    const alertSpy = vi.spyOn(api, "createAlert").mockResolvedValue({} as never);
    const checkinSpy = vi.spyOn(api, "createCheckin").mockResolvedValue({} as never);

    const sent = await flushOfflineQueue();
    expect(sent).toBe(2);
    expect(alertSpy).toHaveBeenCalledTimes(1);
    expect(checkinSpy).toHaveBeenCalledTimes(1);
    expect(readOfflineQueue()).toHaveLength(0);
  });

  it("retains remaining actions if flush fails midway", async () => {
    enqueueOfflineAction({ kind: "alert", triggerType: "help_button", isTest: false });
    enqueueOfflineAction({ kind: "checkin", status: "well", source: "i_am_fine_button" });

    vi.spyOn(api, "createAlert").mockResolvedValue({} as never);
    vi.spyOn(api, "createCheckin").mockRejectedValue(new Error("offline"));

    const sent = await flushOfflineQueue();
    expect(sent).toBe(1);
    expect(readOfflineQueue()).toHaveLength(1);
    expect(readOfflineQueue()[0].kind).toBe("checkin");
  });
});
