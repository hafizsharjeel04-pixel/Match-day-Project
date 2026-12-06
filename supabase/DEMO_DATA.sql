-- OPTIONAL demo data for presentations. Run AFTER MAKE_SUPER_ADMIN.sql.
-- Creates one published venue business with 2 branches, 4 courts and weekly schedules.
-- The Super Admin is set as the Sub-Admin of this demo venue.
do $$
declare
  v_admin uuid := (select id from profiles where global_role = 'super_admin' order by created_at limit 1);
  v_biz uuid; v_b1 uuid; v_b2 uuid; c uuid;
  futsal uuid := (select id from activities where slug = 'futsal');
  padel uuid := (select id from activities where slug = 'padel');
  badminton uuid := (select id from activities where slug = 'badminton');
begin
  if v_admin is null then raise exception 'Make yourself Super Admin first (MAKE_SUPER_ADMIN.sql)'; end if;

  insert into venue_businesses (name, description, owner_id, status)
  values ('Karachi Kickoff Arena', 'Floodlit futsal and padel courts with parking, washrooms and a café. Open late every night.', v_admin, 'published')
  returning id into v_biz;
  insert into venue_admins (business_id, user_id, assigned_by) values (v_biz, v_admin, v_admin);

  insert into branches (business_id, name, address, area_id, contact_phone, facilities, hours_note)
  values (v_biz, 'DHA Phase 6', 'Khayaban-e-Ittehad, DHA Phase 6', (select id from areas where name = 'DHA'), '0300-0000000',
          array['Parking','Washrooms','Floodlights','Café'], 'Open 4pm – 3am daily')
  returning id into v_b1;
  insert into branches (business_id, name, address, area_id, contact_phone, facilities, hours_note)
  values (v_biz, 'Gulshan Block 13', 'Main University Road, Gulshan-e-Iqbal Block 13', (select id from areas where name = 'Gulshan-e-Iqbal'), '0300-1111111',
          array['Parking','Washrooms','Indoor courts'], 'Open 3pm – 1am daily')
  returning id into v_b2;

  -- DHA: 2 futsal courts + 1 padel court
  insert into courts (branch_id, name, format, capacity, is_indoor) values (v_b1, 'Futsal Court 1', '5-a-side', 10, false) returning id into c;
  insert into court_activities values (c, futsal);
  insert into availability_rules (court_id, day_of_week, open_time, close_time, slot_minutes, price)
    select c, d, '16:00', '03:00', 60, case when d in (0,5,6) then 4500 else 3500 end from generate_series(0,6) d;

  insert into courts (branch_id, name, format, capacity, is_indoor) values (v_b1, 'Futsal Court 2', '6-a-side', 12, false) returning id into c;
  insert into court_activities values (c, futsal);
  insert into availability_rules (court_id, day_of_week, open_time, close_time, slot_minutes, price)
    select c, d, '16:00', '03:00', 60, case when d in (0,5,6) then 5000 else 4000 end from generate_series(0,6) d;

  insert into courts (branch_id, name, format, capacity, is_indoor) values (v_b1, 'Padel Court', 'Doubles', 4, false) returning id into c;
  insert into court_activities values (c, padel);
  insert into availability_rules (court_id, day_of_week, open_time, close_time, slot_minutes, price)
    select c, d, '07:00', '23:00', 90, 6000 from generate_series(0,6) d;

  -- Gulshan: 1 indoor badminton/futsal multi-purpose court
  insert into courts (branch_id, name, format, capacity, is_indoor) values (v_b2, 'Indoor Hall', 'Multi-purpose', 10, true) returning id into c;
  insert into court_activities values (c, futsal), (c, badminton);
  insert into availability_rules (court_id, day_of_week, open_time, close_time, slot_minutes, price)
    select c, d, '15:00', '01:00', 60, 3000 from generate_series(0,6) d;
end $$;
