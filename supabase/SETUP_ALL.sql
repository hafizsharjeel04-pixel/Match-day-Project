-- MatchDay: COMPLETE database setup. Paste this whole file into Supabase > SQL Editor and click Run.

-- =====================================================================
-- MatchDay — database schema (SRS v1.1)
-- Run this file FIRST in Supabase → SQL Editor.
-- Hierarchy: platform → venue_businesses → branches → courts → slots
-- =====================================================================

create extension if not exists btree_gist;
create extension if not exists pgcrypto;

-- ---------- Enums ----------------------------------------------------
do $$ begin
  create type global_role     as enum ('user','sub_admin','super_admin');
  create type business_status as enum ('draft','pending','published','suspended');
  create type branch_status   as enum ('active','closed','suspended');
  create type booking_status  as enum ('pending','confirmed','rejected','cancelled','completed','expired');
  create type rsvp_response   as enum ('in','out','maybe');
  create type review_status   as enum ('visible','hidden','removed');
  create type invite_status   as enum ('pending','accepted','declined','cancelled');
  create type report_status   as enum ('open','reviewing','actioned','dismissed');
  create type match_status    as enum ('scheduled','completed','cancelled');
exception when duplicate_object then null; end $$;

-- ---------- Platform settings ----------------------------------------
create table if not exists platform_settings (
  id                  int primary key default 1 check (id = 1),
  hold_minutes        int  not null default 15 check (hold_minutes between 1 and 1440),
  max_pending_per_user int not null default 5  check (max_pending_per_user between 1 and 100),
  invite_link_days    int  not null default 7  check (invite_link_days between 1 and 90),
  timezone            text not null default 'Asia/Karachi',
  updated_at          timestamptz not null default now()
);
insert into platform_settings (id) values (1) on conflict do nothing;

-- ---------- Reference data -------------------------------------------
create table if not exists areas (
  id         uuid primary key default gen_random_uuid(),
  name       text not null unique,
  city       text not null default 'Karachi',
  is_active  boolean not null default true
);

create table if not exists activities (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique,
  slug        text not null unique,
  icon        text,
  default_team_size int,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now()
);

-- ---------- Users ----------------------------------------------------
create table if not exists profiles (
  id             uuid primary key references auth.users(id) on delete cascade,
  display_name   text not null default 'Player' check (char_length(display_name) between 1 and 60),
  avatar_url     text,
  preferred_area_id uuid references areas(id) on delete set null,
  sports         uuid[] not null default '{}',          -- preferred activity ids
  playing_position text check (char_length(playing_position) <= 40),      -- self-reported
  experience     text check (char_length(experience) <= 40),    -- self-reported
  bio            text check (char_length(bio) <= 500),
  availability_note text check (char_length(availability_note) <= 120),
  discoverable   boolean not null default false,
  global_role    global_role not null default 'user',
  is_active      boolean not null default true,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);

-- ---------- Venues: business → branch → court ------------------------
create table if not exists venue_businesses (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 2 and 100),
  description  text check (char_length(description) <= 2000),
  logo_url     text,
  owner_id     uuid references profiles(id) on delete set null,   -- primary Sub-Admin
  status       business_status not null default 'draft',
  status_reason text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists venue_admins (
  business_id  uuid not null references venue_businesses(id) on delete cascade,
  user_id      uuid not null references profiles(id) on delete cascade,
  assigned_by  uuid references profiles(id) on delete set null,
  assigned_at  timestamptz not null default now(),
  primary key (business_id, user_id)
);

create table if not exists branches (
  id           uuid primary key default gen_random_uuid(),
  business_id  uuid not null references venue_businesses(id) on delete cascade,
  name         text not null check (char_length(name) between 2 and 100),
  address      text not null check (char_length(address) between 3 and 300),
  area_id      uuid not null references areas(id),
  latitude     double precision,
  longitude    double precision,
  contact_phone text check (char_length(contact_phone) <= 30),
  contact_email text check (char_length(contact_email) <= 120),
  facilities   text[] not null default '{}',
  photos       text[] not null default '{}',
  hours_note   text check (char_length(hours_note) <= 200),
  status       branch_status not null default 'active',
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index if not exists branches_business_idx on branches(business_id);
create index if not exists branches_area_idx on branches(area_id);

create table if not exists courts (
  id          uuid primary key default gen_random_uuid(),
  branch_id   uuid not null references branches(id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 60),
  format      text check (char_length(format) <= 40),   -- e.g. "5-a-side"
  capacity    int check (capacity between 1 and 100),
  is_indoor   boolean not null default false,
  is_active   boolean not null default true,
  created_at  timestamptz not null default now(),
  unique (branch_id, name)
);
create index if not exists courts_branch_idx on courts(branch_id);

create table if not exists court_activities (
  court_id    uuid not null references courts(id) on delete cascade,
  activity_id uuid not null references activities(id) on delete restrict,
  primary key (court_id, activity_id)
);

-- Weekly recurring schedule per court (day_of_week: 0 = Sunday … 6 = Saturday).
-- close_time <= open_time means the schedule runs past midnight.
create table if not exists availability_rules (
  id           uuid primary key default gen_random_uuid(),
  court_id     uuid not null references courts(id) on delete cascade,
  day_of_week  smallint not null check (day_of_week between 0 and 6),
  open_time    time not null,
  close_time   time not null,
  slot_minutes int  not null check (slot_minutes between 15 and 480),
  price        numeric(10,2) not null check (price >= 0),
  created_at   timestamptz not null default now()
);
create index if not exists availability_rules_court_idx on availability_rules(court_id, day_of_week);

-- Closures / maintenance. court_id null = whole branch closed.
create table if not exists availability_exceptions (
  id          uuid primary key default gen_random_uuid(),
  branch_id   uuid not null references branches(id) on delete cascade,
  court_id    uuid references courts(id) on delete cascade,
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  reason      text check (char_length(reason) <= 200),
  created_by  uuid references profiles(id) on delete set null,
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at)
);
create index if not exists availability_exceptions_branch_idx on availability_exceptions(branch_id, starts_at);

