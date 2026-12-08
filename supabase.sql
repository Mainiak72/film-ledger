create table if not exists public.legions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  public boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.legion_members (
  legion_id uuid not null references public.legions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (legion_id, user_id)
);

create table if not exists public.legion_invites (
  id uuid primary key default gen_random_uuid(),
  legion_id uuid not null references public.legions(id) on delete cascade,
  from_id uuid not null references auth.users(id) on delete cascade,
  to_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

alter table public.legions enable row level security;
alter table public.legion_members enable row level security;
alter table public.legion_invites enable row level security;

drop policy if exists "read legions" on public.legions;
drop policy if exists "own legions" on public.legions;
drop policy if exists "read members" on public.legion_members;
drop policy if exists "manage members" on public.legion_members;
drop policy if exists "own invites" on public.legion_invites;

create policy "read legions" on public.legions
  for select using (public = true or owner_id = auth.uid() or exists (
    select 1 from public.legion_members m where m.legion_id = legions.id and m.user_id = auth.uid()
  ));

create policy "own legions" on public.legions
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "read members" on public.legion_members
  for select using (true);

create policy "manage members" on public.legion_members
  for all using (
    user_id = auth.uid()
    or exists (select 1 from public.legions l where l.id = legion_id and l.owner_id = auth.uid())
  ) with check (
    user_id = auth.uid()
    or exists (select 1 from public.legions l where l.id = legion_id and l.owner_id = auth.uid())
  );

create policy "own invites" on public.legion_invites
  for all using (from_id = auth.uid() or to_id = auth.uid())
  with check (from_id = auth.uid() or to_id = auth.uid());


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
