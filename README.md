# CampusConnect

CampusConnect is a React application backed by the existing Flask API and Supabase `users`, `events`, and `registrations` tables. It has Student and Organizer workspaces, profile switching without sign-in, event management, registration management, and automatic data refresh.

## Database setup

In the Supabase SQL editor, run [`backend/migrations/001_event_registration_workflows.sql`](backend/migrations/001_event_registration_workflows.sql) once. It adds transaction-safe database functions for registration, deregistration, capacity changes, and event deletion. Registration and capacity changes lock their event row so simultaneous requests cannot oversell seats. The migration also restricts direct registration writes so those checks cannot be bypassed.

The migration expects the schema in the provided project documents:

- `users(id, email, role)`
- `events(id, organizer_id, title, capacity, status)`
- `registrations(id, user_id, event_id, created_at)` with the existing unique `(user_id, event_id)` constraint

## Run locally

1. Configure `backend/.env` with `SUPABASE_URL` and `SUPABASE_KEY` (see [`.env.example`](.env.example)). Keep real keys out of Git.
2. Start the API:

   ```powershell
   cd backend
   .\venv\Scripts\Activate.ps1
   python app.py
   ```

   The API listens at `http://127.0.0.1:5000`.
3. In a separate terminal, start the React app:

   ```powershell
   cd frontend
   npm install
   Copy-Item .env.example .env
   npm run dev
   ```

   The frontend uses `VITE_API_BASE_URL` to find the Flask server. Its local development default is `http://127.0.0.1:5000`.

## API

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/users` | Profiles available in the role switcher |
| GET | `/api/events` | Events with current registration and remaining-seat counts |
| GET | `/api/events/<event_id>` | One event and its current counts |
| POST | `/api/events` | Create an event |
| PATCH | `/api/events/<event_id>` | Edit capacity/title or open/close registration |
| DELETE | `/api/events/<event_id>` | Delete an event and its registrations |
| POST | `/api/registrations` | Register a profile for an event |
| DELETE | `/api/registrations/<registration_id>` | Deregister the current profile |
| GET | `/api/me/registrations?user_id=<uuid>` | Registrations for a profile |
| GET | `/api/events/<event_id>/registrations` | Attendees with their available user details |

The frontend sends JSON with `Accept` and `Content-Type` headers, handles API/network errors, and polls the API every 12 seconds (also refreshing when the browser tab becomes active). The Flask API has CORS enabled for cross-origin requests, including the JSON preflight used by `PATCH` and `DELETE`.

## Deploy

The Flask API can be deployed with the existing [`render.yaml`](render.yaml). Configure `SUPABASE_URL` and `SUPABASE_KEY` in Render. Use the actual public HTTPS URL shown by the Render service dashboard; the service's name in `render.yaml` is not guaranteed to match its URL.

For Vercel, import the repository and configure:

| Setting | Value |
| --- | --- |
| Root Directory | `frontend` |
| Framework Preset | Vite |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Install Command | `npm install` |

[`frontend/vercel.json`](frontend/vercel.json) also defines the build/output settings and SPA fallback. The tracked [`frontend/.env.production`](frontend/.env.production) sets the production API origin for Vite builds. If you also configure a Vercel dashboard environment variable, set the same value for Production (and Preview/Development if those deployments should connect to the API):

```text
VITE_API_BASE_URL=https://campusconnect-yw42.onrender.com
```

Use the Render service's HTTPS origin only; do not append `/api` (both the origin and an origin ending in `/api` are accepted). [`frontend/.env.production.example`](frontend/.env.production.example) mirrors this value as a reference. Vite embeds `VITE_*` values into the public frontend bundle, so never put Supabase keys or other secrets in frontend environment variables. Redeploy after changing the value.

Authentication is intentionally not implemented. Role switching selects rows from the public `users` table; the organizer checks in the API are consistency checks, not an authorization boundary. Do not expose private student information or use this configuration for sensitive production data without authentication and row-level authorization.
