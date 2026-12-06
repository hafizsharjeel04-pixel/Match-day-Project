-- Run this AFTER you have signed up on the website with your own email.
-- Replace the email below with yours, then click Run in Supabase > SQL Editor.
update public.profiles
   set global_role = 'super_admin'
 where id = (select id from auth.users where email = 'your-email@example.com');

-- Check: this should show your name with role super_admin
select p.display_name, u.email, p.global_role
  from public.profiles p join auth.users u on u.id = p.id
 where p.global_role = 'super_admin';
