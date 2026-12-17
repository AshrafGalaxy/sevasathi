import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ElderPage } from "../ElderPage";
import type { DemoStateResponse } from "../../types";

vi.mock("../../audio", () => ({
  unlockAudio: vi.fn(),
  playSuccessTone: vi.fn(),
  playCountdownBeep: vi.fn(),
  playAlertSentTone: vi.fn(),
  playReminderChime: vi.fn(),
  speakText: vi.fn(),
}));

afterEach(() => {
  cleanup();
});

const mockState: DemoStateResponse = {
  backend_mode: "sqlite_demo",
  demo_mode: true,
  escalation_step_seconds: 30,
  pendant_offline_seconds: 45,
  elder: {
    id: "elder-1",
    name: "Kamala Devi",
    age: 74,
    village: "Budbud",
    district: "Purba Bardhaman",
    phone: "+91 98300 11223",
    living_situation: "Lives alone",
    conditions: "Hypertension",
    care_token_id: "SS-CT-2026-0418",
    discharge_note: "Take medicines on time",
    family_name: "Suman Chatterjee",
    family_relation: "Daughter",
    family_phone: "+91 98311 44556",
    care_partner_name: "Mita Mondal",
    care_partner_role: "ASHA",
    care_partner_phone: "+91 94340 77889",
    doctor_name: "Dr. Anirban Sen",
    doctor_clinic: "Budbud PHC",
    doctor_phone: "+91 94341 99001",
  },
  medicines: [],
  active_reminder_medicine_id: null,
  checkins: [],
  alerts: [],
  pendant: {
    device_id: "SS-PND-001",
    elder_id: "elder-1",
    is_online: false,
    last_seen_at: null,
    last_message_type: null,
    last_message_at: null,
    last_payload: null,
    battery_voltage: null,
  },
  pendant_events: [],
};

describe("ElderPage", () => {
  it("unlocks audio gate, shows HELP countdown, and allows cancelling", () => {
    render(<ElderPage state={mockState} onExitRole={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "START" }));
    const helpBtn = screen.getByRole("button", { name: /^HELP/ });
    expect(helpBtn).toBeInTheDocument();

    fireEvent.click(helpBtn);
    expect(screen.getByRole("button", { name: "CANCEL" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "CANCEL" }));
    expect(screen.queryByRole("button", { name: "CANCEL" })).not.toBeInTheDocument();

    const contrastBtn = screen.getByRole("button", { name: /High Contrast/ });
    fireEvent.click(contrastBtn);
    expect(screen.getByRole("button", { name: "High Contrast: ON" })).toBeInTheDocument();
  });
});
