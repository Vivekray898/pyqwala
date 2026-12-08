-- 0011 — Simple submit: the student sends only a file/link, a title and an
-- optional name. Type (PYQ / Syllabus / Notes), course, year, semester and
-- subject are set later by a moderator/admin with the inline edit, and a
-- pending paper can be approved only once they are set.
--
-- Old submissions keep their values. New ones arrive with them blank.

-- 1. papers: kind / course / semester / subject become optional.
alter table public.papers alter column kind drop not null;
alter table public.papers alter column course drop not null;
alter table public.papers alter column semester drop not null;
alter table public.papers alter column subject drop not null;

-- kind check: NULL passes a CHECK automatically, so unsorted rows are fine.
alter table public.papers drop constraint if exists papers_kind_check;
alter table public.papers
  add constraint papers_kind_check check (kind in ('pyq', 'syllabus', 'notes'));

-- year shape: an unsorted row has no kind and no year yet.
alter table public.papers drop constraint if exists papers_year_shape;
alter table public.papers
  add constraint papers_year_shape check (
    kind is null or
    (kind in ('pyq', 'notes') and year between 2000 and 2100) or
    (kind = 'syllabus' and year is null)
  );

-- 2. Guest insert policy: the student provides only the title and the source
--    (file XOR drive). Everything else is filled in during moderation.
drop policy if exists "guests submit pending papers" on public.papers;
create policy "guests submit pending papers"
  on public.papers for insert
  to anon
  with check (
    status = 'pending'
    and created_by is null
    and char_length(title) between 3 and 180
    and (
      (type = 'file' and storage_path is not null and drive_url is null) or
      (type = 'drive' and drive_url is not null and storage_path is null)
    )
  );

grant insert on public.papers to anon;

-- 3. submit_events: unsorted submissions still count towards the device
--    rate limits, so kind may be NULL there too.
alter table public.submit_events alter column kind drop not null;
alter table public.submit_events drop constraint if exists submit_events_kind_check;
alter table public.submit_events
  add constraint submit_events_kind_check check (kind in ('pyq', 'syllabus', 'notes'));

-- 4. paper_admin_stats(): expose the unsorted count for the queue header.
create or replace function public.paper_admin_stats()
returns jsonb
language sql
stable
set search_path = ''
as $function$
  select jsonb_build_object(
    'total', count(*)::int,
    'pending', count(*) filter (where status = 'pending')::int,
    'published', count(*) filter (where status = 'published')::int,
    'pendingToday', count(*) filter (
      where status = 'pending'
        and created_at >= date_trunc('day', now())
    )::int,
    'pendingPyq', count(*) filter (where status = 'pending' and kind = 'pyq')::int,
    'pendingSyllabus', count(*) filter (where status = 'pending' and kind = 'syllabus')::int,
    'pendingNotes', count(*) filter (where status = 'pending' and kind = 'notes')::int,
    'pendingUnsorted', count(*) filter (where status = 'pending' and kind is null)::int
  )
  from public.papers;
$function$;

revoke all on function public.paper_admin_stats() from public;
grant execute on function public.paper_admin_stats() to authenticated;

-- 5. RLS matrix after this migration (papers):
--    SELECT   everyone -> status = 'published'; submitter -> own rows;
--             moderator+ -> all rows
--    INSERT   anon      -> pending only, title 3-180, file XOR drive;
--                        kind/course/year/semester/subject may be NULL
--             authenticated -> own pending (or admin anything)
--    UPDATE   moderator+ -> any field (they sort + approve here)
--    DELETE   admin -> any; moderator -> only pending/rejected
