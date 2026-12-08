# Migration notes — Forum removal → Request form (2026-12-08)

Forum is being removed from the whole site (frontend, backend, Supabase) and
replaced by one simple anonymous **Request** form (`/request` → `requests`
table → moderator/admin queue with Done / Delete).

## 1. Backup

`supabase/backups/forum-backup-2026-12-08.sql` — schema of every forum table
plus row dumps. Row counts at backup time: **all five tables empty (0 rows)**.

## 2. Forum tables dropped from Supabase (migration `0008_drop_forum_add_requests.sql`)

| Table | Created by | Rows at backup | Why it goes |
|---|---|---|---|
| `topics` | 0002 | 0 | discussion threads |
| `replies` | 0001 | 0 | thread replies/comments |
| `bookmarks` | 0002 | 0 | "saved discussions" |
| `topic_flags` | 0001 | 0 | pin/lock seeded topics |
| `reports` | 0001 | 0 | report queue for topics/replies only (`target_type in ('topic','reply')`) |

**Kept untouched:** `profiles`, `papers`, `paper_years`, `paper_subjects`,
`paper_semesters`, `paper_courses`, `saved_papers`, `paper_rejections`,
`submit_events`, `mod_log`, `site_settings`.

Also dropped with the tables: their RLS policies, indexes, grants, the
triggers `topics_touch` / `replies_touch`, and the functions
`topics_touch()`, `replies_touch()`, `increment_topic_view(uuid)`.
`mod_log` stays (it also logs paper moderation); request actions will reuse it.

## 3. New `requests` table (same migration)

`id, type ('pyq'|'syllabus'|'notes'|'other'), course, year, semester,
subject, message, name, status ('pending'|'done'), device_id, created_at`.
RLS: anyone may INSERT; SELECT / UPDATE / DELETE only for admin + moderator.
No replies, comments, votes or file storage — text only, no R2.

## 4. Frontend routes removed

`/forum`, `/forum/*` (previous-papers, course-outlines, notes, semester-notes,
lab-manuals, formula-sheets, handwritten, video-lectures, summaries,
foreign-author, requests, shared-drives, templates, report, slug),
`/category/*`, `/topic/*`, `/new` (NewDiscussion), `/leaderboard`,
`/discover`. **All of them now redirect to Home** (the few old
forum→library redirects pointed at forum slugs, so they go too).

## 5. Frontend files removed

- `src/pages/Forum.tsx`, `Topic.tsx`, `Category.tsx`, `NewDiscussion.tsx`,
  `Discover.tsx`, `Leaderboard.tsx`
- `src/lib/topics.ts` (forum/thread queries), `src/lib/following.ts`
  (followed forums, only used by Forum.tsx)

## 6. Frontend files edited

- `src/Router.tsx` — routes + redirects
- `src/App.tsx` — desktop nav, mobile drawer, "+" sheet, forumsActive logic
- `src/pages/Home.tsx` — forum card + whole "Forum (optional)" section →
  "Request karo" card
- `src/pages/Search.tsx` — topics/threads removed from results and filters
- `src/pages/Guidelines.tsx` — rewritten: PYQ/Syllabus/Notes/Request rules,
  no forum rules
- `src/pages/Staff.tsx` — kept (it lists admins/moderators from `profiles`,
  not forum ranks); forum-flavoured copy replaced
- `src/pages/Login.tsx`, `src/pages/Register.tsx`, `src/pages/Privacy.tsx`,
  `src/pages/Contact.tsx` — forum copy updated
- `src/auth/guards.tsx` — "Wapas forum pe" → Home
- `src/components/UserMenu.tsx`, `src/App.tsx` drawer — "Discussion shuru karo"
  → "Request karo"
- `src/components/AuthShell.tsx` — login pitch points de-forumed
- `src/components/Icon.tsx` — unused `reply` icon removed
- `src/lib/format.ts` — comment wording
- `src/seed.ts` — forum bundle (categories/forums/topics/posts/members
  post-counts/activity/leaderboard) removed; only Staff page data +
  footer links remain
- `src/lib/pageTitle.ts`, `src/lib/supabase.ts` — forum titles and row types
- `src/styles.css` — forum-only CSS blocks removed
- `src/pages/panel/*` — already forum-free; Moderator/Admin gain the
  Requests queue

## 7. New files

