# Security Policy & Guidelines — SevaSathi

## 1. Secrets & Environment Files

- **Never commit `.env` files or API keys.** `.gitignore` excludes `.env`, `*.env.local`, `backend/.env`, `frontend/.env`, and local SQLite databases (`*.db`, `*.sqlite*`).
- **Supabase Service Role Key**: `SUPABASE_SERVICE_ROLE_KEY` must only be set in `backend/.env` (server-side). Never expose it in `frontend/.env` or client-side code.

## 2. Hardware Pendant Authentication

- `POST /api/pendant/event` requires a valid `X-Device-Key` header (or `device_key` field) matching `PENDANT_DEVICE_KEY`.
- The default demo key (`sevasathi-demo-key-2026`) is for local testing only. **Always override `PENDANT_DEVICE_KEY`** with a strong secret before deploying to a shared or public environment.
- Requests without a valid key receive `401 Unauthorized`.

## 3. CORS & Network Boundaries

- `CORS_ORIGINS` defaults to `http://localhost:5173,http://127.0.0.1:5173`.
- In production, restrict `CORS_ORIGINS` to your exact frontend origin(s). When wildcard `*` is used, `allow_credentials` is automatically disabled in `backend/app/main.py`.

## 4. Demo & Clinical Safety Boundaries

- **Prototype Only**: This repository uses fictional sample data (Kamala Devi, Budbud pilot profile).
- **Simulated Alerts**: All notifications have `simulated: true`. No real SMS, phone calls, or emergency dispatches are triggered.
- **No Login on Demo Dashboards**: The role selector (`Elder`, `Family`, `Doctor`) intentionally has no authentication for frictionless demoing. Add proper user authentication (e.g., Supabase Auth / JWT) before storing real patient data (PII/PHI).

## 5. Reporting a Vulnerability

If you discover a security issue in this repository:
1. Do **not** open a public GitHub issue with exploit details.
2. Contact the repository maintainers privately via GitHub Security Advisories or direct message.
3. Include steps to reproduce and affected files/endpoints so it can be patched promptly.
