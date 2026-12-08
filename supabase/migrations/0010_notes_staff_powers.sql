-- ============================================================
-- 0010 — Notes backend + staff powers (self-contained refine)
--
-- The live project never ran 0007, so notes were frontend-only: the
-- kind constraint still rejected 'notes', the guest insert policy had
-- no notes branch, and library counts ignored notes. This migration
-- re-applies those 0007 essentials (idempotent — safe even if 0007 is
-- later applied) and adds the staff-power pieces the panels need:
-- a "needs admin review" flag and per-kind pending counts.
-- ============================================================

-- 1. papers.kind: allow 'notes'
alter table public.papers drop constraint if exists papers_kind_check;
alter table public.papers
  add constraint papers_kind_check check (kind in ('pyq', 'syllabus', 'notes'));

-- 2. A note always has a year (like a PYQ); syllabus keeps year = null.
alter table public.papers drop constraint if exists papers_year_shape;
alter table public.papers
  add constraint papers_year_shape check (
    (kind in ('pyq', 'notes') and year between 2000 and 2100) or
    (kind = 'syllabus' and year is null)
  );

-- 3. Guest insert policy — rebuilt with the notes branch. The live policy
--    currently rejects every anon insert, so this drop/recreate is also a
--    straight bug fix. A guest row must be pending, unattributed, with a
--    real title/subject, a valid course/year/semester shape and file XOR
--    drive. A guest can never publish, edit or delete anything.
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
      (kind in ('pyq', 'notes') and year between 2000 and 2100) or
      (kind = 'syllabus' and year is null)
    )
    and (
      (type = 'file' and storage_path is not null and drive_url is null) or
      (type = 'drive' and drive_url is not null and storage_path is null)
    )
  );

grant insert on public.papers to anon;

-- 4. submit_events.kind: allow 'notes' (rate-limit bookkeeping for notes too)
alter table public.submit_events drop constraint if exists submit_events_kind_check;
alter table public.submit_events
  add constraint submit_events_kind_check check (kind in ('pyq', 'syllabus', 'notes'));

-- 5. paper_library_meta(): notes totals + counts. The per-kind count CTEs
--    are generic, so adding the notes branch to the totals is the only
--    change; the full function body is re-stated idempotently.
create or replace function public.paper_library_meta()
returns jsonb
language sql
stable
set search_path = ''
as $function$
  with published as (
    select kind, course, year, semester, subject
    from public.papers
    where status = 'published'
  ),
  course_counts as (
    select kind, course, count(*)::int as n
    from published
    group by kind, course
  ),
  year_counts as (
    select kind, course, year, count(*)::int as n
    from published
    where year is not null
    group by kind, course, year
  ),
  semester_counts as (
    select kind, course, year, semester, count(*)::int as n
    from published
    group by kind, course, year, semester
  ),
  subject_counts as (
    select kind, course, year, semester, subject, count(*)::int as n
    from published
    group by kind, course, year, semester, subject
  ),
  totals as (
    select
      count(*) filter (where kind = 'pyq')::int as papers,
      count(*) filter (where kind = 'syllabus')::int as syllabus,
      count(*) filter (where kind = 'notes')::int as notes
    from published
  )
  select jsonb_build_object(
    'courses', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object('code', c.code, 'name', c.name)
          order by c.code
        ),
        '[]'::jsonb
      )
      from public.paper_courses c
    ),
    'years', (
      select coalesce(
        jsonb_agg(jsonb_build_object('year', y.year) order by y.year),
        '[]'::jsonb
      )
      from public.paper_years y
    ),
    'semesters', (
      select coalesce(
        jsonb_agg(jsonb_build_object('number', s.number) order by s.number),
        '[]'::jsonb
      )
      from public.paper_semesters s
    ),
    'subjects', (
      select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', s.id,
            'course', s.course,
            'semester', s.semester,
            'name', s.name
          )
          order by s.name
        ),
        '[]'::jsonb
      )
      from public.paper_subjects s
    ),
    'counts', jsonb_build_object(
      'courses', (
        select coalesce(
          jsonb_agg(
            jsonb_build_object('kind', kind, 'course', course, 'count', n)
            order by kind, course
          ),
          '[]'::jsonb
        )
        from course_counts
      ),
      'years', (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'kind', kind,
              'course', course,
              'year', year,
              'count', n
            )
            order by kind, course, year
          ),
          '[]'::jsonb
        )
        from year_counts
      ),
      'semesters', (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'kind', kind,
              'course', course,
              'year', year,
              'semester', semester,
              'count', n
            )
            order by kind, course, year, semester
          ),
          '[]'::jsonb
        )
        from semester_counts
      ),
      'subjects', (
        select coalesce(
          jsonb_agg(
            jsonb_build_object(
              'kind', kind,
              'course', course,
              'year', year,
              'semester', semester,
              'subject', subject,
              'count', n
            )
            order by kind, course, year, semester, subject
          ),
          '[]'::jsonb
        )
        from subject_counts
      )
    ),
    'stats', (
      select jsonb_build_object(
        'papers', papers,
        'syllabus', syllabus,
        'notes', notes
      )
      from totals
    )
  );
$function$;

revoke all on function public.paper_library_meta() from public;
grant execute on function public.paper_library_meta() to anon, authenticated;

-- 6. Moderator cannot delete published papers (0003 policy), so they mark
--    them for the admin instead. Admin sees the badge and deletes.
alter table public.papers
  add column if not exists needs_admin_review boolean not null default false;

-- 7. Per-kind pending counts for the admin queue header
--    ("Pending: X PYQ, Y Syllabus, Z Notes"). Same function, same grants.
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
    'pendingNotes', count(*) filter (where status = 'pending' and kind = 'notes')::int
  )
  from public.papers;
$function$;

revoke all on function public.paper_admin_stats() from public;
grant execute on function public.paper_admin_stats() to authenticated;

-- 8. RLS matrix reference (verified against the policies above):
--
--    SELECT  papers:
--      everyone      -> status = 'published'  (approved PYQ / Syllabus / Notes)
--      submitter     -> created_by = auth.uid() (own rows, any status)
--      moderator+    -> all rows (pending queue + published list)
--    INSERT  papers:
--      anon          -> status = 'pending' only, no created_by, valid kind
--                       ('pyq' | 'syllabus' | 'notes'), file XOR drive
--      authenticated -> own row, pending (admin may publish own)
--    UPDATE  papers:
--      moderator+    -> any paper (approve / reject / edit metadata /
--                       unpublish / needs_admin_review flag)
--    DELETE  papers:
--      admin         -> any paper (permanent delete with R2 cleanup)
--      moderator     -> only status in ('pending', 'rejected') — never a
--                       published paper
--
--    Notes need no extra policy: kind = 'notes' passes the same checks, and
--    papers_kind_check is the only kind gate.
