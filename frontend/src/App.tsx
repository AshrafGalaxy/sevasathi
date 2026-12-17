import { useEffect, useState } from "react";
import {
  clearStoredAuthToken,
  fetchPublicConfig,
  fetchState,
  getStoredAuthToken,
  subscribeToState,
  UnauthorizedError,
} from "./api";
import { ChooseRoleScreen } from "./components/ChooseRoleScreen";
import { DoctorDashboard } from "./components/DoctorDashboard";
import { ElderPage } from "./components/ElderPage";
import { FamilyDashboard } from "./components/FamilyDashboard";
import { LoginScreen } from "./components/LoginScreen";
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
  const [needsAuth, setNeedsAuth] = useState(false);
  const [streamNonce, setStreamNonce] = useState(0);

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

    const loadInitial = async () => {
      try {
        const cfg = await fetchPublicConfig().catch(() => null);
        if (cfg?.auth_required && !getStoredAuthToken()) {
          if (active) setNeedsAuth(true);
          return;
        }
        const initial = await fetchState();
        if (active) {
          setState(initial);
          setNeedsAuth(false);
          setLoadError(null);
        }
      } catch (err) {
        if (!active) return;
        if (err instanceof UnauthorizedError) {
          clearStoredAuthToken();
          setNeedsAuth(true);
          setLoadError(null);
          return;
        }
        const message = err instanceof Error ? err.message : "Failed to connect";
        setLoadError(message);
        retryTimer = window.setTimeout(() => void loadInitial(), 2000);
      }
    };

    void loadInitial();

    const unsubscribe = subscribeToState(
      (nextState) => {
        if (active) {
          setState(nextState);
          setNeedsAuth(false);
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
  }, [streamNonce]);

  if (needsAuth) {
    return (
      <LoginScreen
        onAuthenticated={(initialState) => {
          setState(initialState);
          setNeedsAuth(false);
          setStreamNonce((n) => n + 1);
        }}
      />
    );
  }

  if (role === "choose") {
    return (
      <ChooseRoleScreen
        onSelectRole={selectRole}
        backendMode={state?.backend_mode}
        demoMode={state?.demo_mode ?? true}
        connected={connected}
      />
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
    return <ElderPage state={state} onExitRole={() => selectRole("choose")} />;
  }

  if (role === "family") {
    return <FamilyDashboard state={state} connected={connected} onSwitchRole={selectRole} />;
  }

  return <DoctorDashboard state={state} connected={connected} onSwitchRole={selectRole} />;
}
