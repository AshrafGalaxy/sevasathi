import {
  AlertTriangle,
  CheckCircle2,
  HeartHandshake,
  MapPin,
  Phone,
  Pill,
  ShieldCheck,
  Stethoscope,
  Users,
  Wifi,
  WifiOff,
} from "lucide-react";
import { useDashboardAlertNotifier } from "../notifications";
import type { DemoStateResponse, Role } from "../types";
import { AdherenceRing } from "./AdherenceRing";
import { AlertsSection } from "./AlertsSection";
import { CareTrendChart } from "./CareTrendChart";
import { DemoControlsBar } from "./DemoControlsBar";
import { PendantPanel } from "./PendantPanel";

interface Props {
  state: DemoStateResponse;
  connected: boolean;
  onSwitchRole: (role: Role) => void;
}

function formatDateTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function pillColorDot(name: string): string {
  const lower = name.toLowerCase();
  if (lower.includes("yellow")) return "bg-amber-400 border-amber-500";
  if (lower.includes("blue")) return "bg-sky-500 border-sky-600";
  return "bg-white border-slate-400";
}

export function FamilyDashboard({ state, connected, onSwitchRole }: Props) {
  const { elder, medicines, checkins, alerts, pendant, pendant_events } = state;
  useDashboardAlertNotifier(alerts, elder.name);
  const lastCheckin = checkins[0] ?? null;
  const activeCount = alerts.filter((a) => a.status !== "Resolved" && a.status !== "Cancelled").length;
  const takenCount = medicines.filter((m) => m.status === "taken").length;
  const missedCount = medicines.filter((m) => m.status === "missed").length;

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900">
      <DemoControlsBar
        title="Family Dashboard"
        subtitle={`${elder.family_name} • ${elder.family_relation}`}
        currentRole="family"
        connected={connected}
        demoMode={state.demo_mode ?? true}
        onSwitchRole={onSwitchRole}
      />

      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6">
        {/* Top Visual KPI Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div
            className={`rounded-2xl p-4 border shadow-xs flex items-center gap-3.5 ${
              activeCount > 0
                ? "bg-rose-600 text-white border-rose-700"
                : "bg-white text-slate-900 border-slate-200/90"
            }`}
          >
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                activeCount > 0 ? "bg-white/20 text-white" : "bg-emerald-100 text-emerald-700"
              }`}
            >
              {activeCount > 0 ? <AlertTriangle className="w-6 h-6" /> : <ShieldCheck className="w-6 h-6" />}
            </div>
            <div>
              <div className={`text-xs font-bold ${activeCount > 0 ? "text-rose-100" : "text-slate-500"}`}>
                Active Alerts
              </div>
              <div className="text-2xl font-black">{activeCount > 0 ? activeCount : "All Clear"}</div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex items-center gap-3.5">
            <AdherenceRing taken={takenCount} missed={missedCount} total={medicines.length} />
            <div>
              <div className="text-xs font-bold text-slate-500">Medicines</div>
              <div className="text-xl font-black text-slate-900">
                {takenCount}/{medicines.length} Taken
              </div>
              {missedCount > 0 && (
                <div className="text-[11px] font-bold text-rose-600">{missedCount} missed</div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                lastCheckin?.status === "not_well"
                  ? "bg-amber-100 text-amber-700"
                  : "bg-emerald-100 text-emerald-700"
              }`}
            >
              <HeartHandshake className="w-6 h-6" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-slate-500">Last Check-in</div>
              <div className="text-lg font-black text-slate-900 truncate">
                {lastCheckin ? (lastCheckin.status === "well" ? "All Well" : "Not Well") : "Pending"}
              </div>
              {lastCheckin && (
                <div className="text-[11px] text-slate-500 truncate">{formatDateTime(lastCheckin.created_at)}</div>
              )}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 ${
                pendant.is_online ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-500"
              }`}
            >
              {pendant.is_online ? <Wifi className="w-6 h-6" /> : <WifiOff className="w-6 h-6" />}
            </div>
            <div>
              <div className="text-xs font-bold text-slate-500">Pendant</div>
              <div className="text-lg font-black text-slate-900">
                {pendant.is_online ? "Online" : "Offline"}
              </div>
              {pendant.battery_voltage !== null && pendant.battery_voltage !== undefined && (
                <div className="text-[11px] font-bold text-emerald-700">
                  {pendant.battery_voltage.toFixed(2)} V
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 1. Active Alerts & History */}
        <AlertsSection
          alerts={alerts}
          actorName={elder.family_name}
          actorRole="Family"
          escalationSeconds={state.escalation_step_seconds}
        />

        {/* 2. Elder Profile + Check-ins + Medicines */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Elder Profile + Care Circle */}
          <section className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center gap-3.5">
                <img
                  src="/assets/elder-avatar.svg"
                  alt={elder.name}
                  className="w-14 h-14 rounded-2xl border border-slate-200 shadow-xs shrink-0 object-cover"
                />
                <div>
                  <h2 className="text-lg font-black text-slate-900">
                    {elder.name}, {elder.age}
                  </h2>
                  <div className="text-xs font-medium text-slate-500 flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>
                      {elder.village}, {elder.district}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <a
                  href={`tel:${elder.phone.replace(/\s+/g, "")}`}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 text-blue-800 border border-blue-200 text-xs font-bold"
                >
                  <Phone className="w-3.5 h-3.5" />
                  {elder.phone}
                </a>
                <span className="inline-flex items-center px-3 py-1.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-semibold">
                  {elder.living_situation}
                </span>
              </div>
            </div>

            {/* Care Circle mini cards */}
            <div className="space-y-2 pt-3 border-t border-slate-100">
              <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                Care Circle
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-teal-700">
                    <Users className="w-3.5 h-3.5" />
                    Care Partner
                  </div>
                  <div className="text-xs font-extrabold text-slate-900 mt-0.5 truncate">
                    {elder.care_partner_name}
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold text-indigo-700">
                    <Stethoscope className="w-3.5 h-3.5" />
                    Doctor
                  </div>
                  <div className="text-xs font-extrabold text-slate-900 mt-0.5 truncate">
                    {elder.doctor_name}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Medicine Schedule & Visual Status */}
          <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Pill className="w-5 h-5 text-amber-600" />
                <h2 className="text-base font-extrabold text-slate-900">Medicines Today</h2>
              </div>
              <span className="text-xs font-bold text-slate-500">
                {takenCount} of {medicines.length} taken
              </span>
            </div>

            <div className="space-y-2.5">
              {medicines.map((med) => (
                <div
                  key={med.id}
                  className="p-3.5 rounded-2xl border border-slate-200/80 bg-slate-50/60 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className={`w-4 h-4 rounded-full border-2 shrink-0 ${pillColorDot(med.name)}`} />
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 truncate">{med.name}</div>
                      <div className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5 mt-0.5">
                        <span className="font-bold text-slate-700">{med.scheduled_time}</span>
                        {med.taken_at && (
                          <span className={med.status === "missed" ? "text-rose-700 font-semibold" : "text-emerald-700 font-semibold"}>
                            • {med.status === "missed" ? "Missed" : "Taken"} ({formatDateTime(med.taken_at)})
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-extrabold uppercase ${
                      med.status === "taken"
                        ? "bg-emerald-100 text-emerald-800"
                        : med.status === "missed"
                        ? "bg-rose-100 text-rose-800"
                        : med.status === "due"
                        ? "bg-amber-200 text-amber-950 animate-pulse"
                        : med.status === "snoozed"
                        ? "bg-blue-100 text-blue-800"
                        : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {med.status}
                  </span>
                </div>
              ))}
            </div>
          </section>

          {/* Daily Check-ins */}
          <section className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <HeartHandshake className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-extrabold text-slate-900">Check-ins</h2>
            </div>

            {lastCheckin ? (
              <div
                className={`p-4 rounded-2xl border flex items-center gap-3 ${
                  lastCheckin.status === "well"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-950"
                    : "bg-amber-50 border-amber-300 text-amber-950"
                }`}
              >
                <CheckCircle2 className="w-7 h-7 shrink-0" />
                <div>
                  <div className="text-base font-black">
                    {lastCheckin.status === "well" ? "I am well" : "Not well"}
                  </div>
                  <div className="text-[11px] opacity-80">{formatDateTime(lastCheckin.created_at)}</div>
                </div>
              </div>
            ) : (
              <p className="text-sm text-slate-500">No check-ins yet.</p>
            )}

            <div className="space-y-2">
              {checkins.slice(0, 4).map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 text-xs"
                >
                  <span
                    className={`font-bold ${
                      c.status === "well" ? "text-emerald-700" : "text-amber-700"
                    }`}
                  >
                    {c.status === "well" ? "All well" : "Not well"}
                  </span>
                  <span className="text-slate-500">{formatDateTime(c.created_at)}</span>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* 3. Care & Adherence Trend */}
        <CareTrendChart medicines={medicines} checkins={checkins} alerts={alerts} />

        {/* 4. Pendant Panel */}
        <PendantPanel
          pendant={pendant}
          events={pendant_events}
          offlineSeconds={state.pendant_offline_seconds}
          demoMode={state.demo_mode ?? true}
        />
      </main>
    </div>
  );
}
