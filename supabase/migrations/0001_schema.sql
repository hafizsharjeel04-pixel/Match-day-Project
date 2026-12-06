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
