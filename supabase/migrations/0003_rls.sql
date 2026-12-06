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
