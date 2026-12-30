import os

from dotenv import load_dotenv
from flask import Flask, jsonify, request
from flask_cors import CORS
from postgrest.exceptions import APIError
from supabase import Client, create_client

load_dotenv()
app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

url = os.environ.get("SUPABASE_URL")
key = os.environ.get("SUPABASE_KEY")
if not url or not key:
    raise RuntimeError("SUPABASE_URL and SUPABASE_KEY must be set")
supabase: Client = create_client(url, key)


def error(message, status):
    return jsonify({"error": message}), status


def request_data():
    return request.get_json(silent=True) or {}


def positive_capacity(value):
    try:
        capacity = int(value)
    except (TypeError, ValueError):
        return None
    return capacity if capacity > 0 else None


def require_organizer(organizer_id):
    if not organizer_id:
        return None, error("organizer_id is required", 400)
    result = (
        supabase.table("users")
        .select("id, role")
        .eq("id", organizer_id)
        .maybe_single()
        .execute()
    )
    organizer = result.data
    if organizer is None or organizer.get("role", "").lower() != "organizer":
        return None, error("A valid organizer profile is required", 403)
    return organizer, None


def registration_counts():
    registrations = supabase.table("registrations").select("event_id").execute().data
    counts = {}
    for registration in registrations:
        event_id = registration.get("event_id")
        counts[event_id] = counts.get(event_id, 0) + 1
    return counts


def enrich_events(events):
    counts = registration_counts()
    users = supabase.table("users").select("id, email").execute().data
    emails = {user["id"]: user.get("email") for user in users}
    for event in events:
        count = counts.get(event["id"], 0)
        capacity = event.get("capacity")
        event["registration_count"] = count
        event["remaining_seats"] = max(capacity - count, 0) if capacity is not None else None
        event["organizer_email"] = emails.get(event.get("organizer_id"))
    return events


def api_error(exc):
    message = getattr(exc, "message", str(exc))
    lowered = message.lower()
    if "already registered" in lowered or "at capacity" in lowered or "closed" in lowered:
        return error(message, 409)
    if "capacity cannot be lower" in lowered:
        return error(message, 409)
    if "positive capacity" in lowered or "status must be open or closed" in lowered:
        return error(message, 400)
    if "student profile not found" in lowered:
        return error(message, 403)
    if "event not found" in lowered:
        return error(message, 404)
    app.logger.exception("Supabase API request failed")
    return error("The database request failed. Please try again.", 500)


@app.get("/")
def home():
    return "CampusConnect Backend is running!"


@app.get("/api/users")
def get_users():
    result = supabase.table("users").select("id, email, role").order("email").execute()
    return jsonify(result.data)


@app.get("/api/events")
def get_events():
    query = supabase.table("events").select("*")
    status = request.args.get("status")
    if status:
        query = query.eq("status", status)
    events = query.execute().data
    return jsonify(enrich_events(events))


@app.get("/api/events/<event_id>")
def get_event(event_id):
    result = supabase.table("events").select("*").eq("id", event_id).maybe_single().execute()
    if result.data is None:
        return error("Event not found", 404)
    return jsonify(enrich_events([result.data])[0])


@app.post("/api/events")
def create_event():
    data = request_data()
    title = data.get("title", "").strip() if isinstance(data.get("title"), str) else ""
    capacity = positive_capacity(data.get("capacity"))
    if not title or capacity is None:
        return error("A title and positive capacity are required", 400)
    _, organizer_error = require_organizer(data.get("organizer_id"))
    if organizer_error:
        return organizer_error

    result = (
        supabase.table("events")
        .insert(
            {
                "organizer_id": data["organizer_id"],
                "title": title,
                "capacity": capacity,
                "status": "open",
            }
        )
        .execute()
    )
    return jsonify(enrich_events(result.data)[0]), 201


@app.patch("/api/events/<event_id>")
def update_event(event_id):
    data = request_data()
    event_result = (
        supabase.table("events").select("*").eq("id", event_id).maybe_single().execute()
    )
    event = event_result.data
    if event is None:
        return error("Event not found", 404)
    _, organizer_error = require_organizer(data.get("organizer_id"))
    if organizer_error:
        return organizer_error
    if event.get("organizer_id") != data.get("organizer_id"):
        return error("Only the event organizer can manage this event", 403)

    title = data.get("title", "").strip() if isinstance(data.get("title"), str) else ""
    capacity = positive_capacity(data.get("capacity"))
    status = data.get("status")
    if not title or capacity is None or status not in ("open", "closed"):
        return error("A title, positive capacity, and valid status are required", 400)

    try:
        result = supabase.rpc(
            "campusconnect_update_event",
            {
                "p_event_id": event_id,
                "p_title": title,
                "p_capacity": capacity,
                "p_status": status,
            },
        ).execute()
    except APIError as exc:
        return api_error(exc)
    updated = result.data[0] if isinstance(result.data, list) else result.data
    return jsonify(enrich_events([updated])[0])


@app.delete("/api/events/<event_id>")
def delete_event(event_id):
    data = request_data()
    event_result = (
        supabase.table("events").select("*").eq("id", event_id).maybe_single().execute()
    )
    event = event_result.data
    if event is None:
        return error("Event not found", 404)
    _, organizer_error = require_organizer(data.get("organizer_id"))
    if organizer_error:
        return organizer_error
    if event.get("organizer_id") != data.get("organizer_id"):
        return error("Only the event organizer can manage this event", 403)

    try:
        supabase.rpc("campusconnect_delete_event", {"p_event_id": event_id}).execute()
    except APIError as exc:
        return api_error(exc)
    return jsonify({"deleted": True})


@app.post("/api/registrations")
def create_registration():
    data = request_data()
    user_id, event_id = data.get("user_id"), data.get("event_id")
    if not user_id or not event_id:
        return error("user_id and event_id are required", 400)

    try:
        result = supabase.rpc(
            "campusconnect_register",
            {"p_user_id": user_id, "p_event_id": event_id},
        ).execute()
    except APIError as exc:
        return api_error(exc)
    registration = result.data[0] if isinstance(result.data, list) else result.data
    return jsonify(registration), 201


@app.delete("/api/registrations/<registration_id>")
def delete_registration(registration_id):
    user_id = request_data().get("user_id")
    if not user_id:
        return error("user_id is required", 400)
    registration = (
        supabase.table("registrations")
        .select("event_id")
        .eq("id", registration_id)
        .eq("user_id", user_id)
        .maybe_single()
        .execute()
        .data
    )
    if registration is None:
        return error("Registration not found", 404)
    try:
        supabase.rpc(
            "campusconnect_deregister",
            {"p_user_id": user_id, "p_event_id": registration["event_id"]},
        ).execute()
    except APIError as exc:
        return api_error(exc)
    return jsonify({"deleted": True})


@app.get("/api/me/registrations")
def get_user_registrations():
    user_id = request.args.get("user_id")
    if not user_id:
        return error("user_id query parameter is required", 400)
    result = (
        supabase.table("registrations")
        .select("*, events(*)")
        .eq("user_id", user_id)
        .execute()
    )
    return jsonify(result.data)


@app.get("/api/events/<event_id>/registrations")
def get_event_registrations(event_id):
    result = (
        supabase.table("registrations")
        .select("id, user_id, event_id, created_at, users(id, email, role)")
        .eq("event_id", event_id)
        .order("created_at")
        .execute()
    )
    return jsonify(result.data)


if __name__ == "__main__":
    app.run(debug=True)
