-- Film Ledger. Paste all of this in the SQL Editor and run it.
-- Safe to run more than once.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique,
  email text,
  phone text,
  library text,
  created_at timestamptz default now()
);

alter table public.profiles add column if not exists username text;
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists phone text;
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

-- Make a profile row the moment someone signs up.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email)
  values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Anyone who already signed up but has no profile row.
insert into public.profiles (id, email)
select id, email from auth.users
on conflict (id) do nothing;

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
  for all
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "read usernames" on public.profiles
  for select
  using (true);

create policy "own movies" on public.movies
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "friends read movies" on public.movies
  for select
  using (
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
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "own friendships" on public.friendships
  for all
  using (auth.uid() = requester or auth.uid() = addressee)
  with check (auth.uid() = requester or auth.uid() = addressee);

create policy "read friend counts" on public.friendships
  for select
  using (true);

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
grant select on public.profiles to anon;
grant select, insert, update, delete on public.friendships to authenticated;
grant select, insert, update, delete on public.movies to authenticated;
grant select, insert, update, delete on public.reviews to authenticated;
