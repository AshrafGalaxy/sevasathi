import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  HeartHandshake,
  MapPin,
  Pill,
  ShieldCheck,
  Stethoscope,
  UserCheck,
} from "lucide-react";
import { useDashboardAlertNotifier } from "../notifications";
import type { DemoStateResponse, Role } from "../types";
import { AdherenceRing } from "./AdherenceRing";
import { AlertsSection } from "./AlertsSection";
import { CareTrendChart } from "./CareTrendChart";
import { DemoControlsBar } from "./DemoControlsBar";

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

export function DoctorDashboard({ state, connected, onSwitchRole }: Props) {
  const [responderMode, setResponderMode] = useState<"Doctor" | "Care Partner">("Doctor");
  const { elder, medicines, checkins, alerts } = state;
  useDashboardAlertNotifier(alerts, elder.name);

  const actorName = responderMode === "Doctor" ? elder.doctor_name : elder.care_partner_name;
  const activeCount = alerts.filter((a) => a.status !== "Resolved" && a.status !== "Cancelled").length;
  const takenCount = medicines.filter((m) => m.status === "taken").length;
  const missedCount = medicines.filter((m) => m.status === "missed").length;
  const lastCheckin = checkins[0] ?? null;

  return (
    <div className="min-h-screen bg-slate-100/70 text-slate-900">
      <DemoControlsBar
        title="Doctor / Care Partner"
        subtitle={`${actorName} • ${responderMode === "Doctor" ? elder.doctor_clinic : elder.care_partner_role}`}
        currentRole="doctor"
        connected={connected}
        demoMode={state.demo_mode ?? true}
        onSwitchRole={onSwitchRole}
      />

      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 sm:space-y-6">
        {/* Identity Switcher + KPI Strip */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 sm:gap-4">
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 p-4 shadow-xs flex flex-col justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
              <UserCheck className="w-4 h-4 text-teal-600" />
              <span>Active Responder</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setResponderMode("Care Partner")}
                className={`px-3 py-2.5 rounded-xl text-xs font-extrabold border text-left transition-all cursor-pointer ${
                  responderMode === "Care Partner"
                    ? "bg-teal-700 text-white border-teal-700 shadow-xs"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <div>Care Partner</div>
                <div className={`text-[11px] font-medium truncate ${responderMode === "Care Partner" ? "text-teal-100" : "text-slate-500"}`}>
                  {elder.care_partner_name}
                </div>
              </button>
              <button
                onClick={() => setResponderMode("Doctor")}
                className={`px-3 py-2.5 rounded-xl text-xs font-extrabold border text-left transition-all cursor-pointer ${
                  responderMode === "Doctor"
                    ? "bg-teal-700 text-white border-teal-700 shadow-xs"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                }`}
              >
                <div>Doctor / PHC</div>
                <div className={`text-[11px] font-medium truncate ${responderMode === "Doctor" ? "text-teal-100" : "text-slate-500"}`}>
                  {elder.doctor_name}
                </div>
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
            <div
              className={`rounded-2xl p-4 border shadow-xs flex items-center gap-3 ${
                activeCount > 0 ? "bg-rose-600 text-white border-rose-700" : "bg-white border-slate-200/90"
              }`}
            >
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  activeCount > 0 ? "bg-white/20" : "bg-emerald-100 text-emerald-700"
                }`}
              >
                {activeCount > 0 ? <AlertTriangle className="w-5 h-5" /> : <ShieldCheck className="w-5 h-5" />}
              </div>
              <div>
                <div className={`text-[11px] font-bold ${activeCount > 0 ? "text-rose-100" : "text-slate-500"}`}>
                  Alerts
                </div>
                <div className="text-xl font-black">{activeCount > 0 ? activeCount : "Clear"}</div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex items-center gap-3">
              <AdherenceRing taken={takenCount} missed={missedCount} total={medicines.length} />
              <div>
                <div className="text-[11px] font-bold text-slate-500">Adherence</div>
                <div className="text-lg font-black text-slate-900">
                  {takenCount}/{medicines.length}
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl p-4 border border-slate-200/90 shadow-xs flex items-center gap-3">
              <div
                className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                  lastCheckin?.status === "not_well"
                    ? "bg-amber-100 text-amber-700"
                    : "bg-emerald-100 text-emerald-700"
                }`}
              >
                <HeartHandshake className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-500">Check-in</div>
                <div className="text-base font-black text-slate-900 truncate">
                  {lastCheckin ? (lastCheckin.status === "well" ? "Well" : "Not Well") : "Pending"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Alerts with Accept & Resolve + History */}
        <AlertsSection
          alerts={alerts}
          actorName={actorName}
          actorRole={responderMode}
          escalationSeconds={state.escalation_step_seconds}
        />

        <CareTrendChart medicines={medicines} checkins={checkins} alerts={alerts} />

        {/* Elder Details, Medicines, Check-ins */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Elder Details */}
          <section className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-teal-600" />
                <h2 className="text-base font-extrabold text-slate-900">Patient Summary</h2>
              </div>
              <span className="font-mono text-[11px] font-bold text-teal-800 bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full">
                {elder.care_token_id}
              </span>
            </div>

            <div className="flex items-center gap-3">
              <img
                src="/assets/elder-avatar.svg"
                alt={elder.name}
                className="w-12 h-12 rounded-2xl border border-slate-200 shrink-0 object-cover"
              />
              <div>
                <div className="text-base font-black text-slate-900">
                  {elder.name} • {elder.age} yrs
                </div>
                <div className="text-xs text-slate-500 flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5" />
                  <span>
                    {elder.village}, {elder.district}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  Conditions
                </div>
                <div className="text-xs font-bold text-slate-800 mt-0.5">{elder.conditions}</div>
              </div>
              <div className="p-3 rounded-xl bg-teal-50/60 border border-teal-200/80">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-teal-700 flex items-center gap-1">
                  <ClipboardCheck className="w-3.5 h-3.5" />
                  Care Plan
                </div>
                <div className="text-xs text-slate-700 mt-0.5">{elder.discharge_note}</div>
              </div>
            </div>
          </section>

          {/* Medicines */}
          <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Pill className="w-5 h-5 text-amber-600" />
                <h2 className="text-base font-extrabold text-slate-900">Medication Schedule</h2>
              </div>
              <span className="text-xs font-bold text-slate-500">
                {takenCount}/{medicines.length} taken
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
                      <div className="text-xs text-slate-500 mt-0.5">
                        <span className="font-bold text-slate-700">{med.scheduled_time}</span> • {med.dosage}
                        {med.taken_at && (
                          <span
                            className={`ml-1.5 font-semibold ${
                              med.status === "missed" ? "text-rose-700" : "text-emerald-700"
                            }`}
                          >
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
                        ? "bg-amber-200 text-amber-950"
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

          {/* Check-ins */}
          <section className="lg:col-span-3 bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <HeartHandshake className="w-5 h-5 text-emerald-600" />
              <h2 className="text-base font-extrabold text-slate-900">Check-ins</h2>
            </div>

            {checkins.length === 0 ? (
              <div className="text-sm text-slate-500">No check-ins recorded yet.</div>
            ) : (
              <div className="space-y-2.5">
                {checkins.slice(0, 6).map((c) => (
                  <div
                    key={c.id}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2">
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          c.status === "well" ? "text-emerald-600" : "text-amber-600"
                        }`}
                      />
                      <span className="text-xs font-extrabold text-slate-800">
                        {c.status === "well" ? "Well" : "Not Well"}
                      </span>
                    </div>
                    <span className="text-[11px] text-slate-500">{formatDateTime(c.created_at)}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
