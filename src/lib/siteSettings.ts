import { supabase } from "./supabase";

/** Admin-controlled announcement bar, stored as site_settings rows. */
export type SiteAnnouncement = {
  enabled: boolean;
  text: string;
  linkText: string;
  linkUrl: string;
};

/** Default = hidden. No rows in site_settings means the bar stays off. */
export const EMPTY_ANNOUNCEMENT: SiteAnnouncement = {
  enabled: false,
  text: "",
  linkText: "",
  linkUrl: "",
};

const ANNOUNCEMENT_KEYS = [
  "announcement_enabled",
  "announcement_text",
  "announcement_link_text",
  "announcement_link_url",
] as const;

// One settings read for the whole session (one shared promise so StrictMode's
// double mount cannot fire it twice). No per-page requests for the bar.
let announcementCache: SiteAnnouncement | null = null;
let announcementInflight: Promise<SiteAnnouncement> | null = null;

export function loadSiteAnnouncement(force = false): Promise<SiteAnnouncement> {
  if (!force && announcementCache) return Promise.resolve(announcementCache);
  if (!force && announcementInflight) return announcementInflight;
  const run = (async () => {
    const { data, error } = await supabase
      .from("site_settings")
      .select("key,value")
      .in("key", [...ANNOUNCEMENT_KEYS]);
    if (error) throw new Error(error.message);
    const values = new Map((data ?? []).map((row) => [row.key as string, row.value as string]));
    const value: SiteAnnouncement = {
      enabled: values.get("announcement_enabled") === "true",
      text: values.get("announcement_text") ?? "",
      linkText: values.get("announcement_link_text") ?? "",
      linkUrl: values.get("announcement_link_url") ?? "",
    };
    announcementCache = value;
    return value;
  })().finally(() => {
    announcementInflight = null;
  });
  if (!force) announcementInflight = run;
  return run;
}

/** The bar renders only when the admin switched it on AND wrote text. */
export function announcementVisible(value: SiteAnnouncement): boolean {
  return value.enabled && value.text.trim().length > 0;
}

export function clearAnnouncementCache(): void {
  announcementCache = null;
}

/** Admin save: one upsert of the four setting rows, then the cache refreshes. */
export async function saveSiteAnnouncement(
  value: SiteAnnouncement,
): Promise<string | null> {
  const payload = [
    { key: "announcement_enabled", value: String(value.enabled) },
    { key: "announcement_text", value: value.text },
    { key: "announcement_link_text", value: value.linkText },
    { key: "announcement_link_url", value: value.linkUrl },
  ];
  const { error } = await supabase
    .from("site_settings")
    .upsert(payload, { onConflict: "key" });
  if (error) return error.message;
  announcementCache = value;
  return null;
}