-- ---------- Bookings -------------------------------------------------
create table if not exists bookings (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references profiles(id) on delete restrict,
  business_id    uuid not null references venue_businesses(id) on delete restrict,
  branch_id      uuid not null references branches(id) on delete restrict,
  court_id       uuid not null references courts(id) on delete restrict,
  activity_id    uuid not null references activities(id) on delete restrict,
  starts_at      timestamptz not null,
  ends_at        timestamptz not null,
  price          numeric(10,2) not null,                 -- price snapshot (BR-07)
  status         booking_status not null default 'pending',
  hold_expires_at timestamptz,
  status_reason  text check (char_length(status_reason) <= 300),
  decided_by     uuid references profiles(id) on delete set null,
  decided_at     timestamptz,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now(),
  check (ends_at > starts_at),
  -- BR-03 / FR-VEN-07: one court can never have two active (pending or confirmed)
  -- reservations overlapping in time. Enforced by the database itself.
  constraint bookings_no_overlap exclude using gist (
    court_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending','confirmed'))
);
create index if not exists bookings_user_idx   on bookings(user_id, starts_at desc);
create index if not exists bookings_branch_idx on bookings(branch_id, starts_at desc);
create index if not exists bookings_court_idx  on bookings(court_id, starts_at);

-- ---------- Squads & matches ----------------------------------------
create table if not exists squads (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 2 and 60),
  description  text check (char_length(description) <= 500),
  logo_url     text,
  captain_id   uuid not null references profiles(id) on delete restrict,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists squad_memberships (
  squad_id   uuid not null references squads(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  role       text not null default 'member' check (role in ('captain','member')),
  status     text not null default 'active' check (status in ('active','removed','left')),
  joined_at  timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (squad_id, user_id)
);
create index if not exists squad_memberships_user_idx on squad_memberships(user_id);

create table if not exists squad_invites (
  id          uuid primary key default gen_random_uuid(),
  squad_id    uuid not null references squads(id) on delete cascade,
  token       text not null unique default encode(gen_random_bytes(18), 'hex'),
  created_by  uuid references profiles(id) on delete set null,
  expires_at  timestamptz,
  max_uses    int check (max_uses > 0),
  uses        int not null default 0,
  revoked_at  timestamptz,
  created_at  timestamptz not null default now()
);

create table if not exists matches (
  id            uuid primary key default gen_random_uuid(),
  squad_id      uuid not null references squads(id) on delete cascade,
  booking_id    uuid not null unique references bookings(id) on delete restrict,
  activity_id   uuid not null references activities(id),
  branch_id     uuid not null references branches(id),
  court_id      uuid not null references courts(id),
  starts_at     timestamptz not null,
  ends_at       timestamptz not null,
  title         text check (char_length(title) <= 80),
  notes         text check (char_length(notes) <= 500),
  team_size     int check (team_size between 1 and 50),
  rsvp_deadline timestamptz,
  status        match_status not null default 'scheduled',
  created_by    uuid references profiles(id) on delete set null,
  created_at    timestamptz not null default now()
);
create index if not exists matches_squad_idx on matches(squad_id, starts_at);

-- Direct invitations to a specific user (to join a squad or a match).
create table if not exists invitations (
  id          uuid primary key default gen_random_uuid(),
  kind        text not null check (kind in ('squad','match')),
  squad_id    uuid not null references squads(id) on delete cascade,
  match_id    uuid references matches(id) on delete cascade,
  user_id     uuid not null references profiles(id) on delete cascade,
  invited_by  uuid references profiles(id) on delete set null,
  message     text check (char_length(message) <= 300),
  status      invite_status not null default 'pending',
  created_at  timestamptz not null default now(),
  responded_at timestamptz,
  check ((kind = 'match') = (match_id is not null))
);
create unique index if not exists invitations_unique_pending
  on invitations(kind, squad_id, coalesce(match_id, '00000000-0000-0000-0000-000000000000'::uuid), user_id)
  where status = 'pending';
create index if not exists invitations_user_idx on invitations(user_id, status);

-- One current RSVP per user per match (FR-MATCH-06).
create table if not exists rsvps (
  match_id   uuid not null references matches(id) on delete cascade,
  user_id    uuid not null references profiles(id) on delete cascade,
  response   rsvp_response not null,
  updated_at timestamptz not null default now(),
  primary key (match_id, user_id)
);

-- ---------- Reviews, reports, notifications, audit -------------------
create table if not exists venue_reviews (
  id            uuid primary key default gen_random_uuid(),
  reviewer_id   uuid not null references profiles(id) on delete cascade,
  booking_id    uuid not null unique references bookings(id) on delete cascade,  -- one per booking
  business_id   uuid not null references venue_businesses(id) on delete cascade,
  branch_id     uuid not null references branches(id) on delete cascade,
  stars         smallint not null check (stars between 1 and 5),
  comment       text check (char_length(comment) <= 1000),
  owner_response text check (char_length(owner_response) <= 1000),
  owner_responded_at timestamptz,
  status        review_status not null default 'visible',
  moderation_reason text,
  created_at    timestamptz not null default now()
);
create index if not exists venue_reviews_branch_idx on venue_reviews(branch_id, status);

create table if not exists player_reviews (
  id            uuid primary key default gen_random_uuid(),
  reviewer_id   uuid not null references profiles(id) on delete cascade,
  target_id     uuid not null references profiles(id) on delete cascade,
  match_id      uuid not null references matches(id) on delete cascade,
  stars         smallint not null check (stars between 1 and 5),
  comment       text check (char_length(comment) <= 500),
  status        review_status not null default 'visible',
  moderation_reason text,
  created_at    timestamptz not null default now(),
  unique (reviewer_id, target_id, match_id),
  check (reviewer_id <> target_id)
);
create index if not exists player_reviews_target_idx on player_reviews(target_id, status);

create table if not exists reports (
  id            uuid primary key default gen_random_uuid(),
  reporter_id   uuid not null references profiles(id) on delete cascade,
  target_type   text not null check (target_type in ('venue_review','player_review','profile','branch','squad')),
  target_id     uuid not null,
  reason        text not null check (reason in ('abusive','fake','irrelevant','retaliatory','spam','other')),
  details       text check (char_length(details) <= 1000),
  status        report_status not null default 'open',
  resolved_by   uuid references profiles(id) on delete set null,
  resolution_note text,
  created_at    timestamptz not null default now(),
  resolved_at   timestamptz
);

create table if not exists notifications (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references profiles(id) on delete cascade,
  title       text not null,
  body        text,
  link        text,
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists notifications_user_idx on notifications(user_id, created_at desc);

create table if not exists audit_logs (
  id          bigint generated always as identity primary key,
  actor_id    uuid references profiles(id) on delete set null,
  action      text not null,
  entity_type text not null,
  entity_id   text,
  details     jsonb not null default '{}',
  created_at  timestamptz not null default now()
);
create index if not exists audit_logs_created_idx on audit_logs(created_at desc);

-- ---------- updated_at triggers -------------------------------------
create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;

do $$ declare t text; begin
  foreach t in array array['profiles','venue_businesses','branches','bookings','squads','squad_memberships'] loop
    execute format('drop trigger if exists trg_touch on %I', t);
    execute format('create trigger trg_touch before update on %I for each row execute function touch_updated_at()', t);
  end loop;
end $$;
-- =====================================================================
-- MatchDay — helper functions and business logic (run SECOND)
-- All sensitive writes go through these functions, which check the
-- caller's role and ownership on the server (SRS 3.5).
-- =====================================================================

-- ---------- New user → profile --------------------------------------
create or replace function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, display_name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data->>'display_name'), ''), split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function handle_new_user();

-- ---------- Permission helpers --------------------------------------
create or replace function is_super_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and global_role = 'super_admin' and is_active);
$$;

create or replace function is_active_user() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and is_active);
$$;

