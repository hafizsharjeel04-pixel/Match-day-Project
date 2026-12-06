-- Acceptance tests against the database layer. Run as superuser on the test DB.
\set ON_ERROR_STOP 1
set client_min_messages = notice;

create or replace function pg_temp.as_user(p uuid) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claim.sub', coalesce(p::text, ''), false);
end $$;

create or replace function pg_temp.expect_error(p_sql text, p_like text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlerrm ilike '%' || p_like || '%' then raise notice 'PASS (blocked): %', sqlerrm; return; end if;
    raise exception 'Wrong error for [%]: %', p_sql, sqlerrm;
  end;
  raise exception 'Expected error "%" but statement succeeded: %', p_like, p_sql;
end $$;

-- users
insert into auth.users (id, email, raw_user_meta_data) values
 ('00000000-0000-0000-0000-000000000001','owner@md.pk','{"display_name":"Super"}'),
 ('00000000-0000-0000-0000-000000000002','subA@md.pk','{"display_name":"SubA"}'),
 ('00000000-0000-0000-0000-000000000003','subB@md.pk','{"display_name":"SubB"}'),
 ('00000000-0000-0000-0000-000000000004','ali@md.pk','{"display_name":"Ali"}'),
 ('00000000-0000-0000-0000-000000000005','sara@md.pk','{"display_name":"Sara"}');
update profiles set global_role = 'super_admin' where id = '00000000-0000-0000-0000-000000000001';
select count(*) = 5 as "AT-01 profiles auto-created" from profiles;

grant all on all tables in schema public to anon, authenticated;
set role authenticated;

-- ===== Super Admin creates businesses and assigns Sub-Admins (AT-02)
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
insert into venue_businesses (id, name, status) values
 ('10000000-0000-0000-0000-00000000000a','Venue A Sports','draft'),
 ('10000000-0000-0000-0000-00000000000b','Venue B Arena','published');
select admin_assign_business('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-00000000000a', true);
select admin_assign_business('00000000-0000-0000-0000-000000000003','10000000-0000-0000-0000-00000000000b', true);
insert into branches (id, business_id, name, address, area_id) values
 ('20000000-0000-0000-0000-0000000000b1','10000000-0000-0000-0000-00000000000b','B Main','Road 1',(select id from areas where name='Clifton'));

-- ===== Sub-Admin A: one business, three branches (AT-17), courts (AT-18), activities (AT-04)
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
insert into branches (id, business_id, name, address, area_id) values
 ('20000000-0000-0000-0000-0000000000a1','10000000-0000-0000-0000-00000000000a','A DHA','Street 1',(select id from areas where name='DHA')),
 ('20000000-0000-0000-0000-0000000000a2','10000000-0000-0000-0000-00000000000a','A Gulshan','Street 2',(select id from areas where name='Gulshan-e-Iqbal')),
 ('20000000-0000-0000-0000-0000000000a3','10000000-0000-0000-0000-00000000000a','A Clifton','Street 3',(select id from areas where name='Clifton'));
select count(*) = 3 as "AT-17 three branches under one business" from branches where business_id = '10000000-0000-0000-0000-00000000000a';

insert into courts (id, branch_id, name) values
 ('30000000-0000-0000-0000-000000000001','20000000-0000-0000-0000-0000000000a1','Futsal 1'),
 ('30000000-0000-0000-0000-000000000002','20000000-0000-0000-0000-0000000000a1','Padel 1'),
 ('30000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-0000000000a2','Futsal 1');
insert into court_activities values
 ('30000000-0000-0000-0000-000000000001',(select id from activities where slug='futsal')),
 ('30000000-0000-0000-0000-000000000002',(select id from activities where slug='padel')),
 ('30000000-0000-0000-0000-000000000003',(select id from activities where slug='futsal'));
insert into availability_rules (court_id, day_of_week, open_time, close_time, slot_minutes, price)
select c, d, '18:00', '02:00', 60, 3000 from unnest(array[
  '30000000-0000-0000-0000-000000000001','30000000-0000-0000-0000-000000000002','30000000-0000-0000-0000-000000000003']::uuid[]) c,
  generate_series(0,6) d;
select count(*) = 3 as "AT-18 courts listed under branches, no extra accounts" from courts c join branches b on b.id = c.branch_id
 where b.business_id = '10000000-0000-0000-0000-00000000000a';

-- AT-03: Sub-Admin A cannot see/modify Venue B
select pg_temp.expect_error($$insert into courts (branch_id, name) values ('20000000-0000-0000-0000-0000000000b1','Hack')$$, 'row-level security');
update branches set name = 'hacked' where id = '20000000-0000-0000-0000-0000000000b1';
select pg_temp.expect_error($$select business_stats('10000000-0000-0000-0000-00000000000b')$$, 'Not allowed');
-- Sub-Admin cannot publish themselves or assign venues
select pg_temp.expect_error($$update venue_businesses set status='published' where id='10000000-0000-0000-0000-00000000000a'$$, 'Super Admin');
select pg_temp.expect_error($$select admin_assign_business('00000000-0000-0000-0000-000000000002','10000000-0000-0000-0000-00000000000b',true)$$, 'Not allowed');
select pg_temp.expect_error($$update profiles set global_role='super_admin' where id='00000000-0000-0000-0000-000000000002'$$, 'Super Admin');
update venue_businesses set status = 'pending' where id = '10000000-0000-0000-0000-00000000000a';

-- Unpublished business is hidden from customers
select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
select count(*) = 0 as "draft/pending venue hidden from public" from branches where business_id = '10000000-0000-0000-0000-00000000000a';
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
select admin_set_business_status('10000000-0000-0000-0000-00000000000a','published');

-- ===== Customer flow
select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
select count(*) = 3 as "published branches visible" from branches where business_id = '10000000-0000-0000-0000-00000000000a';
select count(*) as "search futsal in DHA" from search_branches((select id from areas where name='DHA'),(select id from activities where slug='futsal'));
-- AT-05/AT-20: padel at Branch A1 → only padel court
select array_agg(c.name) = array['Padel 1'] as "AT-20 only padel courts at branch A1"
  from courts c join court_activities ca on ca.court_id = c.id
 where c.branch_id = '20000000-0000-0000-0000-0000000000a1' and ca.activity_id = (select id from activities where slug='padel');

-- slots run past midnight: 18:00..02:00 = 8 slots
select count(*) = 8 as "8 hourly slots 18:00-02:00" from get_court_slots('30000000-0000-0000-0000-000000000001', current_date + 3);

-- wrong activity rejected (BR-02)
select pg_temp.expect_error(format($$select create_booking('30000000-0000-0000-0000-000000000002',(select id from activities where slug='futsal'),%L)$$,
  ((current_date + 3) + time '19:00') at time zone 'Asia/Karachi'), 'does not support');

-- Ali books 19:00
create temp table t (k text primary key, v uuid);
grant all on t to authenticated;
insert into t values ('b1', create_booking('30000000-0000-0000-0000-000000000001',(select id from activities where slug='futsal'),
  ((current_date + 3) + time '19:00') at time zone 'Asia/Karachi'));
-- past-midnight slot 01:00 next day belongs to previous day's schedule
insert into t values ('b_late', create_booking('30000000-0000-0000-0000-000000000001',(select id from activities where slug='futsal'),
  ((current_date + 4) + time '01:00') at time zone 'Asia/Karachi'));

-- AT-06/AT-07: Sara tries the same slot → rejected
select pg_temp.as_user('00000000-0000-0000-0000-000000000005');
select status = 'held' as "AT-06 held slot shown unavailable" from get_court_slots('30000000-0000-0000-0000-000000000001', current_date + 3)
 where starts_at = ((current_date + 3) + time '19:00') at time zone 'Asia/Karachi';
select pg_temp.expect_error(format($$select create_booking('30000000-0000-0000-0000-000000000001',(select id from activities where slug='futsal'),%L)$$,
  ((current_date + 3) + time '19:00') at time zone 'Asia/Karachi'), 'no longer available');
-- AT-07 race: the exclusion constraint itself blocks a direct overlapping insert
reset role;
select pg_temp.expect_error($$insert into bookings (user_id,business_id,branch_id,court_id,activity_id,starts_at,ends_at,price,status,hold_expires_at)
  select '00000000-0000-0000-0000-000000000005', business_id, branch_id, court_id, activity_id, starts_at + interval '30 minutes', ends_at + interval '30 minutes', price, 'pending', now() + interval '10 minutes' from bookings where id = (select v from t where k='b1')$$, 'bookings_no_overlap');
set role authenticated;

-- AT-21: Branch B (A2) same time unaffected
select status = 'free' as "AT-21 other branch independent" from get_court_slots('30000000-0000-0000-0000-000000000003', current_date + 3)
 where starts_at = ((current_date + 3) + time '19:00') at time zone 'Asia/Karachi';

-- Sara cannot see Ali's booking
select count(*) = 0 as "customer cannot see other's bookings" from bookings where user_id = '00000000-0000-0000-0000-000000000004';

-- Sub-Admin B cannot decide Venue A booking; Sub-Admin A can
select pg_temp.as_user('00000000-0000-0000-0000-000000000003');
select pg_temp.expect_error(format('select decide_booking(%L, true)', (select v from t where k='b1')), 'Not allowed');
select count(*) = 0 as "Sub-Admin B cannot see Venue A bookings" from bookings where business_id = '10000000-0000-0000-0000-00000000000a';
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
select decide_booking((select v from t where k='b1'), true);
-- AT-08 reject releases slot
select decide_booking((select v from t where k='b_late'), false, 'Maintenance');
select status = 'free' as "AT-08 rejected slot released" from get_court_slots('30000000-0000-0000-0000-000000000001', current_date + 3)
 where starts_at = ((current_date + 4) + time '01:00') at time zone 'Asia/Karachi';
select status = 'booked' as "confirmed slot shows booked" from get_court_slots('30000000-0000-0000-0000-000000000001', current_date + 3)
 where starts_at = ((current_date + 3) + time '19:00') at time zone 'Asia/Karachi';

-- AT-22: change A1 hours, A2 unchanged
update availability_rules set open_time = '20:00' where court_id = '30000000-0000-0000-0000-000000000001';
select count(*) = 8 as "AT-22 other branch schedule unchanged" from get_court_slots('30000000-0000-0000-0000-000000000003', current_date + 3);

-- Branch closure
insert into availability_exceptions (branch_id, starts_at, ends_at, reason) values
 ('20000000-0000-0000-0000-0000000000a2', ((current_date + 3) + time '18:00') at time zone 'Asia/Karachi', ((current_date + 3) + time '20:00') at time zone 'Asia/Karachi', 'Maintenance');
select count(*) = 2 as "closure marks 2 slots closed" from get_court_slots('30000000-0000-0000-0000-000000000003', current_date + 3) where status = 'closed';

-- ===== Squads (AT-10), RSVP (AT-11)
select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
insert into t values ('squad', create_squad('Karachi Kings FC'));
create temp table tok as select create_squad_invite((select v from t where k='squad')) as token;
grant all on tok to authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-000000000005');
select count(*) = 0 as "non-member cannot see squad" from squads;
select valid as "invite preview valid" from preview_squad_invite((select token from tok));
select join_squad((select token from tok)) is not null as "AT-10 member joined via link";
select count(*) = 1 as "member can see squad" from squads;

select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
insert into t values ('match', create_match((select v from t where k='squad'), (select v from t where k='b1'), 'Friday game'));
select pg_temp.expect_error(format('select create_match(%L, %L)', (select v from t where k='squad'), (select v from t where k='b1')), 'already has a match');

select pg_temp.as_user('00000000-0000-0000-0000-000000000005');
select set_rsvp((select v from t where k='match'), 'in');
select set_rsvp((select v from t where k='match'), 'out');
select count(*) = 1 and bool_and(response = 'out') as "AT-11 one RSVP record, updated" from rsvps
 where match_id = (select v from t where k='match') and user_id = '00000000-0000-0000-0000-000000000005';
select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
select pg_temp.expect_error($$update squads set captain_id = '00000000-0000-0000-0000-000000000005'$$, 'transfer captaincy');
select pg_temp.as_user('00000000-0000-0000-0000-000000000005');

-- ===== Reviews (AT-13, AT-14)
select pg_temp.expect_error(format('select submit_venue_review(%L, 5)', (select v from t where k='b1')), 'own bookings');
select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
select pg_temp.expect_error(format('select submit_venue_review(%L, 5)', (select v from t where k='b1')), 'completed booking');
select pg_temp.expect_error(format('select submit_player_review(%L, %L, 5)', (select v from t where k='match'), '00000000-0000-0000-0000-000000000005'), 'completed match');

-- Simulate: match took place in the past (as superuser)
reset role;
update bookings set starts_at = now() - interval '3 hours', ends_at = now() - interval '2 hours' where id = (select v from t where k='b1');
update matches set starts_at = now() - interval '3 hours', ends_at = now() - interval '2 hours' where id = (select v from t where k='match');
update rsvps set response = 'in';
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
select submit_venue_review((select v from t where k='b1'), 5, 'Great turf') is not null as "venue review after completed booking";
select pg_temp.expect_error(format('select submit_venue_review(%L, 4)', (select v from t where k='b1')), 'already reviewed');
select submit_player_review((select v from t where k='match'), '00000000-0000-0000-0000-000000000005', 4) is not null as "player review after shared completed match";
select pg_temp.expect_error(format('select submit_player_review(%L, %L, 5)', (select v from t where k='match'), '00000000-0000-0000-0000-000000000004'), 'yourself');
select avg_rating = 5 and review_count = 1 as "AT-09 rating stats" from search_branches() where branch_id = '20000000-0000-0000-0000-0000000000a1';

-- AT-15 report
select pg_temp.as_user('00000000-0000-0000-0000-000000000005');
insert into reports (reporter_id, target_type, target_id, reason) values ('00000000-0000-0000-0000-000000000005','venue_review',(select id from venue_reviews limit 1),'fake');
select pg_temp.as_user('00000000-0000-0000-0000-000000000001');
select count(*) = 1 as "AT-15 report visible to Super Admin" from reports;
select (admin_platform_stats()->>'users')::int = 5 as "super admin stats";
select count(*) = 4 as "AT-23 super admin sees all branches of all businesses" from branches;
select count(*) > 0 as "audit log written" from audit_logs;

-- AT-12 player discovery
select pg_temp.as_user('00000000-0000-0000-0000-000000000005');
update profiles set discoverable = true where id = auth.uid();
select pg_temp.as_user('00000000-0000-0000-0000-000000000004');
select count(*) = 1 as "AT-12 discoverable players found" from search_players();
select pg_temp.as_user('00000000-0000-0000-0000-000000000002');
select pg_temp.expect_error($$select admin_list_users()$$, 'Not allowed');
\echo ALL TESTS FINISHED
