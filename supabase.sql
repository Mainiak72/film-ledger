-- Film Ledger. Full setup. Safe to run again.

-- Profiles. One row per account.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  email text,
  phone text,
  bio text,
  avatar text,
  library jsonb,
  created_at timestamptz not null default now()
);

alter table public.profiles add column if not exists bio text;
alter table public.profiles add column if not exists avatar text;
alter table public.profiles add column if not exists library jsonb;
alter table public.profiles add column if not exists paid boolean not null default false;
alter table public.profiles add column if not exists paid_until timestamptz;

-- Movies. A flat copy used so friends can see titles.
create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  tmdb_id text,
  title text not null,
  year text,
  status text,
  rating int,
  notes text,
  media_type text default 'movie',
  created_at timestamptz not null default now()
);

alter table public.movies add column if not exists notes text;
alter table public.movies add column if not exists media_type text default 'movie';

-- Friendships. Petitions and allies.
create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester uuid not null references auth.users(id) on delete cascade,
  addressee uuid not null references auth.users(id) on delete cascade,
  status text not null default 'pending',
  created_at timestamptz not null default now()
);

-- Reviews. Kept for later. Notes live on the movie for now.
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  movie_id text,
  rating int,
  notes text,
  created_at timestamptz not null default now()
);

-- Legions. Up to 3 per account. Public or private.
create table if not exists public.legions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  public boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.legions add column if not exists bio text;
alter table public.legions add column if not exists avatar text;
alter table public.legions add column if not exists banner text;
alter table public.legions add column if not exists member_limit int;
alter table public.legions add column if not exists is_public boolean not null default false;

do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'legions' and column_name = 'public'
  ) then
    execute 'update public.legions set is_public = "public" where "public" = true';
  end if;
end $$;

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

create table if not exists public.legion_chat (
  id uuid primary key default gen_random_uuid(),
  legion_id uuid not null references public.legions(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  body text,
  movie text,
  created_at timestamptz not null default now()
);

-- Indexes.
create index if not exists profiles_username on public.profiles (username);
create index if not exists movies_user on public.movies (user_id);
create index if not exists friendships_pair on public.friendships (requester, addressee);
create index if not exists legion_members_user on public.legion_members (user_id);
create index if not exists legion_invites_to on public.legion_invites (to_id, status);

-- Rules.
alter table public.profiles enable row level security;
alter table public.movies enable row level security;
alter table public.friendships enable row level security;
alter table public.reviews enable row level security;
alter table public.legions enable row level security;
alter table public.legion_members enable row level security;
alter table public.legion_invites enable row level security;
alter table public.legion_chat enable row level security;

drop policy if exists "own profile" on public.profiles;
drop policy if exists "read usernames" on public.profiles;
drop policy if exists "own movies" on public.movies;
drop policy if exists "friends read movies" on public.movies;
drop policy if exists "own reviews" on public.reviews;
drop policy if exists "own friendships" on public.friendships;
drop policy if exists "read friend counts" on public.friendships;
drop policy if exists "read legions" on public.legions;
drop policy if exists "own legions" on public.legions;
drop policy if exists "read members" on public.legion_members;
drop policy if exists "manage members" on public.legion_members;
drop policy if exists "own invites" on public.legion_invites;
drop policy if exists "legion chat" on public.legion_chat;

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

create policy "read legions" on public.legions
  for select using (
    is_public = true
    or owner_id = auth.uid()
    or exists (
      select 1 from public.legion_members m
      where m.legion_id = legions.id and m.user_id = auth.uid()
    )
  );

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

create policy "legion chat" on public.legion_chat
  for all using (
    exists (select 1 from public.legion_members m where m.legion_id = legion_chat.legion_id and m.user_id = auth.uid())
  ) with check (
    exists (select 1 from public.legion_members m where m.legion_id = legion_chat.legion_id and m.user_id = auth.uid())
  );
