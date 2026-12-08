-- ============================================================
-- 0007 — Notes library
--
-- Notes become a third kind in the same papers table, exactly like
-- PYQ and syllabus. A note is tied to an exam year (same as PYQ).
-- No new table, no new bucket, no new env vars.
-- ============================================================

-- 1. papers.kind: allow 'notes'
alter table public.papers drop constraint if exists papers_kind_check;
alter table public.papers
  add constraint papers_kind_check check (kind in ('pyq', 'syllabus', 'notes'));

-- 2. A note always has a year, like a PYQ. Syllabus keeps year = null.
alter table public.papers drop constraint if exists papers_year_shape;
alter table public.papers
  add constraint papers_year_shape check (
    (kind in ('pyq', 'notes') and year between 2000 and 2100) or
    (kind = 'syllabus' and year is null)
  );

-- 3. Guests may submit notes too — same pending-only rule.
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

-- 4. submit_events.kind: allow 'notes'
alter table public.submit_events drop constraint if exists submit_events_kind_check;
alter table public.submit_events
  add constraint submit_events_kind_check check (kind in ('pyq', 'syllabus', 'notes'));

-- 5. paper_library_meta(): add the notes total. The per-kind counts are
--    already generic, they pick notes up automatically.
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

-- 6. Old forum notes: the topics table holds zero rows, so there is no
--    real user content to migrate. Nothing to do here — verified at build
--    time. The notes forum cards were static seed data in the app code and
--    are removed there.
