-- Tan-aw Bohol accounts, hearts and reviews. Run once in Supabase > SQL Editor.
-- Row Level Security is what protects the data: the site's key is public.

-- the places people can heart or review; new spot in js/spots.js = new row here
create table public.spots (id text primary key);
insert into public.spots (id) values
  ('chocolate-hills'),
  ('philippine-tarsier-sanctuary'),
  ('loboc-river-cruise'),
  ('alona-beach-panglao'),
  ('hinagdanan-cave'),
  ('baclayon-church'),
  ('blood-compact-shrine'),
  ('bilar-man-made-forest'),
  ('mag-aso-falls'),
  ('danao-adventure-park'),
  ('can-umantad-falls'),
  ('anda-beach-quinale'),
  ('balicasag-island'),
  ('panglao-church-ruins'),
  ('dauis-church'),
  ('loay-church-and-clarin-ancestral-house'),
  ('sandugo-bridge-and-loboc-church'),
  ('butterfly-conservation-center'),
  ('python-sanctuary-corella'),
  ('hanging-bridge-sagbayan-peak'),
  ('cabilao-island'),
  ('lamanoc-island'),
  ('anda-cave-pools'),
  ('cadapdapan-rice-terraces'),
  ('bohol-bee-farm'),
  ('hagdan-hagdan-cave'),
  ('tagbilaran-city-hall-and-plaza'),
  ('virgin-island');

-- public name only ("Ana C."); emails stay in auth.users, which the site can't read
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60)
);

create table public.hearts (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  spot_id text not null references public.spots (id),
  primary key (user_id, spot_id)
);
create index on public.hearts (spot_id);

create table public.reviews (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  spot_id text not null references public.spots (id),
  stars smallint not null check (stars between 1 and 5),
  body text not null default '' check (char_length(body) <= 1000),
  created_at timestamptz not null default now(),
  unique (user_id, spot_id) -- one review per person per place
);
create index on public.reviews (spot_id, created_at desc);

-- make a profile for every new account: first name + last initial
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  parts text[] := regexp_split_to_array(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), '\s+');
begin
  insert into public.profiles (id, name) values (
    new.id,
    coalesce(nullif(left(parts[1], 40), ''), 'Visitor')
      || case when array_length(parts, 1) > 1 then ' ' || upper(left(parts[array_length(parts, 1)], 1)) || '.' else '' end
  );
  return new;
end $$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- totals per place. Hearts themselves are private, so only the counts leave the database.
create function public.spot_stats(spot text) returns table (hearts bigint, reviews bigint, stars numeric)
language sql stable security definer set search_path = '' as $$
  select (select count(*) from public.hearts h where h.spot_id = spot),
         (select count(*) from public.reviews r where r.spot_id = spot),
         (select round(avg(r.stars), 1) from public.reviews r where r.spot_id = spot)
$$;
revoke execute on function public.spot_stats(text) from public;
grant execute on function public.spot_stats(text) to anon, authenticated;

-- who may do what
alter table public.spots enable row level security; -- no rules: the site never reads it
alter table public.profiles enable row level security;
alter table public.hearts enable row level security;
alter table public.reviews enable row level security;

revoke all on public.spots, public.profiles, public.hearts, public.reviews from anon, authenticated;
grant select on public.profiles, public.reviews to anon, authenticated;
grant select, delete, insert (spot_id) on public.hearts to authenticated;
grant delete, insert (spot_id, stars, body), update (stars, body) on public.reviews to authenticated;

create policy "names are public" on public.profiles for select to anon, authenticated using (true);
create policy "reviews are public" on public.reviews for select to anon, authenticated using (true);
create policy "write own review" on public.reviews for insert to authenticated with check (user_id = (select auth.uid()));
create policy "edit own review" on public.reviews for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "delete own review" on public.reviews for delete to authenticated using (user_id = (select auth.uid()));
create policy "see own hearts" on public.hearts for select to authenticated using (user_id = (select auth.uid()));
create policy "add own heart" on public.hearts for insert to authenticated with check (user_id = (select auth.uid()));
create policy "remove own heart" on public.hearts for delete to authenticated using (user_id = (select auth.uid()));
