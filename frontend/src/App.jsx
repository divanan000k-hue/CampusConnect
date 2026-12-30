import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowUpRight,
  Armchair,
  BadgeCheck,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  Compass,
  GraduationCap,
  LoaderCircle,
  Mail,
  Pencil,
  Plus,
  Search,
  Sparkles,
  TicketCheck,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { api } from "./api.js";

const PROFILE_STORAGE = "campusconnect.profileByRole";
const ROLE_STORAGE = "campusconnect.role";

function readProfiles() {
  try {
    const stored = JSON.parse(localStorage.getItem(PROFILE_STORAGE) || "{}");
    return stored && typeof stored === "object" && !Array.isArray(stored) ? stored : {};
  } catch {
    return {};
  }
}

function Dialog({ title, description, onClose, wide = false, children }) {
  useEffect(() => {
    const closeOnEscape = (event) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  return (
    <div className="dialog-scrim" onMouseDown={onClose}>
      <section
        aria-label={title}
        aria-modal="true"
        className={`dialog ${wide ? "dialog-wide" : ""}`}
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
      >
        <div className="dialog-heading">
          <div>
            <h2>{title}</h2>
            {description && <p>{description}</p>}
          </div>
          <button aria-label="Close dialog" className="icon-button" onClick={onClose} type="button">
            <X size={19} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function EventForm({ event, busy, onCancel, onSave }) {
  const [title, setTitle] = useState(event?.title || "");
  const [capacity, setCapacity] = useState(event?.capacity ?? 50);

  function submit(eventObject) {
    eventObject.preventDefault();
    onSave({ title: title.trim(), capacity: Number(capacity) });
  }

  return (
    <form className="event-form" onSubmit={submit}>
      <label>
        Event name
        <input
          autoFocus
          maxLength={120}
          onChange={(eventObject) => setTitle(eventObject.target.value)}
          placeholder="e.g. Product design meetup"
          required
          value={title}
        />
      </label>
      <label>
        Seat capacity
        <input
          min="1"
          onChange={(eventObject) => setCapacity(eventObject.target.value)}
          required
          type="number"
          value={capacity}
        />
      </label>
      <p className="form-note">
        You can close registration or edit event details any time. Capacity cannot be lower than
        the number of registered students.
      </p>
      <div className="dialog-actions">
        <button className="button button-quiet" onClick={onCancel} type="button">
          Cancel
        </button>
        <button className="button button-primary" disabled={busy || !title.trim()} type="submit">
          {busy ? <LoaderCircle className="spin" size={17} /> : <Check size={17} />}
          {event ? "Save changes" : "Create event"}
        </button>
      </div>
    </form>
  );
}

function EventCard({
  event,
  role,
  registered,
  busy,
  onDetails,
  onRegister,
  onDeregister,
  onEdit,
  onToggle,
  onDelete,
  onAttendees,
}) {
  const closed = event.status === "closed";
  const remaining = event.remaining_seats;
  const full = remaining === 0;
  const count = event.registration_count || 0;
  const progress = event.capacity ? Math.min((count / event.capacity) * 100, 100) : 0;
  const buttonBusy = busy === event.id;

  return (
    <article className="event-card">
      <div className="card-topline">
        <span className={`status-pill ${closed ? "status-closed" : full ? "status-full" : ""}`}>
          <span className="status-dot" />
          {closed ? "Registration closed" : full ? "All seats filled" : "Open to join"}
        </span>
        {role === "student" && registered && (
          <span aria-label="You are registered" className="registered-check">
            <BadgeCheck size={18} />
          </span>
        )}
      </div>

      <button className="event-title-button" onClick={() => onDetails(event)} type="button">
        <h3>{event.title}</h3>
        <ArrowUpRight aria-hidden="true" className="title-arrow" size={19} />
      </button>

      <div className="event-host">
        <span className="host-avatar">{(event.organizer_email || "C").slice(0, 1).toUpperCase()}</span>
        <span>
          <small>Hosted by</small>
          <strong>{event.organizer_email || "Campus organizer"}</strong>
        </span>
      </div>

      <div className="seat-summary">
        <div>
          <span className="seat-figure">{count}</span>
          <span className="seat-label"> / {event.capacity ?? "∞"} registered</span>
        </div>
        <span className={`seats-left ${full ? "seats-none" : ""}`}>
          {remaining == null ? "Open capacity" : full ? "No seats left" : `${remaining} seats left`}
        </span>
      </div>
      <div aria-label={`${progress}% full`} className="capacity-track">
        <span style={{ width: `${progress}%` }} />
      </div>

      {role === "student" ? (
        <div className="card-actions">
          {registered ? (
            <button
              className="button button-registered"
              disabled={buttonBusy}
              onClick={() => onDeregister(event)}
              type="button"
            >
              {buttonBusy ? <LoaderCircle className="spin" size={16} /> : <CircleCheck size={16} />}
              Registered · Cancel
            </button>
          ) : (
            <button
              className="button button-primary button-card"
              disabled={closed || full || buttonBusy}
              onClick={() => onRegister(event)}
              type="button"
            >
              {buttonBusy ? <LoaderCircle className="spin" size={16} /> : <TicketCheck size={16} />}
              {closed ? "Registration closed" : full ? "Event is full" : "Reserve a spot"}
            </button>
          )}
          <button
            aria-label={`View ${event.title}`}
            className="icon-button card-info-button"
            onClick={() => onDetails(event)}
            type="button"
          >
            <ChevronRight size={19} />
          </button>
        </div>
      ) : (
        <div className="organizer-actions">
          <button className="button button-quiet" onClick={() => onAttendees(event)} type="button">
            <Users size={16} />
            Applicants <span className="action-count">{count}</span>
          </button>
          <div className="organizer-tools">
            <button
              aria-label={`Edit ${event.title}`}
              className="icon-button"
              onClick={() => onEdit(event)}
              type="button"
            >
              <Pencil size={16} />
            </button>
            <button
              className={`button button-quiet button-small ${closed ? "button-reopen" : ""}`}
              onClick={() => onToggle(event)}
              type="button"
            >
              {closed ? "Reopen" : "Close"}
            </button>
            <button
              aria-label={`Delete ${event.title}`}
              className="icon-button danger-icon"
              onClick={() => onDelete(event)}
              type="button"
            >
              <Trash2 size={16} />
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

function App() {
  const [role, setRole] = useState(() =>
    localStorage.getItem(ROLE_STORAGE) === "organizer" ? "organizer" : "student",
  );
  const [profiles, setProfiles] = useState(readProfiles);
  const [users, setUsers] = useState([]);
  const [events, setEvents] = useState([]);
  const [registrations, setRegistrations] = useState([]);
  const [attendees, setAttendees] = useState([]);
  const [selectedAttendeeEvent, setSelectedAttendeeEvent] = useState(null);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [editingEvent, setEditingEvent] = useState(null);
  const [creating, setCreating] = useState(false);
  const [view, setView] = useState("discover");
  const [filter, setFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState("");
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notice, setNotice] = useState("");

  const matchingUsers = useMemo(
    () => users.filter((user) => (role === "organizer" ? user.role === "organizer" : user.role !== "organizer")),
    [role, users],
  );
  const currentUser =
    matchingUsers.find((user) => user.id === profiles[role]) || matchingUsers[0] || null;
  const ownEvents = useMemo(
    () => events.filter((event) => event.organizer_id === currentUser?.id),
    [currentUser?.id, events],
  );
  const registeredIds = useMemo(
    () => new Set(registrations.map((registration) => registration.event_id)),
    [registrations],
  );
  const activeEvents = role === "organizer" ? ownEvents : events;
  const detailEvent = selectedEvent
    ? events.find((event) => event.id === selectedEvent.id) || selectedEvent
    : null;
  const visibleEvents = useMemo(() => {
    const query = search.trim().toLowerCase();
    return activeEvents.filter((event) => {
      const matchesQuery =
        !query ||
        event.title.toLowerCase().includes(query) ||
        (event.organizer_email || "").toLowerCase().includes(query);
      const matchesFilter =
        filter === "all" ||
        (filter === "open" && event.status !== "closed" && event.remaining_seats !== 0) ||
        (filter === "full" && event.remaining_seats === 0) ||
        (filter === "closed" && event.status === "closed");
      return matchesQuery && matchesFilter;
    });
  }, [activeEvents, filter, search]);

  const refresh = useCallback(async () => {
    try {
      const [nextUsers, nextEvents] = await Promise.all([api.users(), api.events()]);
      setUsers(nextUsers);
      setEvents(nextEvents);
      const availableProfiles = nextUsers.filter((user) =>
        role === "organizer" ? user.role === "organizer" : user.role !== "organizer",
      );
      const nextUser =
        availableProfiles.find((user) => user.id === profiles[role]) || availableProfiles[0];
      if (nextUser && profiles[role] !== nextUser.id) {
        setProfiles((current) => ({ ...current, [role]: nextUser.id }));
      }

      if (role === "student" && nextUser) {
        setRegistrations(await api.registrations(nextUser.id));
      } else {
        setRegistrations([]);
      }

      if (role === "organizer" && selectedAttendeeEvent) {
        setAttendees(await api.attendees(selectedAttendeeEvent.id));
      }
      setLoadError("");
    } catch (requestError) {
      setLoadError(requestError.message || "Could not connect to CampusConnect.");
    } finally {
      setLoading(false);
    }
  }, [profiles, role, selectedAttendeeEvent]);

  useEffect(() => {
    localStorage.setItem(ROLE_STORAGE, role);
  }, [role]);

  useEffect(() => {
    localStorage.setItem(PROFILE_STORAGE, JSON.stringify(profiles));
  }, [profiles]);

  useEffect(() => {
    setView(role === "student" ? "discover" : "manage");
    setFilter("all");
    setSearch("");
  }, [role]);

  useEffect(() => {
    refresh();
    const interval = window.setInterval(refresh, 12000);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [refresh]);

  const announce = (message) => {
    setNotice(message);
    window.setTimeout(() => setNotice(""), 3800);
  };

  async function perform(action, message, key = "") {
    setBusy(key || "action");
    try {
      await action();
      announce(message);
      await refresh();
      return true;
    } catch (requestError) {
      setLoadError(requestError.message || "That action could not be completed.");
      announce(requestError.message || "That action could not be completed.");
      return false;
    } finally {
      setBusy("");
    }
  }

  async function saveEvent(values) {
    if (!currentUser) return;
    const body = { ...values, organizer_id: currentUser.id };
    const saved = editingEvent
      ? await perform(
          () =>
            api.updateEvent(editingEvent.id, {
              ...body,
              status: editingEvent.status === "closed" ? "closed" : "open",
            }),
          "Event changes saved.",
          "save-event",
        )
      : await perform(() => api.createEvent(body), "Your event is live.", "save-event");
    if (saved) {
      setCreating(false);
      setEditingEvent(null);
    }
  }

  async function toggleEvent(event) {
    await perform(
      () =>
        api.updateEvent(event.id, {
          organizer_id: currentUser.id,
          title: event.title,
          capacity: event.capacity,
          status: event.status === "closed" ? "open" : "closed",
        }),
      event.status === "closed" ? "Registration is open again." : "Registration has been closed.",
      event.id,
    );
  }

  async function removeEvent(event) {
    if (!window.confirm(`Delete “${event.title}” and its registrations? This cannot be undone.`)) {
      return;
    }
    const removed = await perform(
      () => api.deleteEvent(event.id, { organizer_id: currentUser.id }),
      "Event deleted.",
      event.id,
    );
    if (removed && selectedAttendeeEvent?.id === event.id) {
      setSelectedAttendeeEvent(null);
    }
  }

  async function joinEvent(event) {
    if (!currentUser) return;
    await perform(
      () => api.register({ user_id: currentUser.id, event_id: event.id }),
      "You're on the list. See you there!",
      event.id,
    );
  }

  async function leaveEvent(event) {
    const registration = registrations.find((item) => item.event_id === event.id);
    if (!registration || !currentUser) return;
    await perform(
      () => api.deregister(registration.id, { user_id: currentUser.id }),
      "Your spot is available again.",
      event.id,
    );
  }

  async function showAttendees(event) {
    setSelectedAttendeeEvent(event);
    try {
      setAttendees(await api.attendees(event.id));
    } catch (requestError) {
      setLoadError(requestError.message || "Could not load the attendee list.");
    }
  }

  function chooseRole(nextRole) {
    setRole(nextRole);
    setSelectedAttendeeEvent(null);
    setSelectedEvent(null);
    setCreating(false);
    setEditingEvent(null);
  }

  const availableCount = events.filter(
    (event) => event.status !== "closed" && event.remaining_seats !== 0,
  ).length;
  const seatsCount = events.reduce(
    (sum, event) => sum + (event.remaining_seats == null ? 0 : event.remaining_seats),
    0,
  );

  return (
    <div className="app-shell">
      <header className="topbar">
        <a aria-label="CampusConnect home" className="brand" href="#" onClick={() => setView(role === "student" ? "discover" : "manage")}>
          <span className="brand-mark"><Sparkles size={18} strokeWidth={2.2} /></span>
          <span>campus<span className="brand-accent">connect</span></span>
        </a>
        <nav aria-label="Main navigation" className="main-nav">
          {role === "student" ? (
            <>
              <button className={view === "discover" ? "nav-link nav-active" : "nav-link"} onClick={() => setView("discover")} type="button">
                Discover
              </button>
              <button className={view === "registrations" ? "nav-link nav-active" : "nav-link"} onClick={() => setView("registrations")} type="button">
                My registrations
                {registrations.length > 0 && <span className="nav-count">{registrations.length}</span>}
              </button>
            </>
          ) : (
            <button className="nav-link nav-active" onClick={() => setView("manage")} type="button">
              My events
            </button>
          )}
        </nav>
        <div className="account-controls">
          <div aria-label="Switch user role" className="role-switch">
            <button
              aria-pressed={role === "student"}
              className={role === "student" ? "role-option role-selected" : "role-option"}
              onClick={() => chooseRole("student")}
              type="button"
            >
              <GraduationCap size={15} /> Student
            </button>
            <button
              aria-pressed={role === "organizer"}
              className={role === "organizer" ? "role-option role-selected" : "role-option"}
              onClick={() => chooseRole("organizer")}
              type="button"
            >
              <Compass size={15} /> Organizer
            </button>
          </div>
          <label className="profile-picker">
            <span className="profile-avatar">{currentUser?.email?.slice(0, 1).toUpperCase() || "?"}</span>
            <select
              aria-label={`Choose ${role} profile`}
              disabled={!matchingUsers.length}
              onChange={(event) => setProfiles((current) => ({ ...current, [role]: event.target.value }))}
              value={currentUser?.id || ""}
            >
              {!matchingUsers.length && <option value="">No profiles available</option>}
              {matchingUsers.map((user) => (
                <option key={user.id} value={user.id}>{user.email}</option>
              ))}
            </select>
            <ChevronDown className="profile-chevron" size={14} />
          </label>
        </div>
      </header>

      <main>
        {loadError && (
          <div className="connection-banner" role="alert">
            <span>{loadError}</span>
            <button onClick={refresh} type="button">Try again</button>
          </div>
        )}

        {role === "student" && view === "discover" && (
          <>
            <section className="hero">
              <div className="hero-copy">
                <div className="eyebrow"><span className="eyebrow-line" /> A little more campus, a lot more you</div>
                <h1>Find your next<br /><span>favorite thing.</span></h1>
                <p>Meet your people, try something new, and make the most of being here.</p>
                <button className="button button-dark hero-cta" onClick={() => document.getElementById("event-list")?.scrollIntoView({ behavior: "smooth" })} type="button">
                  Explore what’s on <ChevronRight size={17} />
                </button>
              </div>
              <div aria-hidden="true" className="hero-art">
                <div className="art-sun" />
                <div className="art-orbit orbit-one" />
                <div className="art-orbit orbit-two" />
                <span className="art-spark art-spark-one">✳</span>
                <span className="art-spark art-spark-two">✦</span>
                <div className="art-note"><span>good things</span><strong>happen here</strong><small>↗ see you around</small></div>
                <span className="art-flower flower-one">✿</span>
                <span className="art-flower flower-two">✳</span>
              </div>
              <div className="hero-stats">
                <div><strong>{loading ? "—" : availableCount}</strong><span>events to explore</span></div>
                <span className="stat-divider" />
                <div><strong>{loading ? "—" : seatsCount.toLocaleString()}</strong><span>open seats</span></div>
                <span className="hero-stat-note"><span className="live-dot" /> Updating live</span>
              </div>
            </section>

            <section className="content-section" id="event-list">
              <div className="section-heading">
                <div>
                  <div className="eyebrow eyebrow-muted">YOUR CAMPUS, YOUR CALL</div>
                  <h2>There’s something <em>for you.</em></h2>
                  <p className="section-subtitle">A good place to start is showing up.</p>
                </div>
                <div className="event-total"><span>{events.length}</span> total events</div>
              </div>
              <EventControls filter={filter} onFilter={setFilter} onSearch={setSearch} role="student" search={search} />
              {renderEventList()}
            </section>
          </>
        )}

        {role === "student" && view === "registrations" && (
          <section className="dashboard-section">
            <div className="dashboard-heading">
              <div>
                <div className="eyebrow eyebrow-muted">YOUR PLANS</div>
                <h1>Your <em>registrations.</em></h1>
                <p>Every good plan starts with a spot on the list.</p>
              </div>
              <div className="dashboard-mark"><TicketCheck size={24} /></div>
            </div>
            {registrations.length > 0 && (
              <div className="mini-stat"><strong>{registrations.length}</strong><span>{registrations.length === 1 ? "spot saved" : "spots saved"}</span><CircleCheck size={17} /></div>
            )}
            {renderEventList(true)}
          </section>
        )}

        {role === "organizer" && (
          <section className="dashboard-section organizer-dashboard">
            <div className="dashboard-heading">
              <div>
                <div className="eyebrow eyebrow-muted">ORGANIZER STUDIO</div>
                <h1>Make a little <em>magic.</em></h1>
                <p>Bring your campus idea to life. We’ll help get the right people in the room.</p>
              </div>
              <button className="button button-primary create-button" disabled={!currentUser} onClick={() => setCreating(true)} type="button">
                <Plus size={18} /> Create an event
              </button>
            </div>
            <div className="organizer-stats">
              <div className="organizer-stat-card"><span className="stat-icon stat-violet"><CalendarDays size={18} /></span><strong>{ownEvents.length}</strong><small>events created</small></div>
              <div className="organizer-stat-card"><span className="stat-icon stat-mint"><Users size={18} /></span><strong>{ownEvents.reduce((sum, event) => sum + (event.registration_count || 0), 0)}</strong><small>student registrations</small></div>
              <div className="organizer-stat-card"><span className="stat-icon stat-peach"><Armchair size={18} /></span><strong>{ownEvents.reduce((sum, event) => sum + (event.remaining_seats || 0), 0)}</strong><small>seats available</small></div>
            </div>
            <div className="organizer-list-heading">
              <div><h2>Your events</h2><p>Keep an eye on how things are filling up.</p></div>
              <span className="event-total"><span>{ownEvents.length}</span> {ownEvents.length === 1 ? "event" : "events"}</span>
            </div>
            <EventControls filter={filter} onFilter={setFilter} onSearch={setSearch} role="organizer" search={search} />
            {renderEventList()}
          </section>
        )}
      </main>

      <footer className="footer">
        <a className="brand footer-brand" href="#" onClick={() => setView(role === "student" ? "discover" : "manage")}>
          <span className="brand-mark"><Sparkles size={15} /></span><span>campus<span className="brand-accent">connect</span></span>
        </a>
        <span>Made for the moments between classes.</span>
        <span className="footer-sync"><span className="live-dot" /> Data refreshes automatically</span>
      </footer>

      {notice && <div className="toast" role="status"><CircleCheck size={17} />{notice}</div>}

      {detailEvent && (
        <Dialog
          description="The details you need to decide if it’s your kind of thing."
          onClose={() => setSelectedEvent(null)}
          title={detailEvent.title}
        >
          <div className="detail-panel">
            <span className={`status-pill ${detailEvent.status === "closed" ? "status-closed" : ""}`}>
              <span className="status-dot" />{detailEvent.status === "closed" ? "Registration closed" : "Registration open"}
            </span>
            <div className="detail-stat-row">
              <div><Users size={18} /><strong>{detailEvent.registration_count || 0}</strong><span>registered</span></div>
              <div><Armchair size={18} /><strong>{detailEvent.remaining_seats ?? "—"}</strong><span>seats left</span></div>
            </div>
            <div className="detail-host"><span className="host-avatar">{(detailEvent.organizer_email || "C").slice(0, 1).toUpperCase()}</span><div><small>Hosted by</small><strong>{detailEvent.organizer_email || "Campus organizer"}</strong></div></div>
            <p className="detail-disclaimer">Event information is provided by the organizer. Reach out to them if you need more details.</p>
            {role === "student" && (
              registeredIds.has(detailEvent.id) ? (
                <button className="button button-registered detail-join" onClick={() => leaveEvent(detailEvent)} type="button"><CircleCheck size={17} /> Registered · Cancel</button>
              ) : (
                <button className="button button-primary detail-join" disabled={detailEvent.status === "closed" || detailEvent.remaining_seats === 0 || !currentUser} onClick={() => joinEvent(detailEvent)} type="button"><TicketCheck size={17} /> Reserve a spot</button>
              )
            )}
          </div>
        </Dialog>
      )}

      {(creating || editingEvent) && (
        <Dialog
          description={editingEvent ? "A few thoughtful changes go a long way." : "Make a gathering worth looking forward to."}
          onClose={() => { setCreating(false); setEditingEvent(null); }}
          title={editingEvent ? "Edit your event" : "Create an event"}
        >
          <EventForm
            busy={busy === "save-event"}
            event={editingEvent}
            onCancel={() => { setCreating(false); setEditingEvent(null); }}
            onSave={saveEvent}
          />
        </Dialog>
      )}

      {selectedAttendeeEvent && (
        <Dialog
          description="A fresh list of everyone who saved a seat."
          onClose={() => setSelectedAttendeeEvent(null)}
          title="Registered students"
          wide
        >
          <div className="attendee-event-title"><span>{selectedAttendeeEvent.title}</span><strong>{attendees.length} {attendees.length === 1 ? "applicant" : "applicants"}</strong></div>
          {attendees.length ? (
            <div className="attendee-list">
              {attendees.map((attendee) => {
                const person = Array.isArray(attendee.users) ? attendee.users[0] : attendee.users;
                const email = person?.email || attendee.user_id;
                return (
                  <div className="attendee-row" key={attendee.id}>
                    <span className="attendee-avatar">{email?.slice(0, 1).toUpperCase() || "S"}</span>
                    <span className="attendee-email"><Mail size={15} />{email}</span>
                    <span className="attendee-role">Student</span>
                    <time>{attendee.created_at ? new Date(attendee.created_at).toLocaleDateString() : "—"}</time>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="attendee-empty"><Users size={23} /><strong>No one on the list just yet</strong><span>Share your event with the campus to get started.</span></div>
          )}
          <div className="dialog-actions"><button className="button button-quiet" onClick={() => setSelectedAttendeeEvent(null)} type="button">Done</button></div>
        </Dialog>
      )}
    </div>
  );

  function renderEventList(registrationOnly = false) {
    if (loading && !events.length) {
      return <div className="loading-state"><LoaderCircle className="spin" size={24} /><span>Finding what’s happening…</span></div>;
    }
    if (!matchingUsers.length && role === "organizer") {
      return <EmptyState icon={<Compass size={22} />} title="No organizer profiles found" text="Add an organizer profile to the users table to manage events." />;
    }
    if (!currentUser && role === "student") {
      return <EmptyState icon={<GraduationCap size={22} />} title="No student profiles found" text="Add a student profile to the users table to browse and register." />;
    }
    const list = registrationOnly
      ? registrations.map((registration) => events.find((event) => event.id === registration.event_id) || registration.events).filter(Boolean)
      : visibleEvents;
    if (registrationOnly && !list.length) {
      return <EmptyState icon={<TicketCheck size={22} />} title="Your next good plan is out there" text="You haven’t registered for an event yet. Browse what’s happening around campus." actionLabel="Explore events" onAction={() => setView("discover")} />;
    }
    if (!list.length) {
      return <EmptyState icon={<Compass size={22} />} title={search ? "No matches this time" : role === "organizer" ? "Your event story starts here" : "Nothing on this list just yet"} text={search ? "Try another search or clear the filters." : role === "organizer" ? "Create your first event and invite people to join." : "Check back soon — new campus events are on the way."} actionLabel={role === "organizer" ? "Create an event" : undefined} onAction={role === "organizer" ? () => setCreating(true) : undefined} />;
    }
    return (
      <div className="event-grid">
        {list.map((event) => (
          <EventCard
            busy={busy}
            event={event}
            key={event.id}
            onAttendees={showAttendees}
            onDelete={removeEvent}
            onDetails={setSelectedEvent}
            onDeregister={leaveEvent}
            onEdit={setEditingEvent}
            onRegister={joinEvent}
            onToggle={toggleEvent}
            registered={registeredIds.has(event.id)}
            role={role}
          />
        ))}
      </div>
    );
  }
}

function EventControls({ filter, onFilter, onSearch, role, search }) {
  const choices = [
    ["all", "All events"],
    ["open", "Open spots"],
    ["full", "Full"],
    ["closed", "Closed"],
  ];
  return (
    <div className="event-controls">
      <div className="filter-tabs" role="group" aria-label="Filter events">
        {choices.map(([value, label]) => (
          <button
            aria-pressed={filter === value}
            className={filter === value ? "filter-tab filter-active" : "filter-tab"}
            key={value}
            onClick={() => onFilter(value)}
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
      <label className="search-field">
        <Search size={17} />
        <input onChange={(event) => onSearch(event.target.value)} placeholder={role === "organizer" ? "Search your events" : "Search events or hosts"} value={search} />
        {search && <button aria-label="Clear search" onClick={() => onSearch("")} type="button"><X size={15} /></button>}
      </label>
    </div>
  );
}

function EmptyState({ icon, title, text, actionLabel, onAction }) {
  return (
    <div className="empty-state">
      <span className="empty-icon">{icon}</span>
      <h3>{title}</h3>
      <p>{text}</p>
      {actionLabel && onAction && <button className="button button-primary" onClick={onAction} type="button">{actionLabel}<ChevronRight size={16} /></button>}
    </div>
  );
}

export default App;
