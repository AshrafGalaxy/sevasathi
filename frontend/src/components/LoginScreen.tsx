import { KeyRound, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { clearStoredAuthToken, fetchState, setStoredAuthToken } from "../api";
import type { DemoStateResponse } from "../types";

interface Props {
  onAuthenticated: (state: DemoStateResponse) => void;
}

export function LoginScreen({ onAuthenticated }: Props) {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = token.trim();
    if (!trimmed) {
      setError("Please enter your Care Access Token.");
      return;
    }
    setBusy(true);
    setError(null);
    setStoredAuthToken(trimmed);
    try {
      const state = await fetchState();
      onAuthenticated(state);
    } catch {
      clearStoredAuthToken();
      setError("Invalid or expired access token. Please check and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex items-center justify-center p-6">
      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200 shadow-lg p-7 space-y-6">
        <div className="text-center space-y-2">
          <img
            src="/assets/logo.svg"
            alt="SevaSathi"
            className="w-14 h-14 mx-auto rounded-2xl shadow-xs"
          />
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5" />
            Protected Care Circle
          </div>
          <h1 className="text-2xl font-black text-slate-900">Sign in to SevaSathi</h1>
          <p className="text-sm text-slate-600">
            Enter your Care Circle JWT or Kiosk Access Token to continue.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Access Token
            </span>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste token or PIN..."
                className="w-full pl-10 pr-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </label>

          {error && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-bold"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
          >
            {busy ? "Verifying..." : "Continue"}
          </button>
        </form>
      </div>
    </div>
  );
}
