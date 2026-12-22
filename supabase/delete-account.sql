-- "Delete my account". Run once in Supabase > SQL Editor, after profiles.sql.
-- Removes the caller's own sign-in; their profile, reviews and hearts go with it (on delete cascade).
-- The page deletes the uploaded photos first, because Supabase only allows that through its storage API.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = 'insufficient_privilege'; end if;
  if exists (select 1 from storage.objects where bucket_id in ('avatars', 'review-photos') and name like me::text || '/%') then
    raise exception 'delete the uploaded photos first'; -- never leave a public photo behind
  end if;
  delete from auth.users where id = me;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
