-- Apply once in the Supabase SQL editor. Registration mutations go through
-- these functions so seat checks and writes are serialized per event.

create or replace function public.campusconnect_register(
    p_user_id uuid,
    p_event_id uuid
)
returns setof public.registrations
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    event_row public.events%rowtype;
    registration_row public.registrations%rowtype;
begin
    select * into event_row
    from public.events
    where id = p_event_id
    for update;

    if not found then
        raise exception 'Event not found' using errcode = 'P0002';
    end if;

    if not exists (
        select 1 from public.users
        where id = p_user_id and lower(coalesce(role, 'student')) <> 'organizer'
    ) then
        raise exception 'Student profile not found' using errcode = 'P0001';
    end if;

    if lower(coalesce(event_row.status, '')) = 'closed' then
        raise exception 'Event is closed' using errcode = 'P0001';
    end if;

    if exists (
        select 1 from public.registrations
        where user_id = p_user_id and event_id = p_event_id
    ) then
        raise exception 'User is already registered for this event' using errcode = 'P0001';
    end if;

    if event_row.capacity is not null and (
        select count(*) from public.registrations where event_id = p_event_id
    ) >= event_row.capacity then
        raise exception 'Event is at capacity' using errcode = 'P0001';
    end if;

    insert into public.registrations (user_id, event_id)
    values (p_user_id, p_event_id)
    returning * into registration_row;

    return next registration_row;
    return;
end;
$$;

create or replace function public.campusconnect_deregister(
    p_user_id uuid,
    p_event_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    event_exists boolean;
begin
    select exists(select 1 from public.events where id = p_event_id)
    into event_exists;
    if not event_exists then
        raise exception 'Event not found' using errcode = 'P0002';
    end if;

    perform 1 from public.events where id = p_event_id for update;
    delete from public.registrations
    where user_id = p_user_id and event_id = p_event_id;
    return found;
end;
$$;

create or replace function public.campusconnect_update_event(
    p_event_id uuid,
    p_title text,
    p_capacity integer,
    p_status text
)
returns setof public.events
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
    event_row public.events%rowtype;
    registration_count bigint;
begin
    select * into event_row
    from public.events
    where id = p_event_id
    for update;

    if not found then
        raise exception 'Event not found' using errcode = 'P0002';
    end if;
    if p_capacity < 1 or p_title is null or length(trim(p_title)) = 0 then
        raise exception 'A title and positive capacity are required' using errcode = 'P0001';
    end if;
    if p_status not in ('open', 'closed') then
        raise exception 'Event status must be open or closed' using errcode = 'P0001';
    end if;

    select count(*) into registration_count
    from public.registrations where event_id = p_event_id;
    if p_capacity < registration_count then
        raise exception 'Capacity cannot be lower than registered students' using errcode = 'P0001';
    end if;

    return query
    update public.events
    set title = trim(p_title), capacity = p_capacity, status = p_status
    where id = p_event_id
    returning *;
end;
$$;

create or replace function public.campusconnect_delete_event(p_event_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
    perform 1 from public.events where id = p_event_id for update;
    if not found then
        raise exception 'Event not found' using errcode = 'P0002';
    end if;

    delete from public.registrations where event_id = p_event_id;
    delete from public.events where id = p_event_id;
    return true;
end;
$$;

revoke all on function public.campusconnect_register(uuid, uuid) from public;
revoke all on function public.campusconnect_deregister(uuid, uuid) from public;
revoke all on function public.campusconnect_update_event(uuid, text, integer, text) from public;
revoke all on function public.campusconnect_delete_event(uuid) from public;
grant execute on function public.campusconnect_register(uuid, uuid) to anon, authenticated, service_role;
grant execute on function public.campusconnect_deregister(uuid, uuid) to anon, authenticated, service_role;
grant execute on function public.campusconnect_update_event(uuid, text, integer, text) to anon, authenticated, service_role;
grant execute on function public.campusconnect_delete_event(uuid) to anon, authenticated, service_role;

-- Revoke direct writes so every registration change passes the locking checks.
drop policy if exists "Public can create registrations" on public.registrations;
revoke insert, update, delete on public.registrations from anon, authenticated;
grant select on public.registrations to anon, authenticated;

-- The app intentionally has no login; these policies match the public API's
-- existing access model. Event ownership is also checked by the Flask API.
drop policy if exists "CampusConnect API manages events" on public.events;
create policy "CampusConnect API manages events"
on public.events for all to anon, authenticated
using (true) with check (true);
grant select, insert, update, delete on public.events to anon, authenticated;
grant select on public.users to anon, authenticated;

notify pgrst, 'reload schema';
