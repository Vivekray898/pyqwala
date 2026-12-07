-- Announcement bar is admin-controlled through site_settings rows:
--   announcement_enabled      ('true' / 'false')
--   announcement_text
--   announcement_link_text
--   announcement_link_url
-- Missing rows mean the bar is hidden (default OFF). The admin UI at
-- /admin/options upserts these four rows; no hardcoded text anywhere.

-- Drop the old single-string announcement (it carried the stale domain copy);
-- the admin writes fresh text from the panel.
delete from public.site_settings where key = 'announcement';
