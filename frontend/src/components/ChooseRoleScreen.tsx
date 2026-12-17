import { HeartPulse, ShieldAlert, Stethoscope, UserRound, Users } from "lucide-react";
import type { Role } from "../types";

interface Props {
  onSelectRole: (role: Role) => void;
  backendMode?: "supabase" | "sqlite_demo";
  demoMode?: boolean;
  connected: boolean;
}

export function ChooseRoleScreen({ onSelectRole, backendMode, demoMode = true, connected }: Props) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-4xl">
        <div className="text-center mb-6 sm:mb-10">
          <img
            src="/assets/logo.svg"
            alt="SevaSathi"
            className="w-14 h-14 mx-auto mb-4 rounded-2xl shadow-sm"
          />
          <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-sm font-semibold mb-4">
            <HeartPulse className="w-4 h-4" />
            <span>{demoMode ? "SevaSathi Prototype Demo" : "SevaSathi Care Network"}</span>
            <span className="text-teal-500">•</span>
            <span className={connected ? "text-emerald-700" : "text-amber-700"}>
              {connected ? "Live Sync Ready" : "Connecting..."}
            </span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 mb-3">
            Choose role
          </h1>
          <p className="text-lg text-slate-600 max-w-2xl mx-auto">
            No passwords required for this demo. Open different roles in separate browser tabs to watch alerts, medicine reminders, and pendant events update live.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <button
            onClick={() => onSelectRole("elder")}
            className="group text-left bg-white rounded-2xl border-2 border-slate-200 hover:border-rose-500 hover:shadow-lg transition-all p-7 flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="w-14 h-14 rounded-2xl bg-rose-100 text-rose-700 flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">
                <UserRound className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">Elder</h2>
              <p className="text-slate-600 text-base leading-relaxed">
                Full-screen bedside unit with large HELP &amp; I AM FINE buttons, spoken medicine reminders, and English / Hindi / Bengali switch.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-rose-700 font-semibold">
              <span>Open Bedside Unit</span>
              <span aria-hidden="true">→</span>
            </div>
          </button>

          <button
            onClick={() => onSelectRole("family")}
            className="group text-left bg-white rounded-2xl border-2 border-slate-200 hover:border-blue-600 hover:shadow-lg transition-all p-7 flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="w-14 h-14 rounded-2xl bg-blue-100 text-blue-700 flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">
                <Users className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">Family</h2>
              <p className="text-slate-600 text-base leading-relaxed">
                Active alerts with Accept &amp; Resolve, elder profile, daily check-in, medicine schedule, alert history, and live pendant panel.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-blue-700 font-semibold">
              <span>Open Family Dashboard</span>
              <span aria-hidden="true">→</span>
            </div>
          </button>

          <button
            onClick={() => onSelectRole("doctor")}
            className="group text-left bg-white rounded-2xl border-2 border-slate-200 hover:border-teal-600 hover:shadow-lg transition-all p-7 flex flex-col justify-between cursor-pointer"
          >
            <div>
              <div className="w-14 h-14 rounded-2xl bg-teal-100 text-teal-700 flex items-center justify-center mb-5 group-hover:scale-105 transition-transform">
                <Stethoscope className="w-8 h-8" />
              </div>
              <h2 className="text-2xl font-bold text-slate-900 mb-2">Doctor / Care Partner</h2>
              <p className="text-slate-600 text-base leading-relaxed">
                Elder clinical summary, medicines, check-ins, escalated alerts with Accept &amp; Resolve (as Doctor or ASHA Care Partner), and history.
              </p>
            </div>
            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-teal-700 font-semibold">
              <span>Open Care Dashboard</span>
              <span aria-hidden="true">→</span>
            </div>
          </button>
        </div>

        <div className="mt-8 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-xs">
          <div className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-3">
            How SevaSathi Works
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50/70 border border-rose-100">
              <span className="w-6 h-6 rounded-full bg-rose-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                1
              </span>
              <div>
                <div className="font-bold text-slate-900">Elder Signals</div>
                <div className="text-xs text-slate-600">Tap HELP, I AM FINE, or wearable fall alert</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-blue-50/70 border border-blue-100">
              <span className="w-6 h-6 rounded-full bg-blue-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                2
              </span>
              <div>
                <div className="font-bold text-slate-900">Family Responds</div>
                <div className="text-xs text-slate-600">Accepts alert; Elder sees &quot;Help is coming&quot;</div>
              </div>
            </div>
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-teal-50/70 border border-teal-100">
              <span className="w-6 h-6 rounded-full bg-teal-600 text-white text-xs font-extrabold flex items-center justify-center shrink-0">
                3
              </span>
              <div>
                <div className="font-bold text-slate-900">Auto-Escalation</div>
                <div className="text-xs text-slate-600">ASHA Care Partner &amp; Doctor alerted if missed</div>
              </div>
            </div>
          </div>
        </div>

        {demoMode && (
          <div className="mt-4 bg-amber-50 border border-amber-200 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-sm text-amber-900">
            <div className="flex items-center gap-2.5">
              <ShieldAlert className="w-5 h-5 text-amber-700 shrink-0" />
              <span>
                <strong>Sample Data Only:</strong> Prototype demo (Kamala Devi, Budbud pilot profile). Notifications are simulated; in a real emergency always call 108 / 112.
              </span>
            </div>
            <span className="shrink-0 font-mono text-xs px-2.5 py-1 rounded bg-white border border-amber-200 text-amber-800">
              Store: {backendMode === "supabase" ? "Supabase" : "Local SQLite Demo"}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
