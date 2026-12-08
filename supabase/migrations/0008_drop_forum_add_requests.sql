-- ============================================================
-- PYQwala 0008 — drop the forum, add the requests table
--
-- The site is a paper library now: PYQ, Syllabus, Notes, and one
-- anonymous Request form. Discussions, replies, saves, topic flags
-- and the topic-only report queue go away completely.
--
-- Backup first: supabase/backups/forum-backup-2026-12-08.sql
-- Notes: supabase/MIGRATION-NOTES.md
-- ============================================================

-- ------------------------------------------------------------
-- 1. forum tables — drop with everything attached
-- ------------------------------------------------------------

-- reports: target_type is 'topic' | 'reply' only — forum-only by design.
drop table if exists public.reports cascade;

drop table if exists public.topic_flags cascade;
drop table if exists public.bookmarks cascade;
drop table if exists public.replies cascade;
drop table if exists public.topics cascade;

-- functions + triggers that only exist for forum tables (cascade removes
-- the triggers; the functions are dropped explicitly).
drop function if exists public.increment_topic_view(uuid);
drop function if exists public.topics_touch();
drop function if exists public.replies_touch();

-- ------------------------------------------------------------
-- 2. requests — one row per "mujhe yeh chahiye"
-- ------------------------------------------------------------

create table if not exists public.requests (
  id         uuid primary key default gen_random_uuid(),
  type       text not null check (type in ('pyq', 'syllabus', 'notes', 'other')),
  course     text,
  year       integer,
  semester   integer,
  subject    text,
  message    text not null check (char_length(message) between 3 and 1000),
  name       text check (char_length(name) <= 60),
  status     text not null default 'pending' check (status in ('pending', 'done')),
  device_id  text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists requests_status_recent_idx
  on public.requests (status, created_at desc);
create index if not exists requests_device_recent_idx
  on public.requests (device_id, created_at desc);

alter table public.requests enable row level security;

-- Anyone can ask for material — no login, same spirit as anonymous submits.
create policy "anyone can request material"
  on public.requests for insert
  to public
  with check (status = 'pending');

-- Requests are private: only staff (moderator/admin) can read the queue,
-- and only staff can mark done or delete. Public users never see
-- other users' requests.
create policy "staff read the request queue"
  on public.requests for select
  to public
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('admin', 'moderator')
    )
  );

create policy "staff update requests"
  on public.requests for update
  to public
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('admin', 'moderator')
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('admin', 'moderator')
    )
  );

create policy "staff delete requests"
  on public.requests for delete
  to public
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role in ('admin', 'moderator')
    )
  );

-- ------------------------------------------------------------
-- 3. grants (schema is locked down by default in this project)
-- ------------------------------------------------------------

-- Supabase's default privileges grant everything to anon/authenticated;
-- tighten requests so anon keeps insert only, and authenticated keeps the
-- queue access. RLS guards every path regardless.
revoke all on public.requests from anon;
revoke all on public.requests from authenticated;
grant insert on public.requests to anon;
grant insert on public.requests to authenticated;
grant select, update, delete on public.requests to authenticated;
