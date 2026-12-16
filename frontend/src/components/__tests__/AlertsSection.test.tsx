import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { AlertsSection } from "../AlertsSection";
import type { AlertRecord } from "../../types";

afterEach(() => {
  cleanup();
});

describe("AlertsSection", () => {
  it("renders active alert with Accept, Resolve, and SIMULATED badge", () => {
    const alerts: AlertRecord[] = [
      {
        id: "alt-1",
        elder_id: "elder-1",
        trigger_type: "help_button",
        is_test: false,
        status: "Notified",
        escalation_level: 1,
        next_escalation_at: null,
        accepted_by_name: null,
        accepted_by_role: null,
        accepted_at: null,
        resolved_by_name: null,
        resolved_by_role: null,
        resolved_at: null,
        notifications: [
          {
            level: 1,
            target_role: "Family",
            target_name: "Suman Chatterjee",
            target_phone: "+91 98311 44556",
            channel: "Voice Call + SMS",
            message: "Simulated alert",
            timestamp: "2026-12-16T08:00:00Z",
            simulated: true,
          },
        ],
        created_at: "2026-12-16T08:00:00Z",
      },
    ];

    render(
      <AlertsSection
        alerts={alerts}
        actorName="Suman Chatterjee"
        actorRole="Family"
        escalationSeconds={30}
      />
    );

    expect(screen.getByText("Accept (Family)")).toBeInTheDocument();
    expect(screen.getByText("Resolve")).toBeInTheDocument();
    expect(screen.getByText("SIMULATED")).toBeInTheDocument();
  });
});
