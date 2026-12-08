-- 0012_null_safe_taxonomy.sql
--
-- The simplified submit form arrives with kind/course/year/semester/subject
-- blank (0011 made them optional). But the papers_sync_taxonomy trigger from
-- 0003 inserted unconditionally:
--
--   insert into paper_courses (code, name) values (trim(new.course), ...)
--   insert into paper_semesters (number) values (new.semester)
--   insert into paper_subjects (course, semester, name) values (...)
--
-- With course/semester/subject NULL those inserts violated their NOT NULL
-- keys (23502: "null value in column \"code\" of relation \"paper_courses\""),
-- so every unsorted submission failed and /api/submit/create answered 500
-- "Save nahi hua. Phir se try karo." Sorting a row later still fires the
-- trigger (it also runs on UPDATE OF those columns), so the pickers stay
-- complete — the trigger just has to skip the blank parts.

create or replace function public.papers_sync_taxonomy()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.course is not null and length(trim(new.course)) > 0 then
    insert into public.paper_courses (code, name)
    values (trim(new.course), trim(new.course))
    on conflict (code) do nothing;
  end if;

  if new.year is not null then
    insert into public.paper_years (year) values (new.year)
    on conflict (year) do nothing;
  end if;

  if new.semester is not null then
    insert into public.paper_semesters (number) values (new.semester)
    on conflict (number) do nothing;
  end if;

  if new.course is not null and length(trim(new.course)) > 0
     and new.semester is not null
     and new.subject is not null and length(trim(new.subject)) > 0 then
    insert into public.paper_subjects (course, semester, name)
    values (trim(new.course), new.semester, trim(new.subject))
    on conflict (course, semester, name) do nothing;
  end if;

  return new;
end;
$$;

drop trigger if exists papers_sync_taxonomy on public.papers;
create trigger papers_sync_taxonomy
  after insert or update of course, year, semester, subject on public.papers
  for each row execute function public.papers_sync_taxonomy();
