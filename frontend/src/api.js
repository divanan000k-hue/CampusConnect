function getApiBase() {
  const configuredBase = import.meta.env.VITE_API_BASE_URL?.trim();
  const base = configuredBase || (import.meta.env.DEV ? "http://127.0.0.1:5000" : "");

  if (!base) {
    throw new Error(
      "The backend URL is not configured. Set VITE_API_BASE_URL to your Render service URL in Vercel.",
    );
  }

  let url;
  try {
    url = new URL(base);
  } catch {
    throw new Error("VITE_API_BASE_URL must be a valid absolute HTTP(S) URL.");
  }

  if (!["http:", "https:"].includes(url.protocol) || url.search || url.hash) {
    throw new Error("VITE_API_BASE_URL must be an HTTP(S) URL without query or fragment.");
  }
  if (import.meta.env.PROD && url.protocol !== "https:") {
    throw new Error("VITE_API_BASE_URL must use HTTPS in production.");
  }
  if (globalThis.location?.protocol === "https:" && url.protocol !== "https:") {
    throw new Error("An HTTPS frontend cannot call an HTTP backend. Use your Render HTTPS URL.");
  }

  const path = url.pathname.replace(/\/+$/, "").replace(/\/api$/i, "");
  return `${url.origin}${path}/api`;
}

async function request(path, options = {}) {
  const base = getApiBase();
  let response;
  try {
    response = await fetch(`${base}${path}`, {
      ...options,
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...options.headers,
      },
    });
  } catch (requestError) {
    if (requestError instanceof TypeError) {
      throw new Error(
        `Could not reach the CampusConnect API at ${base}. Check the Render URL, CORS settings, and service status.`,
      );
    }
    throw requestError;
  }

  const contentType = response.headers.get("content-type") || "";
  let payload = null;
  if (contentType.includes("application/json")) {
    try {
      payload = await response.json();
    } catch {
      throw new Error("The CampusConnect API returned invalid JSON.");
    }
  } else if (!response.ok) {
    payload = { error: (await response.text()).trim() };
  }
  if (!response.ok) {
    throw new Error(payload?.error || payload?.message || `Request failed (${response.status})`);
  }
  return payload;
}

const json = (method, body) => ({ method, body: JSON.stringify(body) });
const segment = (value) => encodeURIComponent(value);

export const api = {
  users: () => request("/users"),
  events: () => request("/events"),
  registrations: (userId) =>
    request(`/me/registrations?user_id=${encodeURIComponent(userId)}`),
  attendees: (eventId) => request(`/events/${segment(eventId)}/registrations`),
  createEvent: (body) => request("/events", json("POST", body)),
  updateEvent: (eventId, body) => request(`/events/${segment(eventId)}`, json("PATCH", body)),
  deleteEvent: (eventId, body) => request(`/events/${segment(eventId)}`, json("DELETE", body)),
  register: (body) => request("/registrations", json("POST", body)),
  deregister: (registrationId, body) =>
    request(`/registrations/${segment(registrationId)}`, json("DELETE", body)),
};
