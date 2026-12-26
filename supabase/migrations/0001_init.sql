-- Solosis Software — contact pipeline + admin access
-- Run in the Supabase SQL editor, or via `supabase db push`.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table if not exists public.admins (
  email      text primary key,
  added_by   text,
  created_at timestamptz not null default now()
);

comment on table public.admins is
  'Email addresses granted admin panel access. Seeded from ADMIN_EMAILS, then managed from /admin.';

create table if not exists public.messages (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users (id) on delete cascade,
  name         text not null,
  email        text not null,
  project_type text not null,
  details      text not null,
  discord_sent boolean not null default false,
  -- Present from day one so adding email notifications later needs no migration.
  email_sent   boolean not null default false,
  handled_at   timestamptz,
  handled_by   text,
  created_at   timestamptz not null default now()
);

create index if not exists messages_created_at_idx on public.messages (created_at desc);
-- Supports the per-user rate limit count, which filters on both columns.
create index if not exists messages_user_created_idx on public.messages (user_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Admin check
-- ---------------------------------------------------------------------------

-- SECURITY DEFINER is required, not incidental: RLS on `admins` restricts reads
-- to admins, so a plain function could never read the table to discover that
-- the caller is one. The empty search_path prevents search_path hijacking,
-- which is why every reference below is schema-qualified.
create or replace function public.is_admin()
  returns boolean
  language sql
  stable
  security definer
  set search_path = ''
as $$
  select exists (
    select 1
    from public.admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------
-- The anon key ships to every browser, so these policies are the real access
-- control. Without them the key alone would read the whole table.

alter table public.messages enable row level security;
alter table public.admins   enable row level security;

drop policy if exists "messages: insert own"      on public.messages;
drop policy if exists "messages: read own"        on public.messages;
drop policy if exists "messages: admins read all" on public.messages;
drop policy if exists "messages: admins update"   on public.messages;

-- user_id is forced to match the caller, so a sender cannot attribute a
-- message to somebody else even by posting a crafted body.
create policy "messages: insert own" on public.messages
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "messages: read own" on public.messages
  for select to authenticated
  using (user_id = (select auth.uid()));

create policy "messages: admins read all" on public.messages
  for select to authenticated
  using (public.is_admin());

create policy "messages: admins update" on public.messages
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- No delete policy anywhere: messages are business records. Removing one is a
-- deliberate act in the dashboard, not something the app can be talked into.

drop policy if exists "admins: admins read"   on public.admins;
drop policy if exists "admins: admins manage" on public.admins;

create policy "admins: admins read" on public.admins
  for select to authenticated
  using (public.is_admin());

create policy "admins: admins manage" on public.admins
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());
