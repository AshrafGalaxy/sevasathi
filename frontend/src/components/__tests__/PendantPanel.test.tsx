import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PendantPanel } from "../PendantPanel";
import type { PendantDevice, PendantEventRecord } from "../../types";

afterEach(() => {
  cleanup();
});

const basePendant: PendantDevice = {
  device_id: "SS-PND-001",
  elder_id: "elder-1",
  is_online: true,
  last_seen_at: "2026-12-16T08:00:00Z",
  last_message_type: "heartbeat",
  last_message_at: "2026-12-16T08:00:00Z",
  last_payload: null,
  battery_voltage: null,
};

describe("PendantPanel", () => {
  it("omits battery voltage when not reported by pendant", () => {
    render(<PendantPanel pendant={basePendant} events={[]} offlineSeconds={45} />);

    expect(screen.getByText("Online")).toBeInTheDocument();
    expect(screen.queryByText(/3\.85 V/)).not.toBeInTheDocument();
  });

  it("displays battery voltage and TEST badge for simulated fall events", () => {
    const events: PendantEventRecord[] = [
      {
        id: "pev-1",
        device_id: "SS-PND-001",
        dedup_key: "id:SS-PND-001:evt-1",
        event_type: "fall",
        is_test: true,
        battery_voltage: 3.85,
        raw_payload: {},
        created_at: "2026-12-16T08:01:00Z",
      },
    ];

    render(
      <PendantPanel
        pendant={{ ...basePendant, battery_voltage: 3.85 }}
        events={events}
        offlineSeconds={45}
      />
    );

    expect(screen.getAllByText("3.85 V").length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText("TEST")).toBeInTheDocument();
  });

  it("hides simulate fall and raw payload toggle when demoMode is false", () => {
    render(
      <PendantPanel
        pendant={{ ...basePendant, last_payload: { event_type: "heartbeat" } }}
        events={[]}
        offlineSeconds={45}
        demoMode={false}
      />
    );

    expect(screen.queryByText(/Simulate Fall/)).not.toBeInTheDocument();
    expect(screen.queryByText(/View last payload/)).not.toBeInTheDocument();
  });
});
