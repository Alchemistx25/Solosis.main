-- Solosis Software — admin access hardening
-- Run after 0001_init.sql, in the Supabase SQL editor or via `supabase db push`.
-- Safe to re-run.

-- ---------------------------------------------------------------------------
-- 1. Normalise the admin list to lowercase, and keep it that way
-- ---------------------------------------------------------------------------
-- `email` is a plain text primary key, so 'Foo@x.com' and 'foo@x.com' are two
-- different rows. is_admin() compares with lower() on both sides, so a row
-- added with capitals -- from the Supabase dashboard, say -- still granted
-- access, but the app writes and matches lowercase, which made such a row
-- awkward to manage. Collapse any duplicates, then forbid the case entirely.

delete from public.admins a
  using public.admins b
  where lower(a.email) = lower(b.email)
    and a.email > b.email;

update public.admins set email = lower(email) where email <> lower(email);

alter table public.admins drop constraint if exists admins_email_lowercase;
alter table public.admins add constraint admins_email_lowercase
  check (email = lower(email));

-- ---------------------------------------------------------------------------
-- 2. Require a verified email address for admin access
-- ---------------------------------------------------------------------------
-- Previously any session whose JWT merely *claimed* an address on the admin
-- list was treated as an admin. With Google as the only enabled provider that
-- is fine, because Google verifies the address. But enabling email/password
-- sign-up later -- or any provider that does not verify -- would turn the
-- admin list into a list of addresses an attacker can simply register under.
--
-- Rather than depend on a provider setting staying correct forever, the
-- database now insists the claim be a verified one. Google sets
-- user_metadata.email_verified; some flows put email_verified at the top
-- level, so both are accepted.

create or replace function public.is_admin()
  returns boolean
  language sql
  stable
  security definer
  set search_path = ''
as $$
  select
    coalesce(
      (auth.jwt() -> 'user_metadata' ->> 'email_verified')::boolean,
      (auth.jwt() ->> 'email_verified')::boolean,
      false
    )
    and exists (
      select 1
      from public.admins a
      where a.email = lower(coalesce(auth.jwt() ->> 'email', ''))
    );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;
