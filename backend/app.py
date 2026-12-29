import os
from flask import Flask, jsonify, request
from flask_cors import CORS
from supabase import create_client, Client
from dotenv import load_dotenv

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


@app.get("/")
def home():
    return "CampusConnect Backend is running!"


@app.get("/api/events")
def get_events():
    query = supabase.table("events").select("*")
    status = request.args.get("status")
    if status:
        query = query.eq("status", status)
    return jsonify(query.execute().data)


@app.get("/api/events/<event_id>")
def get_event(event_id):
    result = supabase.table("events").select("*").eq("id", event_id).maybe_single().execute()
    if result.data is None:
        return error("Event not found", 404)
    return jsonify(result.data)


@app.post("/api/registrations")
def create_registration():
    data = request.get_json(silent=True) or {}
    user_id, event_id = data.get("user_id"), data.get("event_id")
    if not user_id or not event_id:
        return error("user_id and event_id are required", 400)

    result = supabase.table("events").select("id, capacity, status").eq("id", event_id).maybe_single().execute()
    event = result.data
    if event is None:
        return error("Event not found", 404)
    existing = supabase.table("registrations").select("id").eq("user_id", user_id).eq("event_id", event_id).execute()
    if existing.data:
        return error("User is already registered for this event", 409)

    capacity = event.get("capacity")
    if capacity is not None:
        registrations = supabase.table("registrations").select("id", count="exact").eq("event_id", event_id).execute()
        if registrations.count is not None and registrations.count >= capacity:
            return error("Event is at capacity", 409)

    inserted = supabase.table("registrations").insert({"user_id": user_id, "event_id": event_id}).execute()
    return jsonify(inserted.data[0]), 201


@app.get("/api/me/registrations")
def get_user_registrations():
    user_id = request.args.get("user_id")
    if not user_id:
        return error("user_id query parameter is required", 400)
    result = supabase.table("registrations").select("*, events(*)").eq("user_id", user_id).execute()
    return jsonify(result.data)


@app.get("/api/events/<event_id>/registrations")
def get_event_registrations(event_id):
    result = supabase.table("registrations").select("*, users(id, email, role)").eq("event_id", event_id).execute()
    return jsonify(result.data)


if __name__ == "__main__":
    app.run(debug=True)


