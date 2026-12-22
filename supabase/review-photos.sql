-- Photos on reviews. Run once in Supabase > SQL Editor, after profiles.sql.
-- Up to 3 per review, stored at <their id>/<place>/1.jpg to 3.jpg in the review-photos bucket.
-- The review only keeps the file names, e.g. {1.jpg?v=1734850000000}, so it can never point to another site.
alter table public.reviews add column photos text[] not null default '{}' check (
  cardinality(photos) <= 3 and array_position(photos, null) is null
  and array_to_string(photos, ' ') ~ '^([1-3]\.jpg\?v=[0-9]{13}( |$))*$');
grant insert (photos), update (photos) on public.reviews to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('review-photos', 'review-photos', true, 819200, array['image/jpeg']);

-- only your own folder, a real place and slots 1 to 3, so nobody can fill the storage
create function public.own_review_photo(path text) returns boolean
language sql stable security definer set search_path = '' as $$
  select path ~ ('^' || auth.uid()::text || '/[a-z0-9-]+/[1-3]\.jpg$')
    and exists (select 1 from public.spots where id = split_part(path, '/', 2))
$$;
revoke execute on function public.own_review_photo(text) from public, anon;
grant execute on function public.own_review_photo(text) to authenticated;
create policy "own review photos" on storage.objects for all to authenticated
  using (bucket_id = 'review-photos' and public.own_review_photo(name))
  with check (bucket_id = 'review-photos' and public.own_review_photo(name));
