import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CareTrendChart } from "../CareTrendChart";
import type { AlertRecord, CheckinRecord, MedicineItem } from "../../types";

afterEach(() => {
  cleanup();
});

describe("CareTrendChart", () => {
  it("renders adherence percentages and activity summary counts", () => {
    const medicines: MedicineItem[] = [
      {
        id: "m1",
        elder_id: "elder-1",
        name: "Metformin",
        dosage: "1 tab",
        instruction: "After breakfast",
        scheduled_time: "08:00",
        status: "taken",
        reported_by: "user-reported",
        taken_at: "2026-12-17T08:05:00Z",
        snoozed_until: null,
      },
      {
        id: "m2",
        elder_id: "elder-1",
        name: "Amlodipine",
        dosage: "1 tab",
        instruction: "After lunch",
        scheduled_time: "13:00",
        status: "upcoming",
        reported_by: null,
        taken_at: null,
        snoozed_until: null,
      },
    ];
    const checkins: CheckinRecord[] = [
      {
        id: "c1",
        elder_id: "elder-1",
        status: "well",
        source: "i_am_fine_button",
        note: null,
        created_at: "2026-12-17T08:00:00Z",
      },
    ];
    const alerts: AlertRecord[] = [];

    render(<CareTrendChart medicines={medicines} checkins={checkins} alerts={alerts} />);

    expect(screen.getByText("50% doses taken today")).toBeInTheDocument();
    expect(screen.getByText("1 / 2 Doses")).toBeInTheDocument();
    expect(screen.getByText("1 / 1 Check-ins")).toBeInTheDocument();
  });
});
