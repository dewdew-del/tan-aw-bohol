-- "Been here": places someone marked as visited. Run once in Supabase > SQL Editor, after schema.sql.
-- Private, like hearts: people only see and change their own.
create table public.visits (
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  spot_id text not null references public.spots (id),
  primary key (user_id, spot_id)
);
alter table public.visits enable row level security;
revoke all on public.visits from anon, authenticated;
grant select, delete, insert (spot_id) on public.visits to authenticated;
create policy "see own visits" on public.visits for select to authenticated using (user_id = (select auth.uid()));
create policy "add own visit" on public.visits for insert to authenticated with check (user_id = (select auth.uid()));
create policy "remove own visit" on public.visits for delete to authenticated using (user_id = (select auth.uid()));
