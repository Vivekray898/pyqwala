-- ============================================================
-- 0006 — anonymous paper / syllabus submissions
--
-- Guests can drop a PYQ or a syllabus without any account. Every
-- such row lands as status = 'pending' and stays invisible until a
-- moderator / admin approves it. Files go to Cloudflare R2 under
-- pending-papers/, so the bucket needs the extra bookkeeping columns
-- plus a small append-only table for per-device rate limits.
-- ============================================================

-- ------------------------------------------------------------
-- papers: who sent it, the file hash (dedupe) and where the bytes live
-- ------------------------------------------------------------

alter table public.papers
  add column if not exists submitter_name text
    check (submitter_name is null or char_length(submitter_name) between 1 and 60);

alter table public.papers
  add column if not exists file_hash text
    check (file_hash is null or char_length(file_hash) between 32 and 128);

alter table public.papers
  add column if not exists storage_provider text not null default 'supabase'
    check (storage_provider in ('supabase', 'r2'));

create index if not exists papers_file_hash_idx
  on public.papers (file_hash)
  where file_hash is not null;

-- The 30-day sweep looks for old pending rows only.
create index if not exists papers_pending_age_idx
  on public.papers (created_at)
  where status = 'pending';

-- ------------------------------------------------------------
-- submit_events — per-device limits without storing personal data
--
-- The browser generates a random uuid once and keeps it in localStorage.
-- No IP, no email, no fingerprint: just "this browser sent N things".
-- ------------------------------------------------------------

create table if not exists public.submit_events (
  id         bigserial primary key,
  device_id  text not null check (char_length(device_id) between 8 and 64),
  kind       text not null check (kind in ('pyq', 'syllabus')),
  mode       text not null check (mode in ('file', 'drive')),
  created_at timestamptz not null default now()
);

create index if not exists submit_events_device_idx
  on public.submit_events (device_id, created_at desc);

alter table public.submit_events enable row level security;
-- No policies: only the service role (our API) reads or writes this table.

grant all on public.submit_events to service_role;
grant usage, select on sequence public.submit_events_id_seq to service_role;

-- ------------------------------------------------------------
-- RLS: anonymous INSERT, pending only
--
-- A guest row must be pending, must not be attributed to an account,
-- must carry a real title and must not be a draft. Nothing else is
-- allowed, so a guest can never publish, edit or delete anything.
-- ------------------------------------------------------------

drop policy if exists "guests submit pending papers" on public.papers;
create policy "guests submit pending papers"
  on public.papers for insert
  to anon
  with check (
    status = 'pending'
    and created_by is null
    and char_length(title) between 3 and 180
    and char_length(subject) between 1 and 80
    and semester between 1 and 8
    and (
      (kind = 'pyq' and year between 2000 and 2100) or
      (kind = 'syllabus' and year is null)
    )
    and (
      (type = 'file' and storage_path is not null and drive_url is null) or
      (type = 'drive' and drive_url is not null and storage_path is null)
    )
  );

-- The policy is useless without the INSERT privilege itself.
grant insert on public.papers to anon;

-- Guests never get UPDATE / DELETE. Staff keep the existing policies.
