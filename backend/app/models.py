from typing import Any, Literal, Optional

from pydantic import BaseModel, Field

AlertStatus = Literal["Created", "Notified", "Accepted", "Resolved", "Cancelled"]
AlertTrigger = Literal["help_button", "fall_detected", "pendant_sos", "not_well_checkin"]
MedicineStatus = Literal["upcoming", "due", "taken", "snoozed", "missed"]
CheckinStatus = Literal["well", "not_well"]


class ElderProfile(BaseModel):
    id: str
    name: str
    age: int
    village: str
    district: str
    phone: str
    living_situation: str
    conditions: str
    care_token_id: str
    discharge_note: str
    family_name: str
    family_relation: str
    family_phone: str
    care_partner_name: str
    care_partner_role: str
    care_partner_phone: str
    doctor_name: str
    doctor_clinic: str
    doctor_phone: str


class ElderUpdateRequest(BaseModel):
    name: Optional[str] = None
    age: Optional[int] = Field(default=None, ge=1, le=130)
    village: Optional[str] = None
    district: Optional[str] = None
    phone: Optional[str] = None
    living_situation: Optional[str] = None
    conditions: Optional[str] = None
    discharge_note: Optional[str] = None
    family_name: Optional[str] = None
    family_relation: Optional[str] = None
    family_phone: Optional[str] = None
    care_partner_name: Optional[str] = None
    care_partner_role: Optional[str] = None
    care_partner_phone: Optional[str] = None
    doctor_name: Optional[str] = None
    doctor_clinic: Optional[str] = None
    doctor_phone: Optional[str] = None


class MedicineItem(BaseModel):
    id: str
    elder_id: str
    name: str
    dosage: str
    instruction: str
    scheduled_time: str
    status: MedicineStatus
    reported_by: Optional[str] = None
    taken_at: Optional[str] = None
    snoozed_until: Optional[str] = None
    due_at: Optional[str] = None


class MedicineActionRequest(BaseModel):
    action: Literal["taken", "snooze", "missed"]
    snooze_minutes: int = 5


class MedicineCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    dosage: str = Field(min_length=1, max_length=60)
    instruction: str = Field(min_length=1, max_length=200)
    scheduled_time: str = Field(pattern=r"^\d{2}:\d{2}$")


class CheckinRecord(BaseModel):
    id: str
    elder_id: str
    status: CheckinStatus
    source: str
    note: Optional[str] = None
    created_at: str


class CheckinCreateRequest(BaseModel):
    status: CheckinStatus
    source: Literal["checkin_card", "i_am_fine_button"] = "checkin_card"
    note: Optional[str] = None


class SimulatedNotification(BaseModel):
    level: int
    target_role: str
    target_name: str
    target_phone: str
    channel: str
    message: str
    timestamp: str
    simulated: bool = True


class AlertRecord(BaseModel):
    id: str
    elder_id: str
    trigger_type: AlertTrigger
    is_test: bool = False
    status: AlertStatus
    escalation_level: int = 1
    next_escalation_at: Optional[str] = None
    accepted_by_name: Optional[str] = None
    accepted_by_role: Optional[str] = None
    accepted_at: Optional[str] = None
    resolved_by_name: Optional[str] = None
    resolved_by_role: Optional[str] = None
    resolved_at: Optional[str] = None
    notifications: list[SimulatedNotification] = Field(default_factory=list)
    created_at: str


class AlertCreateRequest(BaseModel):
    trigger_type: AlertTrigger = "help_button"
    is_test: bool = False


class AlertActionRequest(BaseModel):
    actor_name: str
    actor_role: Literal["Family", "Care Partner", "Doctor"]


PendantEventType = Literal[
    "fall",
    "heartbeat",
    "sos",
    "pill_opened",
    "low_battery",
    "inactivity",
    "alarm_cancelled",
]


class PendantDevice(BaseModel):
    device_id: str
    elder_id: str
    is_online: bool = False
    last_seen_at: Optional[str] = None
    last_message_type: Optional[str] = None
    last_message_at: Optional[str] = None
    last_payload: Optional[dict[str, Any]] = None
    battery_voltage: Optional[float] = None


class PendantEventRecord(BaseModel):
    id: str
    device_id: str
    dedup_key: str
    event_type: PendantEventType
    is_test: bool = False
    battery_voltage: Optional[float] = None
    raw_payload: dict[str, Any] = Field(default_factory=dict)
    created_at: str


class NormalizedPendantEvent(BaseModel):
    device_id: str
    event_type: PendantEventType
    dedup_key: str
    is_test: bool = False
    battery_voltage: Optional[float] = None
    raw_payload: dict[str, Any]


class PendantRegisterRequest(BaseModel):
    device_id: str = Field(min_length=2, max_length=64)
    elder_id: str = "elder-1"
    api_key: Optional[str] = Field(default=None, min_length=8, max_length=128)


class DemoStateResponse(BaseModel):
    backend_mode: Literal["supabase", "sqlite_demo"]
    demo_mode: bool = True
    escalation_step_seconds: int
    pendant_offline_seconds: int
    elder: ElderProfile
    medicines: list[MedicineItem]
    active_reminder_medicine_id: Optional[str] = None
    checkins: list[CheckinRecord]
    alerts: list[AlertRecord]
    pendant: PendantDevice
    pendant_events: list[PendantEventRecord]
