-- SevaSathi Demo Schema for Supabase (PostgreSQL)
-- Run this in Supabase SQL Editor if connecting to a Supabase project.
-- Without Supabase credentials, the FastAPI backend automatically uses local SQLite.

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
  elder_id text not null references elders(id) on delete cascade,
  name text not null,
  dosage text not null,
  instruction text not null,
  scheduled_time text not null,
  status text not null default 'upcoming',
  reported_by text,
  taken_at text,
  snoozed_until text,
  due_at text
);

create table if not exists checkins (
  id text primary key,
  elder_id text not null references elders(id) on delete cascade,
  status text not null,
  source text not null,
  note text,
  created_at text not null
);

create table if not exists alerts (
  id text primary key,
  elder_id text not null references elders(id) on delete cascade,
  trigger_type text not null,
  is_test boolean not null default false,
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
  elder_id text not null references elders(id) on delete cascade,
  is_online boolean not null default false,
  last_seen_at text,
  last_message_type text,
  last_message_at text,
  last_payload_json text,
  battery_voltage double precision,
  device_key_hash text
);

create table if not exists pendant_events (
  id text primary key,
  device_id text not null,
  dedup_key text unique not null,
  event_type text not null,
  is_test boolean not null default false,
  battery_voltage double precision,
  raw_payload_json text not null,
  created_at text not null
);

create index if not exists idx_alerts_elder_created on alerts(elder_id, created_at desc);
create index if not exists idx_checkins_elder_created on checkins(elder_id, created_at desc);
create index if not exists idx_pendant_events_device_created on pendant_events(device_id, created_at desc);

alter table elders enable row level security;
alter table medicines enable row level security;
alter table checkins enable row level security;
alter table alerts enable row level security;
alter table pendant_devices enable row level security;
alter table pendant_events enable row level security;

create policy "authenticated_read_elders" on elders for select to authenticated using (true);
create policy "authenticated_read_medicines" on medicines for select to authenticated using (true);
create policy "authenticated_read_checkins" on checkins for select to authenticated using (true);
create policy "authenticated_read_alerts" on alerts for select to authenticated using (true);
create policy "authenticated_read_pendant_devices" on pendant_devices for select to authenticated using (true);
create policy "authenticated_read_pendant_events" on pendant_events for select to authenticated using (true);
