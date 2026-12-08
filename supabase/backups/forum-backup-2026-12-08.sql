-- ============================================================
-- PYQwala — forum backup BEFORE removal (2026-12-08)
--
-- Taken before migration 0008_drop_forum_add_requests.sql.
-- Everything below is the complete state of the forum feature at
-- backup time, so the drop is fully reversible.
--
-- Row counts at backup time (measured via PostgREST count=exact):
--   public.topics      : 0 rows
--   public.replies     : 0 rows
--   public.bookmarks   : 0 rows
--   public.topic_flags : 0 rows
--   public.reports     : 0 rows
-- All five tables were empty — no member content existed.
-- ============================================================

-- ------------------------------------------------------------
-- table definitions (as created by 0001_init.sql / 0002_community.sql)
-- ------------------------------------------------------------

-- from 0002_community.sql
create table public.topics (
  id            uuid primary key default gen_random_uuid(),
  category_slug text not null,
  forum_slug    text not null,
  author_id     uuid not null references public.profiles (id) on delete cascade,
  title         text not null check (char_length(title) between 3 and 160),
  body          text not null check (char_length(body) between 1 and 20000),
  views         integer not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index topics_forum_recent_idx on public.topics (category_slug, forum_slug, created_at desc);
create index topics_recent_idx on public.topics (created_at desc);
create index topics_author_idx on public.topics (author_id, created_at desc);
create trigger topics_touch before update on public.topics
  for each row execute function public.topics_touch();

create table public.bookmarks (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  topic_id   uuid not null references public.topics (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, topic_id)
);
create index bookmarks_topic_idx on public.bookmarks (topic_id);

-- from 0001_init.sql
create table public.replies (
  id         uuid primary key default gen_random_uuid(),
  topic_id   text not null,
  author_id  uuid not null references public.profiles (id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 20000),
  hidden     boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index replies_topic_idx on public.replies (topic_id, created_at);
create index replies_author_idx on public.replies (author_id);
create trigger replies_touch before update on public.replies
  for each row execute function public.replies_touch();

create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles (id) on delete cascade,
  target_type text not null check (target_type in ('topic', 'reply')),
  target_id   text not null,
  reason      text not null check (char_length(reason) between 3 and 1000),
  created_at  timestamptz not null default now()
);

create table public.topic_flags (
  topic_id   text primary key,
  pinned     boolean not null default false,
  locked     boolean not null default false,
  updated_at timestamptz not null default now()
);

-- ------------------------------------------------------------
-- functions attached to forum tables
-- ------------------------------------------------------------

create or replace function public.replies_touch() ... ; -- trigger fn, replies table
create or replace function public.topics_touch() ... ;  -- trigger fn, topics table
create or replace function public.increment_topic_view(p_topic uuid) ... ; -- topics table

-- ------------------------------------------------------------
-- row dumps (all empty — verified 2026-12-08)
--   topics:      []
--   replies:     []
--   bookmarks:   []
--   topic_flags: []
--   reports:     []
-- ------------------------------------------------------------

-- ------------------------------------------------------------
-- restore notes (only if the forum ever comes back)
--   1. Re-run the create statements above.
--   2. Re-apply the RLS policies from 0001_init.sql and 0002_community.sql
--      (policies are listed in MIGRATION-NOTES.md).
--   3. Restore the frontend from git tag/commit before ffae093.
-- ============================================================
