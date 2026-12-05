-- Film Ledger tables. Paste this in Supabase SQL Editor and run it.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  email text,
  phone text,
  library text,
  created_at timestamptz default now()
);

alter table public.profiles add column if not exists library text;

create table if not exists public.friendships (
  id uuid primary key default gen_random_uuid(),
  requester uuid references public.profiles(id) on delete cascade,
  addressee uuid references public.profiles(id) on delete cascade,
  status text default 'pending',
  created_at timestamptz default now(),
  unique (requester, addressee)
);

create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  tmdb_id int,
  title text,
  year int,
  status text,
  rating int,
  notes text,
  media_type text default 'movie',
  created_at timestamptz default now()
);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete cascade,
  tmdb_id int,
  body text,
  created_at timestamptz default now()
);

alter table public.profiles enable row level security;
alter table public.friendships enable row level security;
alter table public.movies enable row level security;
alter table public.reviews enable row level security;

create policy "own profile" on public.profiles
  for all using (auth.uid() = id) with check (auth.uid() = id);

create policy "own movies" on public.movies
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own reviews" on public.reviews
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "own friendships" on public.friendships
  for all using (auth.uid() = requester or auth.uid() = addressee)
  with check (auth.uid() = requester or auth.uid() = addressee);

create policy "read friend counts" on public.friendships
  for select using (true);

create policy "read usernames" on public.profiles
  for select using (true);

create policy "friends read movies" on public.movies
  for select using (
    auth.uid() = user_id
    or exists (
      select 1 from public.friendships f
      where f.status = 'accepted'
      and ((f.requester = auth.uid() and f.addressee = movies.user_id)
        or (f.addressee = auth.uid() and f.requester = movies.user_id))
    )
  );
