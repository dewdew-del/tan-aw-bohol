-- Checks the security rules with two made-up people, then undoes everything (rollback).
-- Run in Supabase > SQL Editor: it returns "all rules OK" or stops with the rule that failed.
begin;
insert into auth.users (id, email, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'a@example.test', '{"full_name":"Ana Maria Cruz"}'),
  ('00000000-0000-4000-8000-00000000000b', 'b@example.test', '{}');

do $$
declare
  a text := '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}';
  b text := '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}';
  n int;
begin
  assert (select name from public.profiles where id = '00000000-0000-4000-8000-00000000000a') = 'Ana C.', 'short public name';
  assert (select name from public.profiles where id = '00000000-0000-4000-8000-00000000000b') = 'Visitor', 'fallback name';

  perform set_config('role', 'authenticated', true), set_config('request.jwt.claims', a, true);
  insert into public.hearts (spot_id) values ('loboc-river-cruise');
  insert into public.visits (spot_id) values ('loboc-river-cruise');
  assert (select count(*) from public.visits) = 1, 'can see own visits';
  begin insert into public.visits (user_id, spot_id) values ('00000000-0000-4000-8000-00000000000b', 'chocolate-hills'); assert false, 'can add a visit as someone else';
  exception when insufficient_privilege then null; end;
  insert into public.reviews (spot_id, stars, body) values ('loboc-river-cruise', 5, 'Nindot!');
  update public.reviews set stars = 4 where spot_id = 'loboc-river-cruise';
  get diagnostics n = row_count; assert n = 1, 'can edit own review';
  begin insert into public.reviews (spot_id, stars) values ('loboc-river-cruise', 1); assert false, 'second review allowed';
  exception when unique_violation then null; end;
  begin insert into public.reviews (spot_id, stars) values ('chocolate-hills', 6); assert false, '6 stars allowed';
  exception when check_violation then null; end;
  begin insert into public.hearts (spot_id) values ('not-a-place'); assert false, 'unknown place allowed';
  exception when foreign_key_violation then null; end;
  begin insert into public.reviews (user_id, spot_id, stars) values ('00000000-0000-4000-8000-00000000000b', 'chocolate-hills', 1); assert false, 'can post as someone else';
  exception when insufficient_privilege then null; end;

  update public.profiles set name = 'Ana', bio = 'Taga Bohol';
  get diagnostics n = row_count; assert n = 1, 'can edit own profile';
  begin update public.profiles set bio = repeat('x', 161); assert false, 'bio over 160 allowed';
  exception when check_violation then null; end;
  begin update public.profiles set avatar_url = 'https://evil.example/x.jpg'; assert false, 'photo from any site allowed';
  exception when check_violation then null; end;
  insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-4000-8000-00000000000a/avatar.jpg');
  begin insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-4000-8000-00000000000b/avatar.jpg'); assert false, 'can upload as someone else';
  exception when insufficient_privilege then null; end;
  begin insert into storage.objects (bucket_id, name) values ('avatars', '00000000-0000-4000-8000-00000000000a/other.jpg'); assert false, 'can upload any file name';
  exception when insufficient_privilege then null; end;

  update public.reviews set photos = '{1.jpg?v=1734850000000,3.jpg?v=1734850000000}';
  begin update public.reviews set photos = '{https://evil.example/x.jpg}'; assert false, 'review photo from any site allowed';
  exception when check_violation then null; end;
  begin update public.reviews set photos = '{1.jpg?v=1734850000000,2.jpg?v=1734850000000,3.jpg?v=1734850000000,1.jpg?v=1734850000000}'; assert false, '4 review photos allowed';
  exception when check_violation then null; end;
  insert into storage.objects (bucket_id, name) values ('review-photos', '00000000-0000-4000-8000-00000000000a/loboc-river-cruise/1.jpg');
  begin insert into storage.objects (bucket_id, name) values ('review-photos', '00000000-0000-4000-8000-00000000000a/loboc-river-cruise/4.jpg'); assert false, 'slot 4 allowed';
  exception when insufficient_privilege then null; end;
  begin insert into storage.objects (bucket_id, name) values ('review-photos', '00000000-0000-4000-8000-00000000000a/not-a-place/1.jpg'); assert false, 'photo for unknown place allowed';
  exception when insufficient_privilege then null; end;
  begin insert into storage.objects (bucket_id, name) values ('review-photos', '00000000-0000-4000-8000-00000000000b/loboc-river-cruise/1.jpg'); assert false, 'review photo as someone else';
  exception when insufficient_privilege then null; end;

  perform set_config('request.jwt.claims', b, true);
  assert (select count(*) from storage.objects where bucket_id = 'review-photos') = 0, 'can list others'' files';
  update public.profiles set bio = 'hacked' where id = '00000000-0000-4000-8000-00000000000a';
  get diagnostics n = row_count; assert n = 0, 'can edit others'' profile';
  update public.reviews set body = 'hacked' where user_id = '00000000-0000-4000-8000-00000000000a';
  get diagnostics n = row_count; assert n = 0, 'can edit others'' review';
  delete from public.reviews where user_id = '00000000-0000-4000-8000-00000000000a';
  get diagnostics n = row_count; assert n = 0, 'can delete others'' review';
  delete from public.hearts;
  get diagnostics n = row_count; assert n = 0, 'can delete others'' hearts';
  assert (select count(*) from public.hearts) = 0, 'can see others'' hearts';
  delete from public.visits;
  get diagnostics n = row_count; assert n = 0, 'can delete others'' visits';
  assert (select count(*) from public.visits) = 0, 'can see others'' visits';
  insert into public.reports (review_id, reason) select id, 'photo' from public.reviews where user_id = '00000000-0000-4000-8000-00000000000a';
  insert into public.reports (profile_id, reason) values ('00000000-0000-4000-8000-00000000000a', 'spam');
  begin insert into public.reports (profile_id, reason) values ('00000000-0000-4000-8000-00000000000a', 'spam'); assert false, 'can report twice';
  exception when unique_violation then null; end;
  begin insert into public.reports (reporter, profile_id, reason) values ('00000000-0000-4000-8000-00000000000a', '00000000-0000-4000-8000-00000000000b', 'spam'); assert false, 'can report as someone else';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.reports; assert false, 'can read reports';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.reports_to_check; assert false, 'can read the owner list of reports';
  exception when insufficient_privilege then null; end;

  perform set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
  assert (select count(*) from public.reviews where user_id = '00000000-0000-4000-8000-00000000000a') = 1, 'visitors can read reviews';
  assert public.profile_hearts('00000000-0000-4000-8000-00000000000a') = 1, 'visitors see heart count';
  assert (select hearts >= 1 and reviews >= 1 from public.spot_stats('loboc-river-cruise')), 'visitors see totals';
  begin insert into public.reviews (spot_id, stars) values ('chocolate-hills', 5); assert false, 'visitor can post';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.hearts; assert false, 'visitor can read hearts';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.visits; assert false, 'visitor can read visits';
  exception when insufficient_privilege then null; end;
  begin insert into public.reports (profile_id, reason) values ('00000000-0000-4000-8000-00000000000a', 'spam'); assert false, 'visitor can report';
  exception when insufficient_privilege then null; end;
  begin perform public.delete_my_account(); assert false, 'visitor can call delete account';
  exception when insufficient_privilege then null; end;

  -- delete my account: refused while the photo exists (a), then removes only the caller (b)
  perform set_config('role', 'authenticated', true), set_config('request.jwt.claims', a, true);
  begin perform public.delete_my_account(); assert false, 'account deleted but photo left behind';
  exception when raise_exception then null; end;
  perform set_config('request.jwt.claims', b, true);
  insert into public.reviews (spot_id, stars) values ('chocolate-hills', 3);
  insert into public.hearts (spot_id) values ('chocolate-hills');
  insert into public.visits (spot_id) values ('chocolate-hills');
  perform public.delete_my_account();
  perform set_config('role', 'postgres', true);
  assert not exists (select 1 from auth.users where id = '00000000-0000-4000-8000-00000000000b'), 'sign-in deleted';
  assert not exists (select 1 from public.profiles where id = '00000000-0000-4000-8000-00000000000b'), 'profile deleted';
  assert not exists (select 1 from public.reviews where user_id = '00000000-0000-4000-8000-00000000000b'), 'reviews deleted';
  assert not exists (select 1 from public.hearts where user_id = '00000000-0000-4000-8000-00000000000b'), 'hearts deleted';
  assert not exists (select 1 from public.visits where user_id = '00000000-0000-4000-8000-00000000000b'), 'visits deleted';
  assert exists (select 1 from public.reviews where user_id = '00000000-0000-4000-8000-00000000000a'), 'other people keep their reviews';
  perform set_config('role', 'postgres', true);
end $$;
rollback;
select 'all rules OK' as result;
