# CampusConnect API

Flask API backed by Supabase. The database schema uses `events`, `users`, and `registrations` tables.

## Run locally

1. Create a Python virtual environment and install the backend dependencies:

   ```powershell
   cd backend
   python -m venv .venv
   .\.venv\Scripts\Activate.ps1
   pip install -r requirements.txt
   ```

2. Create `backend/.env` with `SUPABASE_URL` and `SUPABASE_KEY`. Use `.env.example` as a template. Keep real credentials out of GitHub.
3. Start the development server from `backend`:

   ```powershell
   python app.py
   ```

The API is available at `http://127.0.0.1:5000`.

## API routes

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/events` | Browse events; optional `?status=` filter |
| GET | `/api/events/<event_id>` | Fetch one event |
| POST | `/api/registrations` | JSON body: `{"user_id":"...","event_id":"..."}`; returns 201 or 409 |
| GET | `/api/me/registrations?user_id=<uuid>` | Fetch a user's registrations (explicit ID because there is no login) |
| GET | `/api/events/<event_id>/registrations` | Fetch registrations and attendee user details |

CORS allows requests from any origin. Authentication and authorization are disabled as requested, so callers can submit user IDs and read attendee information.

## Deploy on Render

The root `render.yaml` configures a Python web service with `backend` as its service root. Push this repository to GitHub, then create a new Render Blueprint from the repository. Supply `SUPABASE_URL` and `SUPABASE_KEY` when Render prompts for the unsynced environment variables. Render installs `backend/requirements.txt` and starts the app with Gunicorn.
