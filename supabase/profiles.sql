-- Profiles: bio, photo and name editing. Run once in Supabase > SQL Editor, after schema.sql.

-- photos may only come from Google or from this project's own avatars bucket (no tracking links from other sites)
alter table public.profiles
  add column bio text not null default '' check (char_length(bio) <= 160),
  add column avatar_url text check (avatar_url ~ '^https://(lh3\.googleusercontent\.com/|ayujokmvfvlniduuwkoo\.supabase\.co/storage/v1/object/public/avatars/)'),
  add constraint name_trimmed check (name = btrim(name) and char_length(name) <= 40);

-- new accounts also get their Google photo
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  parts text[] := regexp_split_to_array(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), '\s+');
  photo text := new.raw_user_meta_data ->> 'avatar_url';
begin
  insert into public.profiles (id, name, avatar_url) values (
    new.id,
    coalesce(nullif(left(parts[1], 30), ''), 'Visitor')
      || case when array_length(parts, 1) > 1 then ' ' || upper(left(parts[array_length(parts, 1)], 1)) || '.' else '' end,
    case when photo ~ '^https://lh3\.googleusercontent\.com/' then photo end
  );
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

-- people who signed up before this change get their Google photo too
update public.profiles p set avatar_url = u.raw_user_meta_data ->> 'avatar_url'
  from auth.users u where u.id = p.id and p.avatar_url is null
  and (u.raw_user_meta_data ->> 'avatar_url') ~ '^https://lh3\.googleusercontent\.com/';

grant update (name, bio, avatar_url) on public.profiles to authenticated;
create policy "edit own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- how many places someone hearted (the hearts themselves stay private)
create function public.profile_hearts(person uuid) returns bigint
language sql stable security definer set search_path = '' as $$
  select count(*) from public.hearts where user_id = person
$$;
revoke execute on function public.profile_hearts(uuid) from public;
grant execute on function public.profile_hearts(uuid) to anon, authenticated;

-- photo uploads: one 256 px JPEG per person, at <their id>/avatar.jpg, at most 300 KB
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('avatars', 'avatars', true, 307200, array['image/jpeg']);
create policy "see own photo file" on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');
create policy "upload own photo" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');
create policy "replace own photo" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg')
  with check (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');
create policy "remove own photo" on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and name = (select auth.uid())::text || '/avatar.jpg');
