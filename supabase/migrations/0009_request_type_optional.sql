-- 0009 — Request form simplified: detail + optional naam only.
--
-- The /request form no longer asks type / course / year / semester / subject
-- separately — students write everything in the detail box. The `type`
-- column stays (old rows keep their value), it just becomes optional with a
-- neutral default.
--
-- Also fixes a gap in 0008: the grants there revoked service_role's access,
-- so the API (which talks with the service key) could not read the queue.

alter table public.requests
  alter column type drop not null;
alter table public.requests
  alter column type set default 'general';

-- widen the check: 'general' joins the family, blank is fine too
alter table public.requests
  drop constraint requests_type_check;
alter table public.requests
  add constraint requests_type_check
  check (type is null or type in ('pyq', 'syllabus', 'notes', 'other', 'general'));

-- 0008 gap fix: the service role (API server) must read/insert/update/delete
grant select, insert, update, delete on public.requests to service_role;
