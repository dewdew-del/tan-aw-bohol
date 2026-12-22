-- Reports about reviews and profiles. Run once in Supabase > SQL Editor, after review-photos.sql.
-- Signed-in people can only add a report. Nobody can read them through the site.
create table public.reports (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  reporter uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  review_id bigint references public.reviews (id) on delete cascade,
  profile_id uuid references public.profiles (id) on delete cascade,
  reason text not null check (reason in ('spam', 'hateful', 'photo', 'other')),
  check (num_nonnulls(review_id, profile_id) = 1), -- about a review or a person, not both
  unique (reporter, review_id),
  unique (reporter, profile_id)
);
alter table public.reports enable row level security;
revoke all on public.reports from anon, authenticated;
grant insert (review_id, profile_id, reason) on public.reports to authenticated;
create policy "send own report" on public.reports for insert to authenticated with check (reporter = (select auth.uid()));

-- for the site owner: Table Editor > reports_to_check shows what was reported, newest first
create view public.reports_to_check with (security_invoker = on) as
  select r.id as report_id, r.created_at, r.reason, p.name as person, p.id as person_id,
    v.id as review_id, v.spot_id as place, v.stars, v.body as review, v.photos, p.bio, p.avatar_url, b.name as reported_by
  from public.reports r
  left join public.reviews v on v.id = r.review_id
  join public.profiles p on p.id = coalesce(r.profile_id, v.user_id)
  join public.profiles b on b.id = r.reporter
  order by r.created_at desc;
revoke all on public.reports_to_check from anon, authenticated;
