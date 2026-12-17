import { Activity, CheckCircle2, HeartHandshake, Pill } from "lucide-react";
import type { AlertRecord, CheckinRecord, MedicineItem } from "../types";

interface Props {
  medicines: MedicineItem[];
  checkins: CheckinRecord[];
  alerts: AlertRecord[];
}

export function CareTrendChart({ medicines, checkins, alerts }: Props) {
  const totalMeds = medicines.length || 1;
  const taken = medicines.filter((m) => m.status === "taken").length;
  const due = medicines.filter((m) => m.status === "due" || m.status === "snoozed").length;
  const missed = medicines.filter((m) => m.status === "missed").length;
  const upcoming = Math.max(0, medicines.length - taken - due - missed);

  const pct = (n: number) => Math.round((n / totalMeds) * 100);
  const wellCheckins = checkins.filter((c) => c.status === "well").length;
  const resolvedAlerts = alerts.filter((a) => a.status === "Resolved").length;

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Activity className="w-5 h-5 text-teal-600" />
          <h2 className="text-base font-extrabold text-slate-900">Care &amp; Adherence Overview</h2>
        </div>
        <span className="text-xs font-bold text-slate-500">
          {pct(taken)}% doses taken today
        </span>
      </div>

      {/* Stacked Adherence Bar */}
      <div className="space-y-2">
        <div className="h-4 w-full rounded-full bg-slate-100 overflow-hidden flex border border-slate-200/80">
          {taken > 0 && (
            <div
              className="bg-emerald-500 h-full transition-all"
              style={{ width: `${pct(taken)}%` }}
              title={`Taken: ${taken}`}
            />
          )}
          {due > 0 && (
            <div
              className="bg-amber-400 h-full transition-all"
              style={{ width: `${pct(due)}%` }}
              title={`Due/Snoozed: ${due}`}
            />
          )}
          {missed > 0 && (
            <div
              className="bg-rose-500 h-full transition-all"
              style={{ width: `${pct(missed)}%` }}
              title={`Missed: ${missed}`}
            />
          )}
          {upcoming > 0 && (
            <div
              className="bg-slate-300 h-full transition-all"
              style={{ width: `${pct(upcoming)}%` }}
              title={`Upcoming: ${upcoming}`}
            />
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
            Taken ({taken})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
            Due/Snoozed ({due})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500" />
            Missed ({missed})
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-300" />
            Upcoming ({upcoming})
          </span>
        </div>
      </div>

      {/* Quick Activity Pills */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-100">
        <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
          <Pill className="w-4 h-4 text-emerald-600 shrink-0" />
          <div className="text-xs">
            <div className="font-bold text-slate-900">
              {taken} / {medicines.length} Doses
            </div>
            <div className="text-slate-500">Confirmed today</div>
          </div>
        </div>
        <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
          <HeartHandshake className="w-4 h-4 text-teal-600 shrink-0" />
          <div className="text-xs">
            <div className="font-bold text-slate-900">
              {wellCheckins} / {checkins.length} Check-ins
            </div>
            <div className="text-slate-500">Reported all well</div>
          </div>
        </div>
        <div className="flex items-center gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/80">
          <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
          <div className="text-xs">
            <div className="font-bold text-slate-900">
              {resolvedAlerts} / {alerts.length} Alerts
            </div>
            <div className="text-slate-500">Resolved to closure</div>
          </div>
        </div>
      </div>
    </section>
  );
}
