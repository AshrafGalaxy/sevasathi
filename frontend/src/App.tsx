import { useEffect, useState } from "react";
import { fetchState, subscribeToState } from "./api";
import { ChooseRoleScreen } from "./components/ChooseRoleScreen";
import { DoctorDashboard } from "./components/DoctorDashboard";
import { ElderPage } from "./components/ElderPage";
import { FamilyDashboard } from "./components/FamilyDashboard";
import { FontSwitcher } from "./components/FontSwitcher";
import type { DemoStateResponse, Role } from "./types";

function readInitialRole(): Role {
  if (typeof window === "undefined") return "choose";
  const param = new URLSearchParams(window.location.search).get("role");
  if (param === "elder" || param === "family" || param === "doctor") {
    return param;
  }
  return "choose";
}

export function App() {
  const [role, setRole] = useState<Role>(readInitialRole);
  const [state, setState] = useState<DemoStateResponse | null>(null);
  const [connected, setConnected] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  function selectRole(next: Role) {
    setRole(next);
    const url = new URL(window.location.href);
    if (next === "choose") {
      url.searchParams.delete("role");
    } else {
      url.searchParams.set("role", next);
    }
    window.history.replaceState({}, "", url.toString());
  }

  useEffect(() => {
    let active = true;
    let retryTimer: number | null = null;

    const loadInitial = () => {
      fetchState()
        .then((initial) => {
          if (active) {
            setState(initial);
            setLoadError(null);
          }
        })
        .catch((err: Error) => {
          if (active) {
            setLoadError(err.message);
            retryTimer = window.setTimeout(loadInitial, 2000);
          }
        });
    };

    loadInitial();

    const unsubscribe = subscribeToState(
      (nextState) => {
        if (active) {
          setState(nextState);
          setLoadError(null);
        }
      },
      (isConnected) => {
        if (active) setConnected(isConnected);
      }
    );

    return () => {
      active = false;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      unsubscribe();
    };
  }, []);

  if (role === "choose") {
    return (
      <>
        <ChooseRoleScreen
          onSelectRole={selectRole}
          backendMode={state?.backend_mode}
          connected={connected}
        />
        <FontSwitcher />
      </>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-3">
          <h1 className="text-xl font-extrabold text-slate-900">
            {loadError ? "Backend not reachable" : "Loading SevaSathi..."}
          </h1>
          {loadError ? (
            <p className="text-sm text-rose-700">
              Start the FastAPI backend on port 8000, then refresh or wait for auto-reconnect. ({loadError})
            </p>
          ) : (
            <p className="text-sm text-slate-600">Connecting to live SevaSathi stream...</p>
          )}
          <button
            onClick={() => selectRole("choose")}
            className="px-4 py-2 rounded-xl bg-slate-900 text-white text-sm font-bold cursor-pointer"
          >
            Back to Choose role
          </button>
        </div>
      </div>
    );
  }

  if (role === "elder") {
    return (
      <>
        <ElderPage state={state} onExitRole={() => selectRole("choose")} />
        <FontSwitcher />
      </>
    );
  }

  if (role === "family") {
    return (
      <>
        <FamilyDashboard state={state} connected={connected} onSwitchRole={selectRole} />
        <FontSwitcher />
      </>
    );
  }

  return (
    <>
      <DoctorDashboard state={state} connected={connected} onSwitchRole={selectRole} />
      <FontSwitcher />
    </>
  );
}