- `supabase/migrations/0008_drop_forum_add_requests.sql`
- `src/lib/requests.ts` (browser side: submit via API, staff queue actions)
- `src/pages/Request.tsx` (`/request`, one-screen anonymous form)
- `src/pages/panel/RequestQueue.tsx` (Done / Delete list)
- `POST /api/request/create` in `api/_handler.ts` (honeypot + device rate
  limits, no file upload)

## 8. Migration `0009_request_type_optional.sql` (applies on top of 0008)

The Request form was simplified to detail + optional naam only:

- `requests.type` is now optional, default `'general'`; check widened to
  include `'general'`. Old rows keep their original type value.
- Grants fix: 0008 revoked `service_role` access by accident — 0009 grants
  `select, insert, update, delete on requests to service_role` so the API
  server can write and read the queue.

## 9. How to apply

Run `0008_drop_forum_add_requests.sql` and then
`0009_request_type_optional.sql` in the Supabase dashboard SQL editor
(same as previous migrations). Both are idempotent.

## 10. Migration `0010_notes_staff_powers.sql` (applies on top of 0009)

Refine pass for the three libraries. **0007 was never applied to the live
project**, so 0010 re-applies the 0007 essentials idempotently and adds:

- `papers.kind` accepts `'notes'`; `papers_year_shape` treats notes like
  PYQ (year required). `submit_events.kind` accepts `'notes'`.
- **Bug fix:** the live "guests submit pending papers" policy rejected
  every anonymous insert (even PYQ). 0010 drops and recreates it with the
  notes branch: anon can insert only `status='pending'`, unattributed,
  file XOR drive. Plus `grant insert on public.papers to anon`.
- `paper_library_meta()` now reports notes totals/counts (Home stats,
  /notes counts, subject counts become real).
- `papers.needs_admin_review boolean not null default false` — the flag a
  moderator sets on a published paper they may not delete themselves; the
  admin sees the badge and deletes it (with R2 cleanup).
- `paper_admin_stats()` now also returns `pendingPyq`, `pendingSyllabus`,
  `pendingNotes` for the queue header ("Pending: X PYQ, Y Syllabus, Z Notes").
- Notes need **no new table and no new RLS policy**: they are `kind='notes'`
  rows in `papers` under the same matrix — anon inserts pending only,
  everyone reads `published`, the submitter reads their own rows,
  moderators read/update everything, and only admin can delete a
  published row.

## 11. How to apply

Run `0010_notes_staff_powers.sql` in the Supabase dashboard SQL editor
(same as previous migrations). It is idempotent — safe even if 0007 gets
applied later. Nothing else needs to run before it.

## 12. Migration `0011_simple_submit.sql` (applies after 0010)

The submit page is now one card: file-or-link, one detail line, optional
name. The student no longer picks the type or the taxonomy, so:

- `papers.kind / course / semester / subject` lose NOT NULL; `papers_kind_check`
  and `papers_year_shape` are recreated so a pending row may arrive with
  everything blank (`kind is null`), while PYQ/Notes still need a year and
  Syllabus still needs none once sorted.
- The guest insert policy keeps only two rules: title 3–180 and file XOR
  drive. Everything else is filled in during moderation.
- `submit_events.kind` becomes nullable so unsorted submissions still count
  towards the device rate limits.
- `paper_admin_stats()` gains `pendingUnsorted` for the queue header.

Approval gating lives in the app (the API runs on the service key, which
bypasses RLS): `/api/staff/moderate` refuses to approve a pending paper
until kind, course, semester and subject are set — "Pehle type, course,
semester aur subject set karo." Moderators set them with the inline edit
on the queue card.

## 13. How to apply

Run `0010_notes_staff_powers.sql` first (still pending on the live
project), then `0011_simple_submit.sql`. Both are idempotent.

## 14. Migration `0012_null_safe_taxonomy.sql` (applies after 0011)

Root cause of the 500 on simple submissions. The `papers_sync_taxonomy`
trigger from 0003 inserted into `paper_courses` / `paper_semesters` /
`paper_subjects` unconditionally, so the first unsorted submission (all
taxonomy columns NULL since 0011) died with

    23502: null value in column "code" of relation "paper_courses"
    violates not-null constraint

and `/api/submit/create` answered 500 "Save nahi hua. Phir se try karo."

0012 recreates the same function with null guards on every insert. The
trigger still fires when staff sort a pending row (it runs on
`UPDATE OF course, year, semester, subject`), so the public pickers keep
filling in exactly as before. Idempotent.
