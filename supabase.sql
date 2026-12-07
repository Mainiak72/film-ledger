-- Rules. Paste this after the tables exist. Safe to run again.

alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.movies enable row level security;
alter table public.reviews enable row level security;

drop policy if exists "own profile" on public.profiles;
drop policy if exists "read usernames" on public.profiles;
drop policy if exists "own movies" on public.movies;
drop policy if exists "friends read movies" on public.movies;
drop policy if exists "own reviews" on public.reviews;
drop policy if exists "own friendships" on public.friendships;
drop policy if exists "read friend counts" on public.friendships;

create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "read usernames" on public.profiles
  for select using (true);

create policy "own movies" on public.movies
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "friends read movies" on public.movies
  for select using (
    auth.uid() = user_id
    or exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
      and (
        (f.requester = auth.uid() and f.addressee = movies.user_id)
        or (f.addressee = auth.uid() and f.requester = movies.user_id)
      )
    )
  );

create policy "own reviews" on public.reviews
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own friendships" on public.friendships
  for all using (auth.uid() = requester or auth.uid() = addressee)
  with check (auth.uid() = requester or auth.uid() = addressee);

create policy "read friend counts" on public.friendships
  for select using (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select on public.profiles to anon;
grant select, insert, update, delete on public.friendships to authenticated;
grant select, insert, update, delete on public.movies to authenticated;
grant select, insert, update, delete on public.reviews to authenticated;
