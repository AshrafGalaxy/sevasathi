export type Role = "choose" | "elder" | "family" | "doctor";
export type Language = "en" | "hi" | "bn";

export type AlertStatus = "Created" | "Notified" | "Accepted" | "Resolved" | "Cancelled";
export type AlertTrigger = "help_button" | "fall_detected" | "pendant_sos" | "not_well_checkin";
export type MedicineStatus = "upcoming" | "due" | "taken" | "snoozed" | "missed";

export interface ElderProfile {
  id: string;
  name: string;
  age: number;
  village: string;
  district: string;
  phone: string;
  living_situation: string;
  conditions: string;
  care_token_id: string;
  discharge_note: string;
  family_name: string;
  family_relation: string;
  family_phone: string;
  care_partner_name: string;
  care_partner_role: string;
  care_partner_phone: string;
  doctor_name: string;
  doctor_clinic: string;
  doctor_phone: string;
}

export interface MedicineItem {
  id: string;
  elder_id: string;
  name: string;
  dosage: string;
  instruction: string;
  scheduled_time: string;
  status: MedicineStatus;
  reported_by: string | null;
  taken_at: string | null;
  snoozed_until: string | null;
}

export interface CheckinRecord {
  id: string;
  elder_id: string;
  status: "well" | "not_well";
  source: string;
  note: string | null;
  created_at: string;
}

export interface SimulatedNotification {
  level: number;
  target_role: string;
  target_name: string;
  target_phone: string;
  channel: string;
  message: string;
  timestamp: string;
  simulated: boolean;
}

export interface AlertRecord {
  id: string;
  elder_id: string;
  trigger_type: AlertTrigger;
  is_test: boolean;
  status: AlertStatus;
  escalation_level: number;
  next_escalation_at: string | null;
  accepted_by_name: string | null;
  accepted_by_role: string | null;
  accepted_at: string | null;
  resolved_by_name: string | null;
  resolved_by_role: string | null;
  resolved_at: string | null;
  notifications: SimulatedNotification[];
  created_at: string;
}

export interface PendantDevice {
  device_id: string;
  elder_id: string;
  is_online: boolean;
  last_seen_at: string | null;
  last_message_type: string | null;
  last_message_at: string | null;
  last_payload: Record<string, unknown> | null;
  battery_voltage: number | null;
}

export interface PendantEventRecord {
  id: string;
  device_id: string;
  dedup_key: string;
  event_type: "fall" | "heartbeat" | "sos";
  is_test: boolean;
  battery_voltage: number | null;
  raw_payload: Record<string, unknown>;
  created_at: string;
}

export interface DemoStateResponse {
  backend_mode: "supabase" | "sqlite_demo";
  demo_mode?: boolean;
  escalation_step_seconds: number;
  pendant_offline_seconds: number;
  elder: ElderProfile;
  medicines: MedicineItem[];
  active_reminder_medicine_id: string | null;
  checkins: CheckinRecord[];
  alerts: AlertRecord[];
  pendant: PendantDevice;
  pendant_events: PendantEventRecord[];
}
