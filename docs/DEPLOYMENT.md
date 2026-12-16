# Deployment Guide: SevaSathi

This guide covers deploying the database (Supabase), backend (FastAPI), and frontend (React + Vite).

---

## 1. Database Setup (Supabase PostgreSQL)

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** and run `supabase/schema.sql` (creates tables, indexes, and RLS policies).
3. Copy your project credentials from **Project Settings -> API**:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY` *(backend only, never expose in frontend)*
   - `SUPABASE_JWT_SECRET` *(from JWT Settings, required if `AUTH_REQUIRED=true`)*

---

## 2. Option A: Single-Container Deploy (Recommended)

`Dockerfile` and `render.yaml` build the React frontend and serve it directly from FastAPI on one URL (zero CORS or cross-origin SSE issues).

1. Connect the GitHub repository to **Render** (or Railway / Fly.io / Cloud Run).
2. Render automatically detects `render.yaml` and `Dockerfile`.
3. Set your secret environment variables in the Render dashboard:
   - `SUPABASE_URL`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `SUPABASE_JWT_SECRET` (if `AUTH_REQUIRED=true`)
   - `PENDANT_DEVICE_KEY` (auto-generated or set your own strong key)
   - Optional SMS/Webhook: `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_FROM_NUMBER`, or `NOTIFICATION_WEBHOOK_URL`
4. Verify `GET https://<your-app>/api/health` returns `{"status":"ok","mode":"supabase"}`.

---

## 3. Option B: Split Hosting (Vercel Frontend + Render Backend)

1. Deploy `backend/` to Render/Railway using `Dockerfile` (or `uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
2. Deploy `frontend/` to Vercel (`frontend/vercel.json` handles SPA routing):
   - Root Directory: `frontend`
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Environment Variable: `VITE_API_BASE_URL=https://<your-backend-domain>`
3. On the backend, set `CORS_ORIGINS=https://<your-vercel-domain>`.

---

## 4. Connecting Hardware Pendants (ESP32 / Arduino)

Point devices to:
- `POST https://<your-backend-domain>/api/pendant/event`
- Header `X-Device-Key: <your-PENDANT_DEVICE_KEY>` (or per-device `api_key` registered via `POST /api/pendant/register`).
