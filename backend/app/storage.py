import asyncio
import json
import logging
import sqlite3
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

import httpx

from app.config import settings
from app.models import (
    AlertRecord,
    CheckinRecord,
    ElderProfile,
    MedicineItem,
    PendantDevice,
    PendantEventRecord,
    SimulatedNotification,
)

logger = logging.getLogger("sevasathi")


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def now_iso() -> str:
    return now_utc().isoformat()


def default_elder() -> ElderProfile:
    return ElderProfile(
        id="elder-1",
        name="Kamala Devi",
        age=74,
        village="Budbud",
        district="Purba Bardhaman, West Bengal",
        phone="+91 98300 11223",
        living_situation="Lives alone; daughter works in Kolkata",
        conditions="Hypertension, Type-2 Diabetes (Post-discharge care)",
        care_token_id="SS-CT-2026-0418",
        discharge_note="Monitor morning BP, 3 daily tablets. Call 108/112 in severe emergency.",
        family_name="Suman Chatterjee",
        family_relation="Daughter (Kolkata)",
        family_phone="+91 98311 44556",
        care_partner_name="Mita Mondal",
        care_partner_role="ASHA Worker (Local Care Partner)",
        care_partner_phone="+91 94340 77889",
        doctor_name="Dr. Anirban Sen",
        doctor_clinic="Budbud PHC",
        doctor_phone="+91 94341 99001",
    )


def default_medicines() -> list[MedicineItem]:
    return [
        MedicineItem(
            id="med-1",
            elder_id="elder-1",
            name="White Tablet (Metformin 500 mg)",
            dosage="1 tablet",
            instruction="Take after breakfast with water",
            scheduled_time="08:00",
            status="upcoming",
        ),
        MedicineItem(
            id="med-2",
            elder_id="elder-1",
            name="Yellow Tablet (Amlodipine 5 mg)",
            dosage="1 tablet",
            instruction="Take after lunch",
            scheduled_time="13:00",
            status="upcoming",
        ),
        MedicineItem(
            id="med-3",
            elder_id="elder-1",
            name="Blue Tablet (Atorvastatin 10 mg)",
            dosage="1 tablet",
            instruction="Take at bedtime",
            scheduled_time="20:00",
            status="upcoming",
        ),
    ]


def default_checkins() -> list[CheckinRecord]:
    yesterday = (now_utc() - timedelta(days=1)).replace(hour=3, minute=15, second=0, microsecond=0)
    return [
        CheckinRecord(
            id="chk-seed-1",
            elder_id="elder-1",
            status="well",
            source="checkin_card",
            note="Morning check-in completed",
            created_at=yesterday.isoformat(),
        )
    ]


def default_alerts() -> list[AlertRecord]:
    past = (now_utc() - timedelta(days=2)).replace(hour=14, minute=10, second=0, microsecond=0)
    accepted_t = past + timedelta(seconds=18)
    resolved_t = past + timedelta(minutes=12)
    return [
        AlertRecord(
            id="alert-seed-1",
            elder_id="elder-1",
            trigger_type="help_button",
            is_test=False,
            status="Resolved",
            escalation_level=1,
            next_escalation_at=None,
            accepted_by_name="Suman Chatterjee",
            accepted_by_role="Family",
            accepted_at=accepted_t.isoformat(),
            resolved_by_name="Suman Chatterjee",
            resolved_by_role="Family",
            resolved_at=resolved_t.isoformat(),
            notifications=[
                SimulatedNotification(
                    level=1,
                    target_role="Family",
                    target_name="Suman Chatterjee",
                    target_phone="+91 98311 44556",
                    channel="Voice Call + SMS",
                    message="[Simulated] Voice Call & SMS to Suman Chatterjee (Daughter): Elder pressed HELP.",
                    timestamp=past.isoformat(),
                    simulated=True,
                )
            ],
            created_at=past.isoformat(),
        )
    ]


