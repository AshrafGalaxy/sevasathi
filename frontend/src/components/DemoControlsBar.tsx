import { Activity, Bell, HeartPulse, Pill, RotateCcw, Sparkles } from "lucide-react";
import { useState } from "react";
import { resetDemoData, simulatePendantFall, triggerMedicineReminderNow } from "../api";
import { requestBrowserNotifications } from "../notifications";
import type { Role } from "../types";

interface Props {
  title: string;
  subtitle: string;
  currentRole: Role;
  connected: boolean;
  demoMode?: boolean;
  onSwitchRole: (role: Role) => void;
}

export function DemoControlsBar({
  title,
  subtitle,
  currentRole,
  connected,
  demoMode = true,
  onSwitchRole,
}: Props) {
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notifPermission, setNotifPermission] = useState<string>(() =>
    typeof window !== "undefined" && "Notification" in window ? window.Notification.permission : "unsupported"
  );

  async function handleEnableNotifications() {
    const result = await requestBrowserNotifications();
    setNotifPermission(result);
  }

  async function runAction(key: string, fn: () => Promise<unknown>) {
    setBusyAction(key);
    try {
      await fn();
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <header className="bg-white/90 backdrop-blur-md border-b border-slate-200/80 sticky top-0 z-30 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-col gap-3">
        {/* Top row: Brand + Role Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-teal-600 to-emerald-600 text-white flex items-center justify-center shadow-sm">
              <HeartPulse className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-lg sm:text-xl font-black tracking-tight text-slate-900">
                  {title}
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full border ${
                    connected
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      connected ? "bg-emerald-500 animate-pulse" : "bg-amber-500"
                    }`}
                  />
                  {connected ? "Live Sync" : "Reconnecting"}
                </span>
              </div>
              <p className="text-xs font-medium text-slate-500">{subtitle}</p>
            </div>
          </div>

          {/* Segmented Role Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {notifPermission === "default" && (
              <button
                type="button"
                onClick={handleEnableNotifications}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 border border-teal-200 text-xs font-bold cursor-pointer"
              >
                <Bell className="w-3.5 h-3.5" />
                Enable Alerts
              </button>
            )}
            <div className="flex flex-wrap items-center gap-1 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {(
              [
                { id: "elder", label: "Elder Unit" },
                { id: "family", label: "Family" },
                { id: "doctor", label: "Doctor / Care" },
              ] as { id: Role; label: string }[]
            ).map((tab) => (
              <button
                key={tab.id}
                onClick={() => onSwitchRole(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  currentRole === tab.id
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
            <button
              onClick={() => onSwitchRole("choose")}
              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-900 cursor-pointer"
            >
              All Roles
            </button>
            </div>
          </div>
        </div>

        {/* Bottom slim Demo Controls strip */}
        {demoMode && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500">
              <Sparkles className="w-3.5 h-3.5 text-teal-600" />
              <span>Demo Controls</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => runAction("med", triggerMedicineReminderNow)}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Pill className="w-3.5 h-3.5 text-amber-600" />
                Trigger Medicine Reminder
              </button>

              <button
                onClick={() => runAction("fall", simulatePendantFall)}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-900 border border-rose-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                <Activity className="w-3.5 h-3.5 text-rose-600" />
                Simulate Fall (TEST)
              </button>

              <button
                onClick={() => runAction("reset", resetDemoData)}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 text-xs font-bold transition-colors cursor-pointer disabled:opacity-60"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Demo
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
}
