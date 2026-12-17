import { useEffect, useState } from "react";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  History,
  PhoneCall,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
} from "lucide-react";
import { acceptAlert, resolveAlert } from "../api";
import type { AlertRecord } from "../types";

interface Props {
  alerts: AlertRecord[];
  actorName: string;
  actorRole: "Family" | "Care Partner" | "Doctor";
  escalationSeconds: number;
}

const TRIGGER_LABELS: Record<string, string> = {
  help_button: "HELP Button",
  fall_detected: "Fall Detected",
  pendant_sos: "Pendant SOS",
  not_well_checkin: "Not Well Check-in",
};

function formatTime(iso: string | null): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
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

function secondsRemaining(nextIso: string | null, nowMs: number): number | null {
  if (!nextIso) return null;
  const diff = Math.ceil((new Date(nextIso).getTime() - nowMs) / 1000);
  return Math.max(0, diff);
}

export function AlertsSection({ alerts, actorName, actorRole, escalationSeconds }: Props) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [expandedLogs, setExpandedLogs] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const activeAlerts = alerts.filter((a) => a.status !== "Resolved" && a.status !== "Cancelled");
  const historyAlerts = alerts.filter((a) => a.status === "Resolved" || a.status === "Cancelled");

  async function onAccept(id: string) {
    setBusyId(id);
    setActionError(null);
    try {
      await acceptAlert(id, actorName, actorRole);
    } catch {
      setActionError("Could not accept alert. Please check your connection and try again.");
    } finally {
      setBusyId(null);
    }
  }

  async function onResolve(id: string) {
    setBusyId(id);
    setActionError(null);
    try {
      await resolveAlert(id, actorName, actorRole);
    } catch {
      setActionError("Could not resolve alert. Please check your connection and try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* Active Alerts */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-gradient-to-r from-slate-50 to-white">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                activeAlerts.length > 0 ? "bg-rose-100 text-rose-600" : "bg-emerald-100 text-emerald-600"
              }`}
            >
              {activeAlerts.length > 0 ? (
                <BellRing className="w-5 h-5 animate-pulse" />
              ) : (
                <ShieldCheck className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-extrabold text-slate-900">
                Active Alerts ({activeAlerts.length})
              </h2>
              <p className="text-xs text-slate-500">
                3-level escalation ({escalationSeconds}s simulated timers) • Accepting does not resolve
              </p>
            </div>
          </div>
        </div>

        {actionError && (
          <div
            role="alert"
            className="mx-5 mt-4 px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between gap-2"
          >
            <span>{actionError}</span>
            <button
              type="button"
              onClick={() => setActionError(null)}
              className="underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {activeAlerts.length === 0 ? (
          <div className="p-8 flex flex-col items-center justify-center text-center gap-2">
            <div className="w-12 h-12 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-7 h-7" />
            </div>
            <div className="text-sm font-bold text-slate-800">All quiet — no active alerts</div>
            <div className="text-xs text-slate-500">
              Press HELP on the Elder screen or Simulate Fall to watch live escalation.
            </div>
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {activeAlerts.map((alert) => {
              const countdown = secondsRemaining(alert.next_escalation_at, nowMs);
              const isAccepted = alert.status === "Accepted";
              const timerPct =
                countdown !== null ? Math.min(100, Math.round((countdown / escalationSeconds) * 100)) : 0;
              const logsOpen = !!expandedLogs[alert.id];

              const steps = [
                { lvl: 1, label: "Family", icon: Users },
                { lvl: 2, label: "Care Partner", icon: UserCheck },
                { lvl: 3, label: "Doctor", icon: Stethoscope },
              ];

              return (
                <div
                  key={alert.id}
                  className={`p-5 ${
                    isAccepted
                      ? "bg-gradient-to-r from-emerald-50/70 to-white"
                      : "bg-gradient-to-r from-rose-50/70 to-white"
                  }`}
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div className="space-y-4 flex-1">
                      {/* Header Badges */}
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold ${
                            isAccepted
                              ? "bg-emerald-600 text-white"
                              : alert.status === "Notified"
                              ? "bg-rose-600 text-white"
                              : "bg-amber-500 text-white"
                          }`}
                        >
                          <AlertTriangle className="w-3.5 h-3.5" />
                          {alert.status}
                        </span>

                        {alert.is_test && (
                          <span className="px-2.5 py-1 rounded-full text-xs font-black bg-purple-600 text-white">
                            TEST
                          </span>
                        )}

                        <span className="text-base font-extrabold text-slate-900">
                          {TRIGGER_LABELS[alert.trigger_type] || alert.trigger_type}
                        </span>

                        <span className="text-xs font-medium text-slate-500 flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {formatTime(alert.created_at)}
                        </span>
                      </div>

                      {/* Visual 3-Step Escalation Pipeline */}
                      <div className="bg-white rounded-2xl border border-slate-200/90 p-3.5 space-y-2.5">
                        <div className="grid grid-cols-3 gap-2">
                          {steps.map((step) => {
                            const Icon = step.icon;
                            const isCurrent = alert.escalation_level === step.lvl;
                            const isDone = alert.escalation_level > step.lvl;
                            return (
                              <div
                                key={step.lvl}
                                className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-bold transition-all ${
                                  isCurrent && isAccepted
                                    ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                                    : isCurrent
                                    ? "bg-rose-50 border-rose-300 text-rose-900 shadow-xs"
                                    : isDone
                                    ? "bg-slate-100 border-slate-200 text-slate-700"
                                    : "bg-slate-50/50 border-slate-100 text-slate-400"
                                }`}
                              >
                                <Icon className="w-4 h-4 shrink-0" />
                                <span className="truncate">
                                  {step.lvl}. {step.label}
                                </span>
                              </div>
                            );
                          })}
                        </div>

                        {alert.status === "Notified" && countdown !== null && alert.escalation_level < 3 && (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-bold text-rose-700">
                              <span>
                                Next escalation: {alert.escalation_level === 1 ? "Care Partner" : "Doctor"}
                              </span>
                              <span>{countdown}s</span>
                            </div>
                            <div className="h-1.5 w-full bg-rose-100 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-rose-600 transition-all duration-1000 rounded-full"
                                style={{ width: `${timerPct}%` }}
                              />
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Accepted Status Banner */}
                      {alert.accepted_by_name && (
                        <div className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-emerald-100/80 border border-emerald-300 text-emerald-950 text-xs font-bold">
                          <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                          <span>
                            Accepted by {alert.accepted_by_name} ({alert.accepted_by_role}) at{" "}
                            {formatTime(alert.accepted_at)}
                          </span>
                        </div>
                      )}

                      {/* Compact Simulated Notification Pills */}
                      {alert.notifications.length > 0 && (
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {alert.notifications.map((n, idx) => (
                              <span
                                key={idx}
                                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 border border-slate-200 text-[11px] font-semibold text-slate-700"
                              >
                                <PhoneCall className="w-3 h-3 text-slate-500" />
                                <span className="px-1 rounded bg-white border border-slate-300 text-[9px] font-black text-slate-600">
                                  SIMULATED
                                </span>
                                <span>
                                  {n.target_role} • {formatTime(n.timestamp)}
                                </span>
                              </span>
                            ))}
                            <button
                              onClick={() =>
                                setExpandedLogs((prev) => ({ ...prev, [alert.id]: !prev[alert.id] }))
                              }
                              className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 hover:text-slate-900 px-2 py-1 cursor-pointer"
                            >
                              {logsOpen ? "Hide details" : "Details"}
                              {logsOpen ? (
                                <ChevronUp className="w-3 h-3" />
                              ) : (
                                <ChevronDown className="w-3 h-3" />
                              )}
                            </button>
                          </div>

                          {logsOpen && (
                            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 space-y-1">
                              {alert.notifications.map((n, idx) => (
                                <div key={idx} className="text-xs text-slate-600">
                                  <strong>{n.target_name}:</strong> {n.message}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="flex sm:flex-row lg:flex-col gap-2.5 shrink-0">
                      <button
                        onClick={() => onAccept(alert.id)}
                        disabled={isAccepted || busyId === alert.id}
                        className={`px-5 py-3 rounded-xl text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                          isAccepted
                            ? "bg-emerald-100 text-emerald-800 border border-emerald-300 cursor-default"
                            : "bg-blue-600 hover:bg-blue-700 text-white shadow-sm"
                        }`}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        {isAccepted ? "Accepted" : `Accept (${actorRole})`}
                      </button>

                      <button
                        onClick={() => onResolve(alert.id)}
                        disabled={busyId === alert.id}
                        className="px-5 py-3 rounded-xl text-sm font-extrabold bg-slate-900 hover:bg-slate-800 text-white flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                      >
                        <ShieldCheck className="w-4 h-4" />
                        Resolve
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Alert History */}
      <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-slate-50/60">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-slate-500" />
            <h3 className="text-sm font-extrabold text-slate-900">
              Alert History ({historyAlerts.length})
            </h3>
          </div>
        </div>
        {historyAlerts.length === 0 ? (
          <div className="p-5 text-sm text-slate-500">No resolved alerts yet.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {historyAlerts.map((alert) => (
              <div
                key={alert.id}
                className="px-5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs hover:bg-slate-50/70"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full font-bold bg-slate-100 text-slate-700">
                    {alert.status}
                  </span>
                  {alert.is_test && (
                    <span className="px-2 py-0.5 rounded-full font-black bg-purple-100 text-purple-900">
                      TEST
                    </span>
                  )}
                  <span className="font-bold text-slate-900 text-sm">
                    {TRIGGER_LABELS[alert.trigger_type] || alert.trigger_type}
                  </span>
                  <span className="text-slate-500">{formatDateTime(alert.created_at)}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-slate-600">
                  {alert.accepted_by_name && (
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 font-semibold">
                      Accepted: {alert.accepted_by_name}
                    </span>
                  )}
                  {alert.resolved_by_name && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-semibold">
                      Resolved: {alert.resolved_by_name} ({formatTime(alert.resolved_at)})
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