create or replace function manages_business(p_business uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_super_admin() or exists (
    select 1 from venue_admins va join profiles p on p.id = va.user_id
    where va.business_id = p_business and va.user_id = auth.uid()
      and p.is_active and p.global_role in ('sub_admin','super_admin'));
$$;

create or replace function manages_branch(p_branch uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select manages_business((select business_id from branches where id = p_branch));
$$;

create or replace function manages_court(p_court uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select manages_branch((select branch_id from courts where id = p_court));
$$;

create or replace function branch_is_public(p_branch uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from branches b join venue_businesses vb on vb.id = b.business_id
                 where b.id = p_branch and b.status <> 'suspended' and vb.status = 'published');
$$;

create or replace function is_squad_member(p_squad uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from squad_memberships
                 where squad_id = p_squad and user_id = auth.uid() and status = 'active');
$$;

create or replace function is_squad_captain(p_squad uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from squads where id = p_squad and captain_id = auth.uid());
$$;

create or replace function can_view_match(p_match uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_super_admin()
      or exists (select 1 from matches m where m.id = p_match and is_squad_member(m.squad_id))
      or exists (select 1 from invitations i where i.match_id = p_match and i.user_id = auth.uid()
                 and i.status in ('pending','accepted'));
$$;

-- Users who may RSVP: active squad members + accepted match invitees.
create or replace function can_rsvp(p_match uuid, p_user uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from matches m join squad_memberships sm on sm.squad_id = m.squad_id
                 where m.id = p_match and sm.user_id = p_user and sm.status = 'active')
      or exists (select 1 from invitations i where i.match_id = p_match and i.user_id = p_user
                 and i.status = 'accepted');
$$;

-- ---------- Audit & notifications -----------------------------------
create or replace function log_action(p_action text, p_entity_type text, p_entity_id text, p_details jsonb default '{}')
returns void language sql security definer set search_path = public as $$
  insert into audit_logs (actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), p_action, p_entity_type, p_entity_id, coalesce(p_details, '{}'));
$$;

create or replace function notify(p_user uuid, p_title text, p_body text, p_link text)
returns void language sql security definer set search_path = public as $$
  insert into notifications (user_id, title, body, link) values (p_user, p_title, p_body, p_link);
$$;

create or replace function notify_business_admins(p_business uuid, p_title text, p_body text, p_link text)
returns void language sql security definer set search_path = public as $$
  insert into notifications (user_id, title, body, link)
  select va.user_id, p_title, p_body, p_link from venue_admins va where va.business_id = p_business;
$$;

-- ---------- Profile guard: users cannot raise their own role --------
create or replace function guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (new.global_role is distinct from old.global_role or new.is_active is distinct from old.is_active)
     and auth.uid() is not null and not is_super_admin() then
    raise exception 'Only the Super Admin can change roles or account status';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_profile on profiles;
create trigger trg_guard_profile before update on profiles for each row execute function guard_profile_update();

-- ---------- Business guard: Sub-Admins cannot publish or reassign ---
create or replace function guard_business_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_super_admin() then
    if new.status is distinct from old.status then
      -- a Sub-Admin may only move draft → pending (submit for approval)
      if not (old.status = 'draft' and new.status = 'pending') then
        raise exception 'Only the Super Admin can change publication status';
      end if;
    end if;
    if new.owner_id is distinct from old.owner_id then
      raise exception 'Only the Super Admin can change the business owner';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_business on venue_businesses;
create trigger trg_guard_business before update on venue_businesses for each row execute function guard_business_update();

-- Sub-Admins cannot un-suspend a branch the Super Admin suspended.
create or replace function guard_branch_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_super_admin()
     and (old.status = 'suspended' or new.status = 'suspended')
     and new.status is distinct from old.status then
    raise exception 'Only the Super Admin can suspend or un-suspend a branch';
  end if;
  if new.business_id is distinct from old.business_id and not is_super_admin() then
    raise exception 'A branch cannot be moved to another business';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_branch on branches;
create trigger trg_guard_branch before update on branches for each row execute function guard_branch_update();

-- ---------- Status housekeeping -------------------------------------
-- Expires stale pending holds, completes past bookings and matches.
-- Called at the start of booking-related actions and by pages; can also
-- be scheduled with pg_cron (see README).
create or replace function refresh_statuses() returns void
language plpgsql security definer set search_path = public as $$
begin
  update bookings set status = 'expired', status_reason = 'Pending hold expired without venue decision'
   where status = 'pending' and hold_expires_at < now();
  update bookings set status = 'completed'
   where status = 'confirmed' and ends_at <= now();
  update matches m set status = 'completed'
   where m.status = 'scheduled' and m.ends_at <= now()
     and exists (select 1 from bookings b where b.id = m.booking_id and b.status = 'completed');
  update matches m set status = 'cancelled'
   where m.status = 'scheduled'
     and exists (select 1 from bookings b where b.id = m.booking_id and b.status in ('cancelled','rejected','expired'));
end $$;

-- ---------- Slots ----------------------------------------------------
-- Returns every slot of one court on one local date with its status:
-- free | held | booked | closed | past
create or replace function get_court_slots(p_court uuid, p_date date)
returns table (starts_at timestamptz, ends_at timestamptz, price numeric, status text)
language plpgsql stable security definer set search_path = public as $$
declare
  tz text := (select timezone from platform_settings where id = 1);
  v_branch uuid;
begin
  select c.branch_id into v_branch from courts c
   where c.id = p_court and c.is_active
     and (branch_is_public(c.branch_id) or manages_court(p_court));
  if v_branch is null then return; end if;
  if (select br.status from branches br where br.id = v_branch) <> 'active' then return; end if;

  return query
  with rules as (
    select r.slot_minutes, r.price,
           ((p_date + r.open_time) at time zone tz) as open_ts,
           ((p_date + r.close_time + case when r.close_time <= r.open_time then interval '1 day' else interval '0' end)
             at time zone tz) as close_ts
      from availability_rules r
     where r.court_id = p_court and r.day_of_week = extract(dow from p_date)::int
  ), s as (
    select g as s_start, g + make_interval(mins => rules.slot_minutes) as s_end, rules.price as s_price
      from rules,
           generate_series(rules.open_ts, rules.close_ts - make_interval(mins => rules.slot_minutes),
                           make_interval(mins => rules.slot_minutes)) g
  )
  select s.s_start, s.s_end, s.s_price,
    case
      when exists (select 1 from availability_exceptions e
                   where e.branch_id = v_branch and (e.court_id is null or e.court_id = p_court)
                     and tstzrange(e.starts_at, e.ends_at) && tstzrange(s.s_start, s.s_end)) then 'closed'
      when exists (select 1 from bookings b where b.court_id = p_court and b.status = 'confirmed'
                     and tstzrange(b.starts_at, b.ends_at) && tstzrange(s.s_start, s.s_end)) then 'booked'
      when exists (select 1 from bookings b where b.court_id = p_court and b.status = 'pending'
                     and b.hold_expires_at > now()
                     and tstzrange(b.starts_at, b.ends_at) && tstzrange(s.s_start, s.s_end)) then 'held'
      when s.s_start <= now() then 'past'
      else 'free'
    end
  from s
  order by s.s_start;
end $$;

-- ---------- Booking lifecycle ---------------------------------------
create or replace function create_booking(p_court uuid, p_activity uuid, p_starts_at timestamptz)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  tz text := (select timezone from platform_settings where id = 1);
  v_hold int := (select hold_minutes from platform_settings where id = 1);
  v_max  int := (select max_pending_per_user from platform_settings where id = 1);
  v_court record;
  v_slot record;
  v_local_date date;
  v_id uuid;
begin
  if auth.uid() is null or not is_active_user() then raise exception 'Please log in to book'; end if;

  select c.id, c.branch_id, b.business_id into v_court
    from courts c join branches b on b.id = c.branch_id join venue_businesses vb on vb.id = b.business_id
   where c.id = p_court and c.is_active and b.status = 'active' and vb.status = 'published';
  if v_court.id is null then raise exception 'This court is not available for booking'; end if;

  if not exists (select 1 from court_activities where court_id = p_court and activity_id = p_activity) then
    raise exception 'This court does not support the selected activity';            -- BR-02
  end if;

  -- release expired holds so the slot can be re-used (BR-09)
  update bookings set status = 'expired', status_reason = 'Pending hold expired without venue decision'
   where court_id = p_court and status = 'pending' and hold_expires_at < now();

  if (select count(*) from bookings where user_id = auth.uid() and status = 'pending') >= v_max then
    raise exception 'You already have % pending requests. Please wait for a decision first.', v_max;
  end if;

  -- server-side re-check of the slot (BR-04). Slots after midnight belong to the previous day's schedule.
  v_local_date := (p_starts_at at time zone tz)::date;
  select * into v_slot from (
    select * from get_court_slots(p_court, v_local_date)
    union all
    select * from get_court_slots(p_court, v_local_date - 1)
  ) x where x.starts_at = p_starts_at limit 1;

  if v_slot.starts_at is null then raise exception 'That time is not a valid slot for this court'; end if;
  if v_slot.status <> 'free' then raise exception 'Sorry, this slot is no longer available'; end if;

  begin
    insert into bookings (user_id, business_id, branch_id, court_id, activity_id, starts_at, ends_at, price,
                          status, hold_expires_at)
    values (auth.uid(), v_court.business_id, v_court.branch_id, p_court, p_activity, v_slot.starts_at, v_slot.ends_at,
            v_slot.price, 'pending', now() + make_interval(mins => v_hold))
    returning id into v_id;
  exception when exclusion_violation then
    raise exception 'Sorry, this slot was just taken by someone else';                -- AT-07
  end;

  perform notify_business_admins(v_court.business_id, 'New booking request',
    'A new booking request is waiting for your decision.', '/manage/bookings');
  return v_id;
end $$;

create or replace function decide_booking(p_booking uuid, p_confirm boolean, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v record;
begin
  perform refresh_statuses();
  select * into v from bookings where id = p_booking for update;
  if v.id is null or not manages_branch(v.branch_id) then raise exception 'Not allowed'; end if;
  if v.status <> 'pending' then raise exception 'Only pending requests can be decided (current status: %)', v.status; end if;
  if not p_confirm and coalesce(trim(p_reason), '') = '' then raise exception 'Please give a reason for rejecting'; end if;

  update bookings set status = case when p_confirm then 'confirmed'::booking_status else 'rejected'::booking_status end,
         status_reason = nullif(trim(p_reason), ''), decided_by = auth.uid(), decided_at = now(), hold_expires_at = null
   where id = p_booking;

  perform notify(v.user_id,
    case when p_confirm then 'Booking confirmed' else 'Booking rejected' end,
    case when p_confirm then 'Your booking request has been confirmed by the venue.'
         else 'Your booking request was rejected: ' || p_reason end,
    '/bookings/' || p_booking);
  perform log_action(case when p_confirm then 'booking.confirm' else 'booking.reject' end, 'booking', p_booking::text,
                     jsonb_build_object('reason', p_reason));
end $$;

create or replace function cancel_booking(p_booking uuid, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
declare v record; v_is_owner boolean; v_is_manager boolean;
begin
  perform refresh_statuses();
  select * into v from bookings where id = p_booking for update;
  if v.id is null then raise exception 'Booking not found'; end if;
  v_is_owner := v.user_id = auth.uid();
  v_is_manager := manages_branch(v.branch_id);
  if not (v_is_owner or v_is_manager) then raise exception 'Not allowed'; end if;
  if v.status not in ('pending','confirmed') then raise exception 'This booking can no longer be cancelled'; end if;
  if v.starts_at <= now() then raise exception 'A booking that has already started cannot be cancelled'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'Please give a reason'; end if;

  update bookings set status = 'cancelled', status_reason = trim(p_reason), decided_by = auth.uid(), decided_at = now(),
         hold_expires_at = null
   where id = p_booking;
  update matches set status = 'cancelled' where booking_id = p_booking and status = 'scheduled';

  if v_is_owner then
    perform notify_business_admins(v.business_id, 'Booking cancelled by customer', p_reason, '/manage/bookings');
  else
    perform notify(v.user_id, 'Booking cancelled by venue', p_reason, '/bookings/' || p_booking);
  end if;
  perform log_action('booking.cancel', 'booking', p_booking::text,
                     jsonb_build_object('reason', p_reason, 'by_owner', v_is_owner, 'override', is_super_admin() and not v_is_owner));
end $$;

-- ---------- Squads ---------------------------------------------------
create or replace function create_squad(p_name text, p_description text default null, p_logo_url text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if auth.uid() is null or not is_active_user() then raise exception 'Please log in'; end if;
  insert into squads (name, description, logo_url, captain_id) values (trim(p_name), p_description, p_logo_url, auth.uid())
  returning id into v_id;
  insert into squad_memberships (squad_id, user_id, role) values (v_id, auth.uid(), 'captain');
  return v_id;
end $$;

create or replace function create_squad_invite(p_squad uuid, p_days int default null, p_max_uses int default null)
returns text language plpgsql security definer set search_path = public as $$
declare v_token text; v_days int := coalesce(p_days, (select invite_link_days from platform_settings where id = 1));
begin
  if not is_squad_captain(p_squad) then raise exception 'Only the captain can create invite links'; end if;
  if (select count(*) from squad_invites where created_by = auth.uid() and created_at > now() - interval '1 hour') >= 20 then
    raise exception 'Too many invite links created. Please try again later.';
  end if;
  insert into squad_invites (squad_id, created_by, expires_at, max_uses)
  values (p_squad, auth.uid(), now() + make_interval(days => v_days), p_max_uses)
  returning token into v_token;
  return v_token;
end $$;

create or replace function revoke_squad_invite(p_invite uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_squad_captain((select squad_id from squad_invites where id = p_invite)) then raise exception 'Not allowed'; end if;
  update squad_invites set revoked_at = now() where id = p_invite and revoked_at is null;
end $$;

-- Safe preview of an invite link (squad name only) for the join page.
create or replace function preview_squad_invite(p_token text)
returns table (squad_id uuid, squad_name text, description text, member_count bigint, valid boolean)
language sql stable security definer set search_path = public as $$
  select s.id, s.name, s.description,
         (select count(*) from squad_memberships m where m.squad_id = s.id and m.status = 'active'),
         (i.revoked_at is null and (i.expires_at is null or i.expires_at > now())
          and (i.max_uses is null or i.uses < i.max_uses))
    from squad_invites i join squads s on s.id = i.squad_id
   where i.token = p_token;
$$;

create or replace function join_squad(p_token text)
returns uuid language plpgsql security definer set search_path = public as $$
declare i record;
begin
  if auth.uid() is null or not is_active_user() then raise exception 'Please log in'; end if;
  select * into i from squad_invites where token = p_token for update;
  if i.id is null or i.revoked_at is not null or (i.expires_at is not null and i.expires_at <= now())
     or (i.max_uses is not null and i.uses >= i.max_uses) then
    raise exception 'This invite link is invalid or has expired';
  end if;
  if exists (select 1 from squad_memberships where squad_id = i.squad_id and user_id = auth.uid() and status = 'active') then
    return i.squad_id;
  end if;
  if exists (select 1 from squad_memberships where squad_id = i.squad_id and user_id = auth.uid() and status = 'removed') then
    raise exception 'You were removed from this squad. Ask the captain to invite you directly.';
  end if;
  insert into squad_memberships (squad_id, user_id, role, status) values (i.squad_id, auth.uid(), 'member', 'active')
  on conflict (squad_id, user_id) do update set status = 'active', role = 'member', joined_at = now();
  update squad_invites set uses = uses + 1 where id = i.id;
  perform notify((select captain_id from squads where id = i.squad_id), 'New squad member',
                 (select display_name from profiles where id = auth.uid()) || ' joined your squad.', '/squads/' || i.squad_id);
  return i.squad_id;
end $$;

create or replace function remove_squad_member(p_squad uuid, p_user uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_squad_captain(p_squad) then raise exception 'Only the captain can remove members'; end if;
  if p_user = auth.uid() then raise exception 'Transfer captaincy before leaving the squad'; end if;
  update squad_memberships set status = 'removed' where squad_id = p_squad and user_id = p_user and status = 'active';
  perform log_action('squad.remove_member', 'squad', p_squad::text, jsonb_build_object('user', p_user));
end $$;

create or replace function leave_squad(p_squad uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if is_squad_captain(p_squad) then raise exception 'Transfer captaincy before leaving the squad'; end if;
  update squad_memberships set status = 'left' where squad_id = p_squad and user_id = auth.uid() and status = 'active';
end $$;

create or replace function transfer_captaincy(p_squad uuid, p_new_captain uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_squad_captain(p_squad) then raise exception 'Only the captain can transfer captaincy'; end if;
  if not exists (select 1 from squad_memberships where squad_id = p_squad and user_id = p_new_captain and status = 'active') then
    raise exception 'The new captain must be an active squad member';
  end if;
  perform set_config('matchday.allow_captain_change', 'on', true);
  update squads set captain_id = p_new_captain where id = p_squad;
  perform set_config('matchday.allow_captain_change', 'off', true);
  update squad_memberships set role = 'member' where squad_id = p_squad and user_id = auth.uid();
  update squad_memberships set role = 'captain' where squad_id = p_squad and user_id = p_new_captain;
  perform log_action('squad.transfer_captaincy', 'squad', p_squad::text,
                     jsonb_build_object('from', auth.uid(), 'to', p_new_captain));
  perform notify(p_new_captain, 'You are now captain', 'Captaincy of your squad was transferred to you.', '/squads/' || p_squad);
end $$;

-- ---------- Matches & RSVP ------------------------------------------
create or replace function create_match(p_squad uuid, p_booking uuid, p_title text default null, p_notes text default null,
                                        p_team_size int default null, p_rsvp_deadline timestamptz default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare b record; v_id uuid;
begin
  perform refresh_statuses();
  if not is_squad_captain(p_squad) then raise exception 'Only the captain can create matches'; end if;
  select * into b from bookings where id = p_booking;
  if b.id is null or b.user_id <> auth.uid() then raise exception 'Choose one of your own bookings'; end if;
  if b.status <> 'confirmed' then raise exception 'A match can only be linked to a confirmed booking'; end if;   -- FR-BOOK-12
  if exists (select 1 from matches where booking_id = p_booking) then raise exception 'This booking already has a match'; end if;
  if p_rsvp_deadline is not null and p_rsvp_deadline > b.starts_at then
    raise exception 'RSVP deadline must be before the match starts';
  end if;

  insert into matches (squad_id, booking_id, activity_id, branch_id, court_id, starts_at, ends_at, title, notes,
                       team_size, rsvp_deadline, created_by)
  values (p_squad, p_booking, b.activity_id, b.branch_id, b.court_id, b.starts_at, b.ends_at, p_title, p_notes,
          p_team_size, coalesce(p_rsvp_deadline, b.starts_at), auth.uid())
  returning id into v_id;

  insert into rsvps (match_id, user_id, response) values (v_id, auth.uid(), 'in');
  insert into notifications (user_id, title, body, link)
  select sm.user_id, 'New match', 'Your squad has a new match. Please RSVP.', '/matches/' || v_id
    from squad_memberships sm where sm.squad_id = p_squad and sm.status = 'active' and sm.user_id <> auth.uid();
  return v_id;
end $$;

create or replace function set_rsvp(p_match uuid, p_response rsvp_response)
returns void language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from matches where id = p_match;
  if m.id is null or not can_rsvp(p_match, auth.uid()) then raise exception 'You are not invited to this match'; end if;
  if m.status <> 'scheduled' then raise exception 'This match is no longer open for RSVP'; end if;
  if now() > coalesce(m.rsvp_deadline, m.starts_at) then raise exception 'The RSVP deadline has passed'; end if;
  insert into rsvps (match_id, user_id, response) values (p_match, auth.uid(), p_response)
  on conflict (match_id, user_id) do update set response = excluded.response, updated_at = now();   -- FR-MATCH-06
end $$;

-- ---------- Direct invitations (player discovery) -------------------
create or replace function invite_player(p_user uuid, p_squad uuid, p_match uuid default null, p_message text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_kind text := case when p_match is null then 'squad' else 'match' end;
begin
  if not is_squad_captain(p_squad) then raise exception 'Only the captain can send invitations'; end if;
  if p_user = auth.uid() then raise exception 'You cannot invite yourself'; end if;
  if not exists (select 1 from profiles where id = p_user and is_active) then raise exception 'Player not found'; end if;
  if p_match is not null and not exists (select 1 from matches where id = p_match and squad_id = p_squad and status = 'scheduled') then
    raise exception 'Match not found or not open';
  end if;
  if v_kind = 'squad' and exists (select 1 from squad_memberships where squad_id = p_squad and user_id = p_user and status = 'active') then
    raise exception 'This player is already in your squad';
  end if;
  if (select count(*) from invitations where invited_by = auth.uid() and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Too many invitations sent. Please try again later.';
  end if;
  insert into invitations (kind, squad_id, match_id, user_id, invited_by, message)
  values (v_kind, p_squad, p_match, p_user, auth.uid(), p_message)
  returning id into v_id;
  perform notify(p_user,
    case when v_kind = 'squad' then 'Squad invitation' else 'Match invitation' end,
    (select display_name from profiles where id = auth.uid()) || ' invited you to ' ||
      case when v_kind = 'squad' then 'join their squad.' else 'play in a match.' end,
    '/dashboard/invitations');
  return v_id;
exception when unique_violation then
  raise exception 'An invitation is already pending for this player';
end $$;

create or replace function respond_invitation(p_invitation uuid, p_accept boolean)
returns void language plpgsql security definer set search_path = public as $$
declare i record;
begin
  select * into i from invitations where id = p_invitation for update;
  if i.id is null or i.user_id <> auth.uid() then raise exception 'Invitation not found'; end if;
  if i.status <> 'pending' then raise exception 'This invitation was already answered'; end if;
  update invitations set status = case when p_accept then 'accepted'::invite_status else 'declined'::invite_status end,
         responded_at = now() where id = p_invitation;
  if p_accept and i.kind = 'squad' then
    insert into squad_memberships (squad_id, user_id, role, status) values (i.squad_id, auth.uid(), 'member', 'active')
    on conflict (squad_id, user_id) do update set status = 'active', role = 'member', joined_at = now();
  elsif p_accept and i.kind = 'match' then
    if exists (select 1 from matches where id = i.match_id and status = 'scheduled'
               and now() <= coalesce(rsvp_deadline, starts_at)) then
      insert into rsvps (match_id, user_id, response) values (i.match_id, auth.uid(), 'in')
      on conflict (match_id, user_id) do update set response = 'in', updated_at = now();
    end if;
  end if;
  perform notify(i.invited_by, case when p_accept then 'Invitation accepted' else 'Invitation declined' end,
                 (select display_name from profiles where id = auth.uid()) ||
                   case when p_accept then ' accepted your invitation.' else ' declined your invitation.' end,
                 case when i.kind = 'match' then '/matches/' || i.match_id else '/squads/' || i.squad_id end);
end $$;

-- ---------- Reviews --------------------------------------------------
create or replace function submit_venue_review(p_booking uuid, p_stars int, p_comment text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare b record; v_id uuid;
begin
  perform refresh_statuses();
  select * into b from bookings where id = p_booking;
  if b.id is null or b.user_id <> auth.uid() then raise exception 'You can only review your own bookings'; end if;
  if b.status <> 'completed' then raise exception 'You can review a venue only after a completed booking'; end if;  -- AT-13
  if (select count(*) from venue_reviews where reviewer_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many reviews. Please try again later.';
  end if;
  insert into venue_reviews (reviewer_id, booking_id, business_id, branch_id, stars, comment)
  values (auth.uid(), p_booking, b.business_id, b.branch_id, p_stars, nullif(trim(p_comment), ''))
  returning id into v_id;
  return v_id;
exception when unique_violation then
  raise exception 'You have already reviewed this booking';
end $$;

create or replace function respond_to_venue_review(p_review uuid, p_response text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not manages_branch((select branch_id from venue_reviews where id = p_review)) then raise exception 'Not allowed'; end if;
  update venue_reviews set owner_response = nullif(trim(p_response), ''), owner_responded_at = now() where id = p_review;
end $$;

-- Players who may be rated by the caller in a match: both RSVP'd "In" and the match is completed.
create or replace function rateable_players(p_match uuid)
returns table (user_id uuid, display_name text, avatar_url text, already_rated boolean)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.avatar_url,
         exists (select 1 from player_reviews pr where pr.match_id = p_match and pr.reviewer_id = auth.uid() and pr.target_id = p.id)
    from rsvps r join profiles p on p.id = r.user_id
   where r.match_id = p_match and r.response = 'in' and r.user_id <> auth.uid()
     and exists (select 1 from matches m where m.id = p_match and m.status = 'completed')
     and exists (select 1 from rsvps me where me.match_id = p_match and me.user_id = auth.uid() and me.response = 'in');
$$;

create or replace function submit_player_review(p_match uuid, p_target uuid, p_stars int, p_comment text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  perform refresh_statuses();
  if p_target = auth.uid() then raise exception 'You cannot rate yourself'; end if;
  if not exists (select 1 from rateable_players(p_match) rp where rp.user_id = p_target) then
    raise exception 'You can only rate players who played with you in a completed match';            -- AT-14
  end if;
  insert into player_reviews (reviewer_id, target_id, match_id, stars, comment)
  values (auth.uid(), p_target, p_match, p_stars, nullif(trim(p_comment), ''))
  returning id into v_id;
  perform notify(p_target, 'You received a rating', 'A teammate rated you after a match.', '/players/' || p_target);
  return v_id;
exception when unique_violation then
  raise exception 'You have already rated this player for this match';
end $$;

-- ---------- Super Admin tools ---------------------------------------
create or replace function admin_list_users(p_search text default null)
returns table (id uuid, email text, display_name text, global_role global_role, is_active boolean, created_at timestamptz,
               businesses text)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  return query
  select p.id, u.email::text, p.display_name, p.global_role, p.is_active, p.created_at,
         (select string_agg(vb.name, ', ') from venue_admins va join venue_businesses vb on vb.id = va.business_id
           where va.user_id = p.id)
    from profiles p join auth.users u on u.id = p.id
   where p_search is null or p_search = '' or u.email ilike '%' || p_search || '%' or p.display_name ilike '%' || p_search || '%'
   order by p.created_at desc
   limit 200;
end $$;

create or replace function admin_set_user(p_user uuid, p_role global_role, p_active boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  if p_user = auth.uid() and (p_role <> 'super_admin' or not p_active) then
    raise exception 'You cannot remove your own Super Admin access';
  end if;
  update profiles set global_role = p_role, is_active = p_active where id = p_user;
  if p_role = 'user' then delete from venue_admins where user_id = p_user; end if;
  perform log_action('user.update', 'profile', p_user::text, jsonb_build_object('role', p_role, 'active', p_active));
end $$;

create or replace function admin_assign_business(p_user uuid, p_business uuid, p_assign boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  if p_assign then
    update profiles set global_role = 'sub_admin' where id = p_user and global_role = 'user';
    insert into venue_admins (business_id, user_id, assigned_by) values (p_business, p_user, auth.uid())
    on conflict do nothing;
    update venue_businesses set owner_id = coalesce(owner_id, p_user) where id = p_business;
    perform notify(p_user, 'Venue assigned', 'You can now manage a venue business from your dashboard.', '/manage');
  else
    delete from venue_admins where business_id = p_business and user_id = p_user;
    update venue_businesses set owner_id = null where id = p_business and owner_id = p_user;
  end if;
  perform log_action(case when p_assign then 'business.assign_admin' else 'business.revoke_admin' end,
                     'venue_business', p_business::text, jsonb_build_object('user', p_user));
end $$;

create or replace function admin_set_business_status(p_business uuid, p_status business_status, p_reason text default null)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  update venue_businesses set status = p_status, status_reason = p_reason where id = p_business;
  perform notify_business_admins(p_business, 'Business status changed', 'Your business is now ' || p_status ||
    coalesce(': ' || p_reason, '') , '/manage');
  perform log_action('business.status', 'venue_business', p_business::text,
                     jsonb_build_object('status', p_status, 'reason', p_reason));
end $$;

create or replace function admin_moderate_review(p_kind text, p_review uuid, p_status review_status, p_reason text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  if coalesce(trim(p_reason), '') = '' then raise exception 'A reason is required'; end if;
  if p_kind = 'venue_review' then
    update venue_reviews set status = p_status, moderation_reason = p_reason where id = p_review;
  elsif p_kind = 'player_review' then
    update player_reviews set status = p_status, moderation_reason = p_reason where id = p_review;
  else raise exception 'Unknown review type'; end if;
  perform log_action('review.moderate', p_kind, p_review::text, jsonb_build_object('status', p_status, 'reason', p_reason));
end $$;

create or replace function admin_resolve_report(p_report uuid, p_status report_status, p_note text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  update reports set status = p_status, resolution_note = p_note, resolved_by = auth.uid(),
         resolved_at = case when p_status in ('actioned','dismissed') then now() end
   where id = p_report;
  perform log_action('report.resolve', 'report', p_report::text, jsonb_build_object('status', p_status, 'note', p_note));
end $$;

create or replace function admin_platform_stats()
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  return jsonb_build_object(
    'users',            (select count(*) from profiles),
    'sub_admins',       (select count(*) from profiles where global_role = 'sub_admin'),
    'businesses',       (select count(*) from venue_businesses),
    'published',        (select count(*) from venue_businesses where status = 'published'),
    'pending_approval', (select count(*) from venue_businesses where status = 'pending'),
    'branches',         (select count(*) from branches),
    'courts',           (select count(*) from courts),
    'bookings_total',   (select count(*) from bookings),
    'bookings_30d',     (select count(*) from bookings where created_at > now() - interval '30 days'),
    'bookings_pending', (select count(*) from bookings where status = 'pending'),
    'squads',           (select count(*) from squads),
    'matches',          (select count(*) from matches),
    'venue_reviews',    (select count(*) from venue_reviews),
    'avg_venue_rating', (select round(avg(stars)::numeric, 2) from venue_reviews where status = 'visible'),
    'open_reports',     (select count(*) from reports where status in ('open','reviewing'))
  );
end $$;

-- Venue statistics for a Sub-Admin (one branch or all branches of a business).
create or replace function business_stats(p_business uuid, p_branch uuid default null)
returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  if not manages_business(p_business) then raise exception 'Not allowed'; end if;
  return (
    select jsonb_build_object(
      'pending',   count(*) filter (where status = 'pending' and hold_expires_at > now()),
      'confirmed_upcoming', count(*) filter (where status = 'confirmed' and starts_at > now()),
      'completed', count(*) filter (where status = 'completed'),
      'cancelled', count(*) filter (where status in ('cancelled','rejected','expired')),
      'revenue_completed', coalesce(sum(price) filter (where status = 'completed'), 0),
      'bookings_30d', count(*) filter (where created_at > now() - interval '30 days'),
      'avg_rating', (select round(avg(stars)::numeric, 2) from venue_reviews vr
                      where vr.business_id = p_business and vr.status = 'visible'
                        and (p_branch is null or vr.branch_id = p_branch)),
      'review_count', (select count(*) from venue_reviews vr
                      where vr.business_id = p_business and vr.status = 'visible'
                        and (p_branch is null or vr.branch_id = p_branch))
    )
    from bookings where business_id = p_business and (p_branch is null or branch_id = p_branch)
  );
end $$;

-- ---------- Public search -------------------------------------------
create or replace view branch_rating_stats with (security_invoker = true) as
  select branch_id, round(avg(stars)::numeric, 2) as avg_rating, count(*)::int as review_count
    from venue_reviews where status = 'visible' group by branch_id;

create or replace view player_rating_stats with (security_invoker = true) as
  select target_id as user_id, round(avg(stars)::numeric, 2) as avg_rating, count(*)::int as review_count
    from player_reviews where status = 'visible' group by target_id;

create or replace function search_branches(p_area uuid default null, p_activity uuid default null,
                                           p_min_price numeric default null, p_max_price numeric default null,
                                           p_min_rating numeric default null, p_sort text default 'rating',
                                           p_query text default null)
returns table (branch_id uuid, branch_name text, business_id uuid, business_name text, address text,
               area_id uuid, area_name text, photo text, avg_rating numeric, review_count int,
               min_price numeric, activities text[], branch_count bigint)
language sql stable security definer set search_path = public as $$
  with base as (
    select b.id as branch_id, b.name as branch_name, vb.id as business_id, vb.name as business_name, b.address,
           a.id as area_id, a.name as area_name, b.photos[1] as photo,
           coalesce(rs.avg_rating, 0) as avg_rating, coalesce(rs.review_count, 0) as review_count,
           (select min(r.price) from availability_rules r join courts c on c.id = r.court_id
             where c.branch_id = b.id and c.is_active
               and (p_activity is null or exists (select 1 from court_activities ca where ca.court_id = c.id and ca.activity_id = p_activity))) as min_price,
           (select array_agg(distinct act.name order by act.name) from courts c
              join court_activities ca on ca.court_id = c.id join activities act on act.id = ca.activity_id
             where c.branch_id = b.id and c.is_active and act.is_active) as activities,
           (select count(*) from branches b2 where b2.business_id = vb.id and b2.status = 'active') as branch_count
      from branches b
      join venue_businesses vb on vb.id = b.business_id and vb.status = 'published'
      join areas a on a.id = b.area_id
      left join branch_rating_stats rs on rs.branch_id = b.id
     where b.status = 'active'
       and (p_area is null or b.area_id = p_area)
       and (p_query is null or p_query = '' or vb.name ilike '%' || p_query || '%' or b.name ilike '%' || p_query || '%')
       and (p_activity is null or exists (select 1 from courts c join court_activities ca on ca.court_id = c.id
                                           where c.branch_id = b.id and c.is_active and ca.activity_id = p_activity))
  )
  select * from base
   where (p_min_price is null or min_price >= p_min_price)
     and (p_max_price is null or min_price <= p_max_price)
     and (p_min_rating is null or avg_rating >= p_min_rating)
   order by
     case when p_sort = 'price' then min_price end asc nulls last,
     case when p_sort <> 'price' then avg_rating end desc,     -- FR-SEARCH-05
     review_count desc,
     business_name, branch_name;
$$;

create or replace function search_players(p_area uuid default null, p_activity uuid default null,
                                          p_query text default null, p_sort text default 'rating')
returns table (id uuid, display_name text, avatar_url text, area_name text, playing_position text, experience text,
               availability_note text, sports text[], avg_rating numeric, review_count int)
language sql stable security definer set search_path = public as $$
  select p.id, p.display_name, p.avatar_url, a.name, p.playing_position, p.experience, p.availability_note,
         (select array_agg(act.name order by act.name) from activities act where act.id = any(p.sports)),
         coalesce(ps.avg_rating, 0), coalesce(ps.review_count, 0)
    from profiles p
    left join areas a on a.id = p.preferred_area_id
    left join player_rating_stats ps on ps.user_id = p.id
   where p.discoverable and p.is_active and auth.uid() is not null
     and (p_area is null or p.preferred_area_id = p_area)
     and (p_activity is null or p_activity = any(p.sports))
     and (p_query is null or p_query = '' or p.display_name ilike '%' || p_query || '%')
   order by case when p_sort = 'name' then p.display_name end,
            coalesce(ps.avg_rating, 0) desc, coalesce(ps.review_count, 0) desc, p.display_name
   limit 100;
$$;

-- ---------- Squad / match edits by captain --------------------------
-- Captaincy can only change through transfer_captaincy().
create or replace function guard_squad_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.captain_id is distinct from old.captain_id
     and coalesce(current_setting('matchday.allow_captain_change', true), '') <> 'on' then
    raise exception 'Use "transfer captaincy" to change the captain';
  end if;
  return new;
end $$;
drop trigger if exists trg_guard_squad on squads;
create trigger trg_guard_squad before update on squads for each row execute function guard_squad_update();

create or replace function update_match(p_match uuid, p_title text, p_notes text, p_team_size int,
                                        p_rsvp_deadline timestamptz)
returns void language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from matches where id = p_match;
  if m.id is null or not is_squad_captain(m.squad_id) then raise exception 'Only the captain can edit this match'; end if;
  if m.status <> 'scheduled' then raise exception 'Only scheduled matches can be edited'; end if;
  if p_rsvp_deadline is not null and p_rsvp_deadline > m.starts_at then
    raise exception 'RSVP deadline must be before the match starts';
  end if;
  update matches set title = p_title, notes = p_notes, team_size = p_team_size,
         rsvp_deadline = coalesce(p_rsvp_deadline, m.starts_at) where id = p_match;
end $$;

create or replace function cancel_match(p_match uuid)
returns void language plpgsql security definer set search_path = public as $$
declare m record;
begin
  select * into m from matches where id = p_match;
  if m.id is null or not is_squad_captain(m.squad_id) then raise exception 'Only the captain can cancel this match'; end if;
  if m.status <> 'scheduled' then raise exception 'This match is not scheduled'; end if;
  update matches set status = 'cancelled' where id = p_match;
  update invitations set status = 'cancelled' where match_id = p_match and status = 'pending';
  insert into notifications (user_id, title, body, link)
  select r.user_id, 'Match cancelled', 'A match you RSVP''d to was cancelled by the captain.', '/matches/' || p_match
    from rsvps r where r.match_id = p_match and r.user_id <> auth.uid();
end $$;

create or replace function cancel_invitation(p_invitation uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_squad_captain((select squad_id from invitations where id = p_invitation)) then raise exception 'Not allowed'; end if;
  update invitations set status = 'cancelled' where id = p_invitation and status = 'pending';
end $$;

-- ---------- More Super Admin actions (all logged) -------------------
create or replace function admin_create_business(p_name text, p_description text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid;
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  insert into venue_businesses (name, description, status) values (trim(p_name), p_description, 'draft') returning id into v_id;
  perform log_action('business.create', 'venue_business', v_id::text, jsonb_build_object('name', p_name));
  return v_id;
end $$;

create or replace function admin_set_branch_status(p_branch uuid, p_status branch_status)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not is_super_admin() then raise exception 'Not allowed'; end if;
  update branches set status = p_status where id = p_branch;
  perform log_action('branch.status', 'branch', p_branch::text, jsonb_build_object('status', p_status));
end $$;

create or replace function log_settings_change() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform log_action('settings.update', 'platform_settings', '1', to_jsonb(new) - 'updated_at');
  return new;
end $$;
drop trigger if exists trg_log_settings on platform_settings;
create trigger trg_log_settings after update on platform_settings for each row execute function log_settings_change();
-- =====================================================================
-- MatchDay — Row Level Security (run THIRD)
-- Data boundaries are enforced by the database, not only the UI.
-- =====================================================================

do $$ declare t text; begin
  foreach t in array array['platform_settings','areas','activities','profiles','venue_businesses','venue_admins',
    'branches','courts','court_activities','availability_rules','availability_exceptions','bookings','squads',
    'squad_memberships','squad_invites','matches','invitations','rsvps','venue_reviews','player_reviews','reports',
    'notifications','audit_logs'] loop
    execute format('alter table %I enable row level security', t);
  end loop;
end $$;

-- Helper to (re)create a policy idempotently
create or replace function _policy(p_table text, p_name text, p_cmd text, p_using text, p_check text default null)
returns void language plpgsql as $$
begin
  execute format('drop policy if exists %I on %I', p_name, p_table);
  execute format('create policy %I on %I for %s to anon, authenticated %s %s', p_name, p_table, p_cmd,
    case when p_using is not null then 'using (' || p_using || ')' else '' end,
    case when p_check is not null then 'with check (' || p_check || ')' else '' end);
end $$;

-- Platform settings / reference data
select _policy('platform_settings', 'settings_read',   'select', 'true');
select _policy('platform_settings', 'settings_update', 'update', 'is_super_admin()', 'is_super_admin()');
select _policy('areas',       'areas_read',  'select', 'true');
select _policy('areas',       'areas_write', 'all',    'is_super_admin()', 'is_super_admin()');
select _policy('activities',  'activities_read',  'select', 'true');
select _policy('activities',  'activities_write', 'all',    'is_super_admin()', 'is_super_admin()');

-- Profiles: signed-in users can see profiles (no email/phone stored here); users edit only themselves.
select _policy('profiles', 'profiles_read',   'select', 'auth.uid() is not null');
select _policy('profiles', 'profiles_update', 'update', 'id = auth.uid() or is_super_admin()', 'id = auth.uid() or is_super_admin()');

-- Businesses
select _policy('venue_businesses', 'business_read',   'select', 'status = ''published'' or manages_business(id)');
select _policy('venue_businesses', 'business_insert', 'insert', null, 'is_super_admin()');
select _policy('venue_businesses', 'business_update', 'update', 'manages_business(id)', 'manages_business(id)');
select _policy('venue_businesses', 'business_delete', 'delete', 'is_super_admin()');

select _policy('venue_admins', 'venue_admins_read', 'select', 'user_id = auth.uid() or is_super_admin()');
select _policy('venue_admins', 'venue_admins_write', 'all', 'is_super_admin()', 'is_super_admin()');

-- Branches
select _policy('branches', 'branch_read',   'select', 'branch_is_public(id) or manages_business(business_id)');
select _policy('branches', 'branch_insert', 'insert', null, 'manages_business(business_id)');
select _policy('branches', 'branch_update', 'update', 'manages_business(business_id)', 'manages_business(business_id)');
select _policy('branches', 'branch_delete', 'delete', 'is_super_admin()');

-- Courts & configuration
select _policy('courts', 'court_read',  'select', 'branch_is_public(branch_id) or manages_branch(branch_id)');
select _policy('courts', 'court_write', 'all',    'manages_branch(branch_id)', 'manages_branch(branch_id)');

select _policy('court_activities', 'ca_read',  'select', 'exists (select 1 from courts c where c.id = court_id and (branch_is_public(c.branch_id) or manages_branch(c.branch_id)))');
select _policy('court_activities', 'ca_write', 'all',    'manages_court(court_id)', 'manages_court(court_id)');

select _policy('availability_rules', 'rules_read',  'select', 'exists (select 1 from courts c where c.id = court_id and (branch_is_public(c.branch_id) or manages_branch(c.branch_id)))');
select _policy('availability_rules', 'rules_write', 'all',    'manages_court(court_id)', 'manages_court(court_id)');

select _policy('availability_exceptions', 'exc_read',  'select', 'branch_is_public(branch_id) or manages_branch(branch_id)');
select _policy('availability_exceptions', 'exc_write', 'all',    'manages_branch(branch_id)',
               'manages_branch(branch_id) and (court_id is null or exists (select 1 from courts c where c.id = court_id and c.branch_id = availability_exceptions.branch_id))');

-- Bookings: read own / managed; all writes go through create_booking / decide_booking / cancel_booking.
select _policy('bookings', 'booking_read', 'select', 'user_id = auth.uid() or manages_branch(branch_id)');

-- Squads
select _policy('squads', 'squad_read',   'select', 'is_squad_member(id) or is_super_admin()');
select _policy('squads', 'squad_update', 'update', 'is_squad_captain(id)', 'is_squad_captain(id)');
select _policy('squads', 'squad_delete', 'delete', 'is_squad_captain(id) or is_super_admin()');

select _policy('squad_memberships', 'membership_read', 'select', 'is_squad_member(squad_id) or user_id = auth.uid() or is_super_admin()');
select _policy('squad_invites', 'squad_invites_read', 'select', 'is_squad_captain(squad_id)');

-- Matches
select _policy('matches', 'match_read',   'select', 'can_view_match(id)');

select _policy('invitations', 'invitation_read', 'select', 'user_id = auth.uid() or invited_by = auth.uid() or is_squad_captain(squad_id)');

select _policy('rsvps', 'rsvp_read', 'select', 'can_view_match(match_id)');

-- Reviews: visible reviews are public; venue managers see all reviews of their branches.
select _policy('venue_reviews', 'vr_read', 'select', 'status = ''visible'' or reviewer_id = auth.uid() or manages_branch(branch_id)');
select _policy('player_reviews', 'pr_read', 'select', 'status = ''visible'' or reviewer_id = auth.uid() or is_super_admin()');

-- Reports
select _policy('reports', 'report_read',   'select', 'reporter_id = auth.uid() or is_super_admin()');
select _policy('reports', 'report_insert', 'insert', null, 'reporter_id = auth.uid() and status = ''open''');

-- Notifications
select _policy('notifications', 'notif_read',   'select', 'user_id = auth.uid()');
select _policy('notifications', 'notif_update', 'update', 'user_id = auth.uid()', 'user_id = auth.uid()');
select _policy('notifications', 'notif_delete', 'delete', 'user_id = auth.uid()');

-- Audit logs: Super Admin only (writes via log_action)
select _policy('audit_logs', 'audit_read', 'select', 'is_super_admin()');

drop function _policy(text, text, text, text, text);

-- Internal helpers should not be callable directly from the browser
revoke execute on function log_action(text, text, text, jsonb) from public, anon, authenticated;
revoke execute on function notify(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function notify_business_admins(uuid, text, text, text) from public, anon, authenticated;
revoke execute on function handle_new_user() from public, anon, authenticated;
-- =====================================================================
-- MatchDay — starting data (run FOURTH): Karachi areas + activities
-- =====================================================================
insert into areas (name) values
  ('DHA'), ('Clifton'), ('Gulshan-e-Iqbal'), ('Gulistan-e-Johar'), ('North Nazimabad'),
  ('PECHS'), ('Bahadurabad'), ('Tariq Road'), ('Saddar'), ('Nazimabad'), ('Federal B Area'),
  ('Malir'), ('Korangi'), ('Scheme 33'), ('Bahria Town'), ('Shahrah-e-Faisal'), ('Defence View'),
  ('Karsaz'), ('KDA Scheme 1'), ('Gulberg')
on conflict (name) do nothing;

insert into activities (name, slug, icon, default_team_size) values
  ('Futsal',       'futsal',       '⚽', 5),
  ('Football',     'football',     '🥅', 11),
  ('Cricket',      'cricket',      '🏏', 11),
  ('Padel',        'padel',        '🎾', 2),
  ('Badminton',    'badminton',    '🏸', 2),
  ('Table Tennis', 'table-tennis', '🏓', 2),
  ('Basketball',   'basketball',   '🏀', 5),
  ('Squash',       'squash',       '🎯', 1)
on conflict (name) do nothing;
-- =====================================================================
-- MatchDay — image storage (run FIFTH, in Supabase only)
-- Public bucket "media". Each user may upload only into a folder named
-- with their own user id: media/<user-id>/<file>.
-- =====================================================================
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('media', 'media', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

drop policy if exists "media_read" on storage.objects;
create policy "media_read" on storage.objects for select using (bucket_id = 'media');

drop policy if exists "media_insert_own" on storage.objects;
create policy "media_insert_own" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "media_update_own" on storage.objects;
create policy "media_update_own" on storage.objects for update to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "media_delete_own" on storage.objects;
create policy "media_delete_own" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