def default_pendant() -> PendantDevice:
    return PendantDevice(
        device_id="SS-PND-001",
        elder_id="elder-1",
        is_online=False,
        last_seen_at=None,
        last_message_type=None,
        last_message_at=None,
        last_payload=None,
        battery_voltage=None,
    )


class DemoStore:
    """
    Persistence layer supporting Supabase REST API (when SUPABASE_URL &
    SUPABASE_SERVICE_ROLE_KEY are set) with automatic local SQLite fallback
    for zero-config demo runs.
    """

    def __init__(self) -> None:
        self.mode: str = "supabase" if settings.use_supabase else "sqlite_demo"
        self.db_path = settings.sqlite_path
        self._sb_client: Optional[httpx.AsyncClient] = None
        self._sb_loop: Optional[asyncio.AbstractEventLoop] = None
        self._seeded: bool = False
        if self.mode == "sqlite_demo":
            self._init_sqlite()

    def _get_sb_client(self) -> httpx.AsyncClient:
        try:
            loop = asyncio.get_running_loop()
        except RuntimeError:
            loop = None
        if self._sb_client is None or self._sb_client.is_closed or self._sb_loop is not loop:
            self._sb_client = httpx.AsyncClient(
                timeout=httpx.Timeout(10.0, connect=5.0),
                limits=httpx.Limits(max_connections=20, max_keepalive_connections=10),
            )
            self._sb_loop = loop
        return self._sb_client

    async def close(self) -> None:
        if self._sb_client is not None and not self._sb_client.is_closed:
            await self._sb_client.aclose()
            self._sb_client = None

    def fallback_to_sqlite(self, reason: str) -> None:
        if self.mode == "sqlite_demo":
            return
        logger.warning("Supabase unreachable (%s); falling back to local SQLite (%s).", reason, self.db_path)
        self.mode = "sqlite_demo"
        self._seeded = False
        self._init_sqlite()

    # ------------------------------------------------------------------ #
    # SQLite setup & helpers
    # ------------------------------------------------------------------ #
    def _conn(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        return conn

    def _init_sqlite(self) -> None:
        with self._conn() as conn:
            conn.executescript(
                """
                create table if not exists elders (
                    id text primary key,
                    name text not null,
                    age integer not null,
                    village text not null,
                    district text not null,
                    phone text not null,
                    living_situation text not null,
                    conditions text not null,
                    care_token_id text not null,
                    discharge_note text not null,
                    family_name text not null,
                    family_relation text not null,
                    family_phone text not null,
                    care_partner_name text not null,
                    care_partner_role text not null,
                    care_partner_phone text not null,
                    doctor_name text not null,
                    doctor_clinic text not null,
                    doctor_phone text not null
                );

                create table if not exists medicines (
                    id text primary key,
                    elder_id text not null,
                    name text not null,
                    dosage text not null,
                    instruction text not null,
                    scheduled_time text not null,
                    status text not null,
                    reported_by text,
                    taken_at text,
                    snoozed_until text,
                    due_at text
                );

                create table if not exists checkins (
                    id text primary key,
                    elder_id text not null,
                    status text not null,
                    source text not null,
                    note text,
                    created_at text not null
                );

                create table if not exists alerts (
                    id text primary key,
                    elder_id text not null,
                    trigger_type text not null,
                    is_test integer not null default 0,
                    status text not null,
                    escalation_level integer not null default 1,
                    next_escalation_at text,
                    accepted_by_name text,
                    accepted_by_role text,
                    accepted_at text,
                    resolved_by_name text,
                    resolved_by_role text,
                    resolved_at text,
                    notifications_json text not null default '[]',
                    created_at text not null
                );

                create table if not exists pendant_devices (
                    device_id text primary key,
                    elder_id text not null,
                    is_online integer not null default 0,
                    last_seen_at text,
                    last_message_type text,
                    last_message_at text,
                    last_payload_json text,
                    battery_voltage real,
                    device_key_hash text
                );

                create table if not exists pendant_events (
                    id text primary key,
                    device_id text not null,
                    dedup_key text unique not null,
                    event_type text not null,
                    is_test integer not null default 0,
                    battery_voltage real,
                    raw_payload_json text not null,
                    created_at text not null
                );
                """
            )
            cols = {r[1] for r in conn.execute("pragma table_info(medicines)").fetchall()}
            if "due_at" not in cols:
                conn.execute("alter table medicines add column due_at text")

            p_cols = {r[1] for r in conn.execute("pragma table_info(pendant_devices)").fetchall()}
            if "device_key_hash" not in p_cols:
                conn.execute("alter table pendant_devices add column device_key_hash text")

            cur = conn.execute("select count(*) as cnt from elders")
            if cur.fetchone()["cnt"] == 0:
                self._seed_sqlite(conn)

    def _seed_sqlite(self, conn: sqlite3.Connection) -> None:
        conn.execute("delete from pendant_events")
        conn.execute("delete from pendant_devices")
        conn.execute("delete from alerts")
        conn.execute("delete from checkins")
        conn.execute("delete from medicines")
        conn.execute("delete from elders")

        e = default_elder()
        conn.execute(
            """
            insert into elders values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                e.id, e.name, e.age, e.village, e.district, e.phone,
                e.living_situation, e.conditions, e.care_token_id, e.discharge_note,
                e.family_name, e.family_relation, e.family_phone,
                e.care_partner_name, e.care_partner_role, e.care_partner_phone,
                e.doctor_name, e.doctor_clinic, e.doctor_phone,
            ),
        )
        for m in default_medicines():
            conn.execute(
                "insert into medicines values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    m.id, m.elder_id, m.name, m.dosage, m.instruction,
                    m.scheduled_time, m.status, m.reported_by, m.taken_at,
                    m.snoozed_until, m.due_at,
                ),
            )
        for c in default_checkins():
            conn.execute(
                "insert into checkins values (?, ?, ?, ?, ?, ?)",
                (c.id, c.elder_id, c.status, c.source, c.note, c.created_at),
            )
        for a in default_alerts():
            conn.execute(
                "insert into alerts values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    a.id, a.elder_id, a.trigger_type, int(a.is_test), a.status,
                    a.escalation_level, a.next_escalation_at,
                    a.accepted_by_name, a.accepted_by_role, a.accepted_at,
                    a.resolved_by_name, a.resolved_by_role, a.resolved_at,
                    json.dumps([n.model_dump() for n in a.notifications]),
                    a.created_at,
                ),
            )
        p = default_pendant()
        conn.execute(
            "insert into pendant_devices values (?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                p.device_id, p.elder_id, int(p.is_online), p.last_seen_at,
                p.last_message_type, p.last_message_at,
                json.dumps(p.last_payload) if p.last_payload is not None else None,
                p.battery_voltage,
                None,
            ),
        )
        conn.commit()

    # ------------------------------------------------------------------ #
    # Supabase PostgREST helpers
    # ------------------------------------------------------------------ #
    def _sb_headers(self, prefer: str = "return=representation") -> dict[str, str]:
        key = settings.supabase_service_role_key.strip()
        headers = {
            "apikey": key,
            "Content-Type": "application/json",
            "Prefer": prefer,
        }
        # Legacy service_role keys are JWTs (eyJ...) and use Authorization: Bearer;
        # new sb_secret_... keys are non-JWT and only go in the apikey header.
        if key.startswith("eyJ"):
            headers["Authorization"] = f"Bearer {key}"
        return headers

    def _sb_url(self, table: str) -> str:
        base = settings.supabase_url.strip().rstrip("/")
        if base.endswith("/rest/v1"):
            base = base[:-len("/rest/v1")]
        return f"{base}/rest/v1/{table}"

    async def _sb_get(self, table: str, params: Optional[dict[str, str]] = None) -> list[dict[str, Any]]:
        client = self._get_sb_client()
        resp = await client.get(self._sb_url(table), headers=self._sb_headers(), params=params or {})
        resp.raise_for_status()
        return resp.json()

    async def _sb_insert(self, table: str, row: dict[str, Any]) -> None:
        client = self._get_sb_client()
        resp = await client.post(self._sb_url(table), headers=self._sb_headers(), json=row)
        resp.raise_for_status()

    async def _sb_patch(self, table: str, match: dict[str, str], patch: dict[str, Any]) -> None:
        params = {k: f"eq.{v}" for k, v in match.items()}
        client = self._get_sb_client()
        resp = await client.patch(self._sb_url(table), headers=self._sb_headers(), params=params, json=patch)
        resp.raise_for_status()

    async def _sb_delete_all(self, table: str, pk_col: str) -> None:
        client = self._get_sb_client()
        resp = await client.delete(
            self._sb_url(table),
            headers=self._sb_headers("return=minimal"),
            params={pk_col: "not.is.null"},
        )
        resp.raise_for_status()

    async def _sb_delete_one(self, table: str, match: dict[str, str]) -> None:
        params = {k: f"eq.{v}" for k, v in match.items()}
        client = self._get_sb_client()
        resp = await client.delete(
            self._sb_url(table),
            headers=self._sb_headers("return=minimal"),
            params=params,
        )
        resp.raise_for_status()

    async def ensure_seeded(self) -> None:
        if self.mode != "supabase" or self._seeded:
            return
        rows = await self._sb_get("elders", {"limit": "1"})
        if not rows:
            await self.reset_demo_data()
        self._seeded = True

    # ------------------------------------------------------------------ #
    # Read APIs
    # ------------------------------------------------------------------ #
    async def get_elder(self) -> ElderProfile:
        if self.mode == "supabase":
            await self.ensure_seeded()
            rows = await self._sb_get("elders", {"id": "eq.elder-1"})
            return ElderProfile(**rows[0])

        with self._conn() as conn:
            row = conn.execute("select * from elders where id = 'elder-1'").fetchone()
            return ElderProfile(**dict(row))

    async def list_medicines(self) -> list[MedicineItem]:
        if self.mode == "supabase":
            rows = await self._sb_get("medicines", {"elder_id": "eq.elder-1", "order": "scheduled_time.asc"})
            return [MedicineItem(**r) for r in rows]

        with self._conn() as conn:
            rows = conn.execute("select * from medicines where elder_id = 'elder-1' order by scheduled_time asc").fetchall()
            return [MedicineItem(**dict(r)) for r in rows]

    async def get_medicine(self, med_id: str) -> Optional[MedicineItem]:
        if self.mode == "supabase":
            rows = await self._sb_get("medicines", {"id": f"eq.{med_id}"})
            return MedicineItem(**rows[0]) if rows else None

        with self._conn() as conn:
            row = conn.execute("select * from medicines where id = ?", (med_id,)).fetchone()
            return MedicineItem(**dict(row)) if row else None

    async def list_checkins(self) -> list[CheckinRecord]:
        if self.mode == "supabase":
            rows = await self._sb_get("checkins", {"elder_id": "eq.elder-1", "order": "created_at.desc", "limit": "20"})
            return [CheckinRecord(**r) for r in rows]

        with self._conn() as conn:
            rows = conn.execute("select * from checkins where elder_id = 'elder-1' order by created_at desc limit 20").fetchall()
            return [CheckinRecord(**dict(r)) for r in rows]

    async def list_alerts(self) -> list[AlertRecord]:
        if self.mode == "supabase":
            rows = await self._sb_get("alerts", {"elder_id": "eq.elder-1", "order": "created_at.desc", "limit": "50"})
            return [self._row_to_alert(r) for r in rows]

        with self._conn() as conn:
            rows = conn.execute("select * from alerts where elder_id = 'elder-1' order by created_at desc limit 50").fetchall()
            return [self._row_to_alert(dict(r)) for r in rows]

    async def get_alert(self, alert_id: str) -> Optional[AlertRecord]:
        if self.mode == "supabase":
            rows = await self._sb_get("alerts", {"id": f"eq.{alert_id}"})
            return self._row_to_alert(rows[0]) if rows else None

        with self._conn() as conn:
            row = conn.execute("select * from alerts where id = ?", (alert_id,)).fetchone()
            return self._row_to_alert(dict(row)) if row else None

    async def get_pendant(self) -> PendantDevice:
        if self.mode == "supabase":
            rows = await self._sb_get(
                "pendant_devices",
                {"elder_id": "eq.elder-1", "order": "last_seen_at.desc.nullslast", "limit": "1"},
            )
            if not rows:
                return default_pendant()
            return self._row_to_pendant(rows[0])

        with self._conn() as conn:
            row = conn.execute(
                """
                select * from pendant_devices
                where elder_id = 'elder-1'
                order by coalesce(last_seen_at, '') desc, device_id asc
                limit 1
                """
            ).fetchone()
            return self._row_to_pendant(dict(row)) if row else default_pendant()

    async def get_pendant_by_id(self, device_id: str) -> Optional[PendantDevice]:
        if self.mode == "supabase":
            rows = await self._sb_get("pendant_devices", {"device_id": f"eq.{device_id}"})
            return self._row_to_pendant(rows[0]) if rows else None

        with self._conn() as conn:
            row = conn.execute(
                "select * from pendant_devices where device_id = ?", (device_id,)
            ).fetchone()
            return self._row_to_pendant(dict(row)) if row else None

    async def get_device_key_hash(self, device_id: str) -> Optional[str]:
        if self.mode == "supabase":
            rows = await self._sb_get("pendant_devices", {"device_id": f"eq.{device_id}", "select": "device_key_hash"})
            return rows[0].get("device_key_hash") if rows else None

        with self._conn() as conn:
            row = conn.execute(
                "select device_key_hash from pendant_devices where device_id = ?", (device_id,)
            ).fetchone()
            return row["device_key_hash"] if row else None

    async def set_device_key_hash(self, device_id: str, key_hash: str) -> None:
        if self.mode == "supabase":
            await self._sb_patch("pendant_devices", {"device_id": device_id}, {"device_key_hash": key_hash})
            return

        with self._conn() as conn:
            conn.execute(
                "update pendant_devices set device_key_hash = ? where device_id = ?",
                (key_hash, device_id),
            )
            conn.commit()

    async def list_pendants(self) -> list[PendantDevice]:
        if self.mode == "supabase":
            rows = await self._sb_get("pendant_devices", {"elder_id": "eq.elder-1"})
            return [self._row_to_pendant(r) for r in rows]

        with self._conn() as conn:
            rows = conn.execute("select * from pendant_devices where elder_id = 'elder-1'").fetchall()
            return [self._row_to_pendant(dict(r)) for r in rows]

    async def list_pendant_events(self) -> list[PendantEventRecord]:
        if self.mode == "supabase":
            rows = await self._sb_get("pendant_events", {"order": "created_at.desc", "limit": "30"})
            return [self._row_to_pendant_event(r) for r in rows]

        with self._conn() as conn:
            rows = conn.execute("select * from pendant_events order by created_at desc limit 30").fetchall()
            return [self._row_to_pendant_event(dict(r)) for r in rows]

    async def has_pendant_dedup_key(self, dedup_key: str) -> bool:
        if self.mode == "supabase":
            rows = await self._sb_get("pendant_events", {"dedup_key": f"eq.{dedup_key}", "select": "id"})
            return len(rows) > 0

        with self._conn() as conn:
            row = conn.execute("select id from pendant_events where dedup_key = ?", (dedup_key,)).fetchone()
            return row is not None

    # ------------------------------------------------------------------ #
    # Write APIs
    # ------------------------------------------------------------------ #
    async def update_elder(self, elder: ElderProfile) -> ElderProfile:
        payload = elder.model_dump()
        elder_id = payload.pop("id")
        if self.mode == "supabase":
            await self._sb_patch("elders", {"id": elder_id}, payload)
            return elder

        with self._conn() as conn:
            conn.execute(
                """
                update elders set
                    name = ?, age = ?, village = ?, district = ?, phone = ?,
                    living_situation = ?, conditions = ?, care_token_id = ?, discharge_note = ?,
                    family_name = ?, family_relation = ?, family_phone = ?,
                    care_partner_name = ?, care_partner_role = ?, care_partner_phone = ?,
                    doctor_name = ?, doctor_clinic = ?, doctor_phone = ?
                where id = ?
                """,
                (
                    elder.name, elder.age, elder.village, elder.district, elder.phone,
                    elder.living_situation, elder.conditions, elder.care_token_id, elder.discharge_note,
                    elder.family_name, elder.family_relation, elder.family_phone,
                    elder.care_partner_name, elder.care_partner_role, elder.care_partner_phone,
                    elder.doctor_name, elder.doctor_clinic, elder.doctor_phone,
                    elder.id,
                ),
            )
            conn.commit()
        return elder

    async def insert_medicine(self, med: MedicineItem) -> MedicineItem:
        if self.mode == "supabase":
            await self._sb_insert("medicines", med.model_dump())
            return med

        with self._conn() as conn:
            conn.execute(
                "insert into medicines values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    med.id, med.elder_id, med.name, med.dosage, med.instruction,
                    med.scheduled_time, med.status, med.reported_by, med.taken_at,
                    med.snoozed_until, med.due_at,
                ),
            )
            conn.commit()
        return med

    async def delete_medicine(self, med_id: str) -> bool:
        existing = await self.get_medicine(med_id)
        if not existing:
            return False
        if self.mode == "supabase":
            await self._sb_delete_one("medicines", {"id": med_id})
            return True

        with self._conn() as conn:
            conn.execute("delete from medicines where id = ?", (med_id,))
            conn.commit()
        return True

    async def update_medicine(self, med: MedicineItem) -> MedicineItem:
        if self.mode == "supabase":
            await self._sb_patch(
                "medicines",
                {"id": med.id},
                {
                    "status": med.status,
                    "reported_by": med.reported_by,
                    "taken_at": med.taken_at,
                    "snoozed_until": med.snoozed_until,
                    "due_at": med.due_at,
                },
            )
            return med

        with self._conn() as conn:
            conn.execute(
                """
                update medicines
                set status = ?, reported_by = ?, taken_at = ?, snoozed_until = ?, due_at = ?
                where id = ?
                """,
                (med.status, med.reported_by, med.taken_at, med.snoozed_until, med.due_at, med.id),
            )
            conn.commit()
        return med

    async def insert_checkin(self, status: str, source: str, note: Optional[str]) -> CheckinRecord:
        record = CheckinRecord(
            id=f"chk-{uuid.uuid4().hex[:8]}",
            elder_id="elder-1",
            status=status,  # type: ignore[arg-type]
            source=source,
            note=note,
            created_at=now_iso(),
        )
        if self.mode == "supabase":
            await self._sb_insert("checkins", record.model_dump())
            return record

        with self._conn() as conn:
            conn.execute(
                "insert into checkins values (?, ?, ?, ?, ?, ?)",
                (record.id, record.elder_id, record.status, record.source, record.note, record.created_at),
            )
            conn.commit()
        return record

    async def insert_alert(self, alert: AlertRecord) -> AlertRecord:
        if self.mode == "supabase":
            await self._sb_insert("alerts", self._alert_to_row(alert, bool_native=True))
            return alert

        row = self._alert_to_row(alert, bool_native=False)
        with self._conn() as conn:
            conn.execute(
                "insert into alerts values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    row["id"], row["elder_id"], row["trigger_type"], row["is_test"],
                    row["status"], row["escalation_level"], row["next_escalation_at"],
                    row["accepted_by_name"], row["accepted_by_role"], row["accepted_at"],
                    row["resolved_by_name"], row["resolved_by_role"], row["resolved_at"],
                    row["notifications_json"], row["created_at"],
                ),
            )
            conn.commit()
        return alert

    async def update_alert(self, alert: AlertRecord) -> AlertRecord:
        if self.mode == "supabase":
            row = self._alert_to_row(alert, bool_native=True)
            row.pop("id", None)
            await self._sb_patch("alerts", {"id": alert.id}, row)
            return alert

        row = self._alert_to_row(alert, bool_native=False)
        with self._conn() as conn:
            conn.execute(
                """
                update alerts set
                    status = ?, escalation_level = ?, next_escalation_at = ?,
                    accepted_by_name = ?, accepted_by_role = ?, accepted_at = ?,
                    resolved_by_name = ?, resolved_by_role = ?, resolved_at = ?,
                    notifications_json = ?
                where id = ?
                """,
                (
                    row["status"], row["escalation_level"], row["next_escalation_at"],
                    row["accepted_by_name"], row["accepted_by_role"], row["accepted_at"],
                    row["resolved_by_name"], row["resolved_by_role"], row["resolved_at"],
                    row["notifications_json"], alert.id,
                ),
            )
            conn.commit()
        return alert

    async def upsert_pendant(self, pendant: PendantDevice) -> PendantDevice:
        if self.mode == "supabase":
            payload = {
                "elder_id": pendant.elder_id,
                "is_online": pendant.is_online,
                "last_seen_at": pendant.last_seen_at,
                "last_message_type": pendant.last_message_type,
                "last_message_at": pendant.last_message_at,
                "last_payload_json": json.dumps(pendant.last_payload) if pendant.last_payload is not None else None,
                "battery_voltage": pendant.battery_voltage,
            }
            existing = await self._sb_get("pendant_devices", {"device_id": f"eq.{pendant.device_id}"})
            if existing:
                await self._sb_patch("pendant_devices", {"device_id": pendant.device_id}, payload)
            else:
                await self._sb_insert("pendant_devices", {"device_id": pendant.device_id, **payload})
            return pendant

        with self._conn() as conn:
            conn.execute(
                """
                insert into pendant_devices (
                    device_id, elder_id, is_online, last_seen_at,
                    last_message_type, last_message_at, last_payload_json, battery_voltage
                ) values (?, ?, ?, ?, ?, ?, ?, ?)
                on conflict(device_id) do update set
                    is_online = excluded.is_online,
                    last_seen_at = excluded.last_seen_at,
                    last_message_type = excluded.last_message_type,
                    last_message_at = excluded.last_message_at,
                    last_payload_json = excluded.last_payload_json,
                    battery_voltage = excluded.battery_voltage
                """,
                (
                    pendant.device_id, pendant.elder_id, int(pendant.is_online),
                    pendant.last_seen_at, pendant.last_message_type, pendant.last_message_at,
                    json.dumps(pendant.last_payload) if pendant.last_payload is not None else None,
                    pendant.battery_voltage,
                ),
            )
            conn.commit()
        return pendant

    async def insert_pendant_event(self, event: PendantEventRecord) -> PendantEventRecord:
        if self.mode == "supabase":
            await self._sb_insert(
                "pendant_events",
                {
                    "id": event.id,
                    "device_id": event.device_id,
                    "dedup_key": event.dedup_key,
                    "event_type": event.event_type,
                    "is_test": event.is_test,
                    "battery_voltage": event.battery_voltage,
                    "raw_payload_json": json.dumps(event.raw_payload),
                    "created_at": event.created_at,
                },
            )
            return event

        with self._conn() as conn:
            conn.execute(
                "insert into pendant_events values (?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    event.id, event.device_id, event.dedup_key, event.event_type,
                    int(event.is_test), event.battery_voltage,
                    json.dumps(event.raw_payload), event.created_at,
                ),
            )
            conn.commit()
        return event

    async def reset_demo_data(self) -> None:
        if self.mode == "supabase":
            await self._sb_delete_all("pendant_events", "id")
            await self._sb_delete_all("pendant_devices", "device_id")
            await self._sb_delete_all("alerts", "id")
            await self._sb_delete_all("checkins", "id")
            await self._sb_delete_all("medicines", "id")
            await self._sb_delete_all("elders", "id")

            await self._sb_insert("elders", default_elder().model_dump())
            for m in default_medicines():
                await self._sb_insert("medicines", m.model_dump())
            for c in default_checkins():
                await self._sb_insert("checkins", c.model_dump())
            for a in default_alerts():
                await self._sb_insert("alerts", self._alert_to_row(a, bool_native=True))
            p = default_pendant()
            await self._sb_insert(
                "pendant_devices",
                {
                    "device_id": p.device_id,
                    "elder_id": p.elder_id,
                    "is_online": p.is_online,
                    "last_seen_at": p.last_seen_at,
                    "last_message_type": p.last_message_type,
                    "last_message_at": p.last_message_at,
                    "last_payload_json": None,
                    "battery_voltage": p.battery_voltage,
                },
            )
            return

        with self._conn() as conn:
            self._seed_sqlite(conn)

    # ------------------------------------------------------------------ #
    # Row serialization helpers
    # ------------------------------------------------------------------ #
    def _alert_to_row(self, alert: AlertRecord, bool_native: bool) -> dict[str, Any]:
        return {
            "id": alert.id,
            "elder_id": alert.elder_id,
            "trigger_type": alert.trigger_type,
            "is_test": alert.is_test if bool_native else int(alert.is_test),
            "status": alert.status,
            "escalation_level": alert.escalation_level,
            "next_escalation_at": alert.next_escalation_at,
            "accepted_by_name": alert.accepted_by_name,
            "accepted_by_role": alert.accepted_by_role,
            "accepted_at": alert.accepted_at,
            "resolved_by_name": alert.resolved_by_name,
            "resolved_by_role": alert.resolved_by_role,
            "resolved_at": alert.resolved_at,
            "notifications_json": json.dumps([n.model_dump() for n in alert.notifications]),
            "created_at": alert.created_at,
        }

    def _row_to_alert(self, row: dict[str, Any]) -> AlertRecord:
        raw_notifs = row.get("notifications_json") or "[]"
        if isinstance(raw_notifs, str):
            notifs_data = json.loads(raw_notifs)
        else:
            notifs_data = raw_notifs
        return AlertRecord(
            id=row["id"],
            elder_id=row["elder_id"],
            trigger_type=row["trigger_type"],
            is_test=bool(row.get("is_test", False)),
            status=row["status"],
            escalation_level=int(row.get("escalation_level", 1)),
            next_escalation_at=row.get("next_escalation_at"),
            accepted_by_name=row.get("accepted_by_name"),
            accepted_by_role=row.get("accepted_by_role"),
            accepted_at=row.get("accepted_at"),
            resolved_by_name=row.get("resolved_by_name"),
            resolved_by_role=row.get("resolved_by_role"),
            resolved_at=row.get("resolved_at"),
            notifications=[SimulatedNotification(**n) for n in notifs_data],
            created_at=row["created_at"],
        )

    def _row_to_pendant(self, row: dict[str, Any]) -> PendantDevice:
        raw_payload = row.get("last_payload_json")
        payload = json.loads(raw_payload) if isinstance(raw_payload, str) and raw_payload else raw_payload
        return PendantDevice(
            device_id=row["device_id"],
            elder_id=row["elder_id"],
            is_online=bool(row.get("is_online", False)),
            last_seen_at=row.get("last_seen_at"),
            last_message_type=row.get("last_message_type"),
            last_message_at=row.get("last_message_at"),
            last_payload=payload,
            battery_voltage=row.get("battery_voltage"),
        )

    def _row_to_pendant_event(self, row: dict[str, Any]) -> PendantEventRecord:
        raw_payload = row.get("raw_payload_json") or "{}"
        payload = json.loads(raw_payload) if isinstance(raw_payload, str) else raw_payload
        return PendantEventRecord(
            id=row["id"],
            device_id=row["device_id"],
            dedup_key=row["dedup_key"],
            event_type=row["event_type"],
            is_test=bool(row.get("is_test", False)),
            battery_voltage=row.get("battery_voltage"),
            raw_payload=payload,
            created_at=row["created_at"],
        )


store = DemoStore()
