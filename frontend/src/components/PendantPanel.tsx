import { useState } from "react";
import { Activity, BatteryCharging, ChevronDown, ChevronUp, Radio, Wifi, WifiOff } from "lucide-react";
import { simulatePendantFall } from "../api";
import type { PendantDevice, PendantEventRecord } from "../types";

interface Props {
  pendant: PendantDevice;
  events: PendantEventRecord[];
  offlineSeconds: number;
  demoMode?: boolean;
}

function formatTs(iso: string | null): string {
  if (!iso) return "Never";
  return new Date(iso).toLocaleString([], {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

export function PendantPanel({ pendant, events, offlineSeconds, demoMode = true }: Props) {
  const [simulating, setSimulating] = useState(false);
  const [showRaw, setShowRaw] = useState(false);
  const [panelError, setPanelError] = useState<string | null>(null);

  const fallEvents = events.filter((e) => e.event_type === "fall" || e.event_type === "sos");

  async function handleSimulateFall() {
    setSimulating(true);
    setPanelError(null);
    try {
      await simulatePendantFall();
    } catch {
      setPanelError("Could not simulate pendant fall. Check backend connection.");
    } finally {
      setSimulating(false);
    }
  }

  return (
    <section className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-indigo-50/50 to-white">
        <div className="flex items-center gap-3">
          <div className="relative w-11 h-11 rounded-xl border border-indigo-100 bg-indigo-50 flex items-center justify-center shrink-0">
            <img
              src="/assets/pendant-device.svg"
              alt="Wearable Pendant"
              className="w-9 h-9 rounded-lg object-contain"
            />
            <span
              className={`absolute -top-1 -right-1 w-3 h-3 rounded-full border-2 border-white ${
                pendant.is_online ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
              }`}
            />
          </div>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Wearable Pendant</h2>
            <p className="text-xs text-slate-500">
              {pendant.device_id} • Offline if silent for {offlineSeconds}s
            </p>
          </div>
        </div>

        {demoMode && (
          <button
            onClick={handleSimulateFall}
            disabled={simulating}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold shadow-xs cursor-pointer disabled:opacity-60"
          >
            <Activity className="w-4 h-4" />
            Simulate Fall (TEST)
          </button>
        )}
      </div>

      <div className="p-5 space-y-5">
        {panelError && (
          <div
            role="alert"
            className="px-4 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold flex items-center justify-between gap-2"
          >
            <span>{panelError}</span>
            <button
              type="button"
              onClick={() => setPanelError(null)}
              className="underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}
        {/* Visual Status Tiles */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                pendant.is_online ? "bg-emerald-100 text-emerald-700" : "bg-slate-200 text-slate-500"
              }`}
            >
              {pendant.is_online ? <Wifi className="w-5 h-5" /> : <WifiOff className="w-5 h-5" />}
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Link</div>
              <div className={`text-sm font-extrabold ${pendant.is_online ? "text-emerald-700" : "text-slate-700"}`}>
                {pendant.is_online ? "Online" : "Offline"}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center">
              <Radio className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Device ID</div>
              <div className="text-sm font-extrabold text-slate-900 truncate">{pendant.device_id}</div>
            </div>
          </div>

          <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center">
              <Activity className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Last Message</div>
              <div className="text-sm font-extrabold text-slate-900 truncate uppercase">
                {pendant.last_message_type || "None yet"}
              </div>
              {pendant.last_message_at && (
                <div className="text-[11px] text-slate-500 truncate">{formatTs(pendant.last_message_at)}</div>
              )}
            </div>
          </div>

          {/* Battery voltage ONLY rendered if the pendant sends it */}
          {pendant.battery_voltage !== null && pendant.battery_voltage !== undefined && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-200/70 text-emerald-800 flex items-center justify-center">
                <BatteryCharging className="w-5 h-5" />
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Battery</div>
                <div className="text-base font-black text-emerald-950">
                  {pendant.battery_voltage.toFixed(2)} V
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Fall & SOS Events */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Fall &amp; SOS Events ({fallEvents.length})
            </h3>

            {demoMode && pendant.last_payload && (
              <button
                onClick={() => setShowRaw((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-bold text-slate-500 hover:text-slate-800 cursor-pointer"
              >
                {showRaw ? "Hide payload" : "View last payload"}
                {showRaw ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
            )}
          </div>

          {demoMode && showRaw && pendant.last_payload && (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-xs text-slate-700 overflow-x-auto">
              <pre className="whitespace-pre-wrap break-all font-mono">
                {JSON.stringify(pendant.last_payload, null, 2)}
              </pre>
            </div>
          )}

          {fallEvents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
              No fall or SOS events detected.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {fallEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="px-4 py-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 text-[11px] font-extrabold uppercase">
                      {ev.event_type}
                    </span>
                    {ev.is_test && (
                      <span className="px-2 py-0.5 rounded-full bg-purple-600 text-white text-[10px] font-black">
                        TEST
                      </span>
                    )}
                    {ev.battery_voltage !== null && ev.battery_voltage !== undefined && (
                      <span className="text-xs font-bold text-emerald-700">
                        {ev.battery_voltage.toFixed(2)} V
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-medium text-slate-500">{formatTs(ev.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
