import { supabase } from "./supabase";

// ------------------------------------------------------------
// shapes — these names match the Supabase columns exactly
// ------------------------------------------------------------

export type PaperKind = "pyq" | "syllabus" | "notes";
export type PaperType = "file" | "drive";
export type PaperStatus = "published" | "pending" | "rejected" | "draft";

export type Paper = {
  id: string;
  course: string;
  year: number | null;
  semester: number;
  subject: string;
  title: string;
  kind: PaperKind;
  type: PaperType;
  storage_path: string | null;
  drive_url: string | null;
  status: PaperStatus;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  /** Guest submissions only: the name typed on the form, else "Anonymous". */
  submitter_name?: string | null;
  /** SHA-256 of the uploaded PDF, for duplicate detection. */
  file_hash?: string | null;
  /** "supabase" = old bucket, "r2" = anonymous submissions. */
  storage_provider?: "supabase" | "r2";
};

export type PaperCourse = {
  code: string;
  name: string;
};

export type PaperYear = { year: number };
export type PaperSemester = { number: number };
export type PaperSubject = {
  id: string;
  course: string;
  semester: number;
  name: string;
};

export type PaperCatalog = {
  courses: PaperCourse[];
  years: PaperYear[];
  semesters: PaperSemester[];
  subjects: PaperSubject[];
};

export type PaperCourseCount = {
  kind: PaperKind;
  course: string;
  count: number;
};
export type PaperYearCount = PaperCourseCount & { year: number };
export type PaperSemesterCount = PaperYearCount & { semester: number };
export type PaperSubjectCount = PaperSemesterCount & { subject: string };

export type PaperCounts = {
  courses: PaperCourseCount[];
  years: PaperYearCount[];
  semesters: PaperSemesterCount[];
  subjects: PaperSubjectCount[];
};

export type PaperStats = { papers: number; syllabus: number; notes: number };

/** Everything card screens need, fetched in one aggregate call. */
export type PaperLibraryMeta = PaperCatalog & {
  counts: PaperCounts;
  stats: PaperStats;
};

/** Only columns rendered on public paper cards. */
export type PaperListItem = Pick<
  Paper,
  | "id"
  | "course"
  | "year"
  | "semester"
  | "subject"
  | "title"
  | "kind"
  | "type"
  | "storage_path"
  | "drive_url"
  | "storage_provider"
>;

export type AdminPaperRow = Omit<
  PaperListItem,
  "kind" | "course" | "semester" | "subject"
> & {
  // Simple submit leaves these blank; staff set them before approval.
  kind: PaperKind | null;
  course: string | null;
  semester: number | null;
  subject: string | null;
  status: PaperStatus;
  created_at: string;
  needs_admin_review?: boolean;
  submitter_name?: string | null;
  storage_provider?: "supabase" | "r2";
};

export type PaperPage = {
  papers: PaperListItem[];
  total: number;
};

export type AdminPaperPage = {
  papers: AdminPaperRow[];
  total: number;
};

export type PaperLibrary = PaperLibraryMeta & { papers: PaperListItem[] };

export type PaperDraft = {
  course: string;
  year: number | null;
  semester: number;
  subject: string;
  title: string;
  kind: PaperKind;
  type: PaperType;
  status: PaperStatus;
  storagePath: string | null;
  driveUrl: string | null;
};

export type SavedPaper = {
  paper_id: string;
  created_at: string;
  paper: Paper | null;
};

// ------------------------------------------------------------
// labels + small helpers
// ------------------------------------------------------------

export const semesterNames = [
  "1st Sem",
  "2nd Sem",
  "3rd Sem",
  "4th Sem",
  "5th Sem",
  "6th Sem",
  "7th Sem",
  "8th Sem",
];

/** Same course order on Home, PYQs, Syllabus and every panel. */
export const COURSE_ORDER = ["BA", "BSC", "BCOM"] as const;

export function sortCourses(courses: PaperCourse[]): PaperCourse[] {
  return [...courses].sort((a, b) => {
    const ai = COURSE_ORDER.indexOf(a.code.toUpperCase() as (typeof COURSE_ORDER)[number]);
    const bi = COURSE_ORDER.indexOf(b.code.toUpperCase() as (typeof COURSE_ORDER)[number]);
    return (ai < 0 ? 99 : ai) - (bi < 0 ? 99 : bi) || a.code.localeCompare(b.code);
  });
}

export function semesterLabel(number: number): string {
  return semesterNames[number - 1] ?? `${number} Sem`;
}

export function statusLabel(status: PaperStatus): string {
  if (status === "published") return "Approved";
  if (status === "pending") return "Pending";
  if (status === "rejected") return "Rejected";
  return "Draft";
}

/** Null-safe label for the queue cards — unsorted rows show a dash. */
export function semesterMeta(number: number | null): string {
  return number ? semesterLabel(number) : "—";
}

export function kindLabel(kind: PaperKind | null): string {
  if (kind === "pyq") return "PYQ";
  if (kind === "notes") return "Notes";
  if (kind === "syllabus") return "Syllabus";
  return "Set nahi kiya";
}

export function isPlaceholder(value: string | null | undefined): boolean {
  return Boolean(value && /placeholder/i.test(value));
}

export function paperRoute(paper: Paper): string {
  return `/paper/${paper.id}`;
}

export function subjectPath(paper: Paper): string {
  let base: string;
  if (paper.kind === "pyq") {
    base = `/pyqs/${paper.course.toLowerCase()}${paper.year ? `/${paper.year}` : ""}`;
  } else if (paper.kind === "notes") {
    base = `/notes/${paper.course.toLowerCase()}/${paper.year ?? ""}`;
  } else {
    base = `/syllabus/${paper.course.toLowerCase()}`;
  }
  return `${base}/sem-${paper.semester}/${encodeURIComponent(paper.subject)}`;
}

export function catalogFor(
  catalog: PaperCatalog,
  course: string,
  semester: number
): string[] {
  return catalog.subjects
    .filter(
      (entry) =>
        entry.course.toLowerCase() === course.toLowerCase() &&
        entry.semester === semester
    )
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));
}

export function courseName(catalog: PaperCatalog, code: string): string {
  return catalog.courses.find((entry) => entry.code === code)?.name ?? code;
}

export function courseHint(code: string): string {
  if (code === "BA") return "Arts / honours";
  if (code === "BSc") return "Science";
  if (code === "BCom") return "Commerce";
  return "Apna course";
}

/** Google Drive + OneDrive links only. A normal http link is rejected. */
export function cleanDriveUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    const host = url.hostname.toLowerCase();
    const allowed =
      host === "drive.google.com" ||
      host === "docs.google.com" ||
      host.endsWith(".google.com") ||
      host === "1drv.ms" ||
      host === "onedrive.live.com" ||
      host.endsWith(".sharepoint.com");
    return allowed ? url.toString() : null;
  } catch {
    return null;
  }
}

export function isPdfFile(file: File): boolean {
  return (
    file.type === "application/pdf" ||
    file.name.toLowerCase().endsWith(".pdf")
  );
}

export function slugPart(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

// ------------------------------------------------------------
// reading
// ------------------------------------------------------------

function fail(message: string, cause?: { message?: string } | null): Error {
  if (cause?.message) console.error(message, cause.message);
  return new Error(message);
}

const PUBLIC_COLUMNS =
  "id,course,year,semester,subject,title,kind,type,storage_path,drive_url,storage_provider";
const ADMIN_COLUMNS = `${PUBLIC_COLUMNS},status,created_by,created_at,updated_at,submitter_name,needs_admin_review`;
const PAGE_SIZE = 25;
const PUBLIC_PAGE_SIZE = 50;

let metaCache: PaperLibraryMeta | null = null;
let metaInflight: Promise<PaperLibraryMeta> | null = null;
const publicPageCache = new Map<string, PaperPage>();
const publicPageInflight = new Map<string, Promise<PaperPage>>();
const adminPageCache = new Map<string, AdminPaperPage>();
const adminPageInflight = new Map<string, Promise<AdminPaperPage>>();
const pendingCache = new Map<string, AdminPaperPage>();
const pendingInflight = new Map<string, Promise<AdminPaperPage>>();
const savedIdsCache = new Map<string, Set<string>>();
const savedPapersCache = new Map<string, Paper[]>();
const savedPapersInflight = new Map<string, Promise<SavedPaper[]>>();
const mySubmissionsCache = new Map<string, Paper[]>();
const mySubmissionsInflight = new Map<string, Promise<Paper[]>>();
const savedIdsInflight = new Map<string, Promise<Set<string>>>();
const rejectionCache = new Map<string, Record<string, string>>();
const rejectionInflight = new Map<string, Promise<Record<string, string>>>();
const searchCache = new Map<string, PaperListItem[]>();
const searchInflight = new Map<string, Promise<PaperListItem[]>>();
const paperCache = new Map<string, Paper>();
const staffPublishedCache = new Map<string, AdminPaperRow[]>();
const staffPublishedInflight = new Map<string, Promise<AdminPaperRow[]>>();
let adminStatsCache: Awaited<ReturnType<typeof loadAdminStats>> | null = null;
let adminStatsInflight: ReturnType<typeof loadAdminStats> | null = null;

/** Taxonomy + counts are stable for the session; admin writes invalidate them. */
export function invalidatePaperCache(): void {
  metaCache = null;
  metaInflight = null;
  publicPageCache.clear();
  publicPageInflight.clear();
  adminPageCache.clear();
  adminPageInflight.clear();
  pendingCache.clear();
  pendingInflight.clear();
  savedPapersCache.clear();
  savedPapersInflight.clear();
  mySubmissionsCache.clear();
  mySubmissionsInflight.clear();
  savedIdsInflight.clear();
  rejectionCache.clear();
  rejectionInflight.clear();
  searchCache.clear();
  searchInflight.clear();
  paperCache.clear();
  adminStatsCache = null;
  adminStatsInflight = null;

  staffPublishedCache.clear();}

/** Auth changes must never leak one member's cached panel rows to another. */
export function clearPrivateDataCache(): void {
  adminPageCache.clear();
  adminPageInflight.clear();
  pendingCache.clear();
  pendingInflight.clear();
  savedIdsCache.clear();
  savedIdsInflight.clear();
  savedPapersCache.clear();
  savedPapersInflight.clear();
  mySubmissionsCache.clear();
  mySubmissionsInflight.clear();
  rejectionCache.clear();
  rejectionInflight.clear();
  adminStatsCache = null;
  adminStatsInflight = null;
}

export async function loadPaperMeta(force = false): Promise<PaperLibraryMeta> {
  if (!force && metaCache) return metaCache;
  if (metaInflight) return metaInflight;

  metaInflight = (async () => {
    const { data, error } = await supabase.rpc("paper_library_meta");
    if (error) throw fail("Library load nahi hui", error);
    const raw = (data ?? {}) as Partial<PaperLibraryMeta>;
    const meta: PaperLibraryMeta = {
      // Never trust database/insert order: oldest-to-newest and 1st-to-last sem.
      courses: sortCourses(raw.courses ?? []),
      years: [...(raw.years ?? [])].sort((a, b) => a.year - b.year),
      semesters: [...(raw.semesters ?? [])].sort((a, b) => a.number - b.number),
      subjects: [...(raw.subjects ?? [])].sort((a, b) =>
        a.name.localeCompare(b.name)
      ),
      counts: {
        courses: raw.counts?.courses ?? [],
        years: raw.counts?.years ?? [],
        semesters: raw.counts?.semesters ?? [],
        subjects: raw.counts?.subjects ?? [],
      },
      stats: raw.stats ?? { papers: 0, syllabus: 0, notes: 0 },
    };
    metaCache = meta;
    return meta;
  })();

  try {
    return await metaInflight;
  } finally {
    metaInflight = null;
  }
}

type CountFilter = {
  kind: PaperKind;
  course?: string;
  year?: number;
  semester?: number;
  subject?: string;
};

/** Counts come from the one aggregate in paper_library_meta(). */
export function paperCount(meta: PaperLibraryMeta, filter: CountFilter): number {
  const course = filter.course?.toLowerCase();
  const subject = filter.subject?.trim().toLowerCase();
  const rows = subject
    ? meta.counts.subjects
    : filter.semester !== undefined
      ? meta.counts.semesters
      : filter.year !== undefined
        ? meta.counts.years
        : meta.counts.courses;

  return rows.reduce((total, row) => {
    if (row.kind !== filter.kind) return total;
    if (course && row.course.toLowerCase() !== course) return total;
    if (
      filter.year !== undefined &&
      "year" in row &&
      row.year !== filter.year
    ) {
      return total;
    }
    if (
      filter.semester !== undefined &&
      "semester" in row &&
      row.semester !== filter.semester
    ) {
      return total;
    }
    if (
      subject &&
      "subject" in row &&
      String(row.subject ?? "").trim().toLowerCase() !== subject
    ) {
      return total;
    }
    return total + row.count;
  }, 0);
}

export type PublicPaperFilter = {
  kind: PaperKind;
  course: string;
  year?: number;
  semester: number;
  subject: string;
};

export async function loadPublicPapers(
  filter: PublicPaperFilter,
  force = false
): Promise<PaperPage> {
  const key = JSON.stringify(filter);
  const cached = publicPageCache.get(key);
  if (!force && cached) return cached;
  const running = publicPageInflight.get(key);
  if (running) return running;

  const pending = (async () => {
    let query = supabase
      .from("papers")
      .select(PUBLIC_COLUMNS)
      .eq("status", "published")
      .eq("kind", filter.kind)
      .eq("course", filter.course)
      .eq("semester", filter.semester)
      .eq("subject", filter.subject);
    // PYQ and Notes are tied to an exam year; syllabus is not.
    if (filter.kind !== "syllabus" && filter.year !== undefined) {
      query = query.eq("year", filter.year);
    }

    const { data, error } = await query
      .order("created_at", { ascending: false })
      .range(0, PUBLIC_PAGE_SIZE - 1);
    if (error) throw fail("Papers load nahi hue", error);

    const page = {
      papers: (data ?? []) as PaperListItem[],
      total: data?.length ?? 0,
    };
    publicPageCache.set(key, page);
    return page;
  })();

  publicPageInflight.set(key, pending);
  try {
    return await pending;
  } finally {
    publicPageInflight.delete(key);
  }
}

/** Search only runs once per submitted term, never per keystroke. */
export async function searchPublicPapers(term: string): Promise<PaperListItem[]> {
  const clean = term
    .trim()
    .replace(/[%,()]/g, " ")
    .replace(/\s+/g, " ")
    .slice(0, 60);
  if (!clean) return [];
  const cached = searchCache.get(clean);
  if (cached) return cached;
  const running = searchInflight.get(clean);
  if (running) return running;

  const pending = (async () => {
    const { data, error } = await supabase
      .from("papers")
      .select(PUBLIC_COLUMNS)
      .eq("status", "published")
      .or(
        `title.ilike.%${clean}%,subject.ilike.%${clean}%,course.ilike.%${clean}%`
      )
      .order("title", { ascending: true })
      .limit(20);
    if (error) return [];
    const rows = (data ?? []) as PaperListItem[];
    searchCache.set(clean, rows);
    return rows;
  })();

  searchInflight.set(clean, pending);
  try {
    return await pending;
  } finally {
    searchInflight.delete(clean);
  }
}

export async function loadPaper(id: string): Promise<Paper | null> {
  const cached = paperCache.get(id);
  if (cached) return cached;
  const { data, error } = await supabase
    .from("papers")
    .select(ADMIN_COLUMNS)
    .eq("id", id)
    .maybeSingle();
  if (error) throw fail("Paper load nahi hua", error);
  const paper = (data as Paper | null) ?? null;
  if (paper) paperCache.set(id, paper);
  return paper;
}

export type AdminPaperFilters = {
  search?: string;
  course?: string;
  year?: number | null;
  semester?: number | null;
  kind?: PaperKind | "unsorted" | null;
  offset?: number;
};

/** Admin list: one filtered + paginated request, never the full table. */
export async function loadAdminPapersPage(
  filters: AdminPaperFilters = {},
  force = false
): Promise<AdminPaperPage> {
  const offset = filters.offset ?? 0;
  const key = JSON.stringify({ ...filters, offset });
  const cached = adminPageCache.get(key);
  if (!force && cached) return cached;
  const running = adminPageInflight.get(key);
  if (running) return running;

  const pending = (async () => {
    let query = supabase
      .from("papers")
      .select(ADMIN_COLUMNS, { count: "exact" });

    if (filters.course) query = query.eq("course", filters.course);
    if (filters.year !== null && filters.year !== undefined) {
      query = query.eq("year", filters.year);
    }
    if (filters.semester !== null && filters.semester !== undefined) {
      query = query.eq("semester", filters.semester);
    }
    if (filters.kind === "unsorted") query = query.is("kind", null);
    else if (filters.kind) query = query.eq("kind", filters.kind);

    const search = filters.search
      ?.trim()
      .replace(/[%,()]/g, " ")
      .replace(/\s+/g, " ");
    if (search) {
      query = query.or(`title.ilike.%${search}%,subject.ilike.%${search}%`);
    }

    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw fail("Papers load nahi hue", error);

    const page: AdminPaperPage = {
      papers: (data ?? []) as AdminPaperRow[],
      total: count ?? data?.length ?? 0,
    };
    adminPageCache.set(key, page);
    return page;
  })();

  adminPageInflight.set(key, pending);
  try {
    return await pending;
  } finally {
    adminPageInflight.delete(key);
  }
}

export async function loadAdminStats(force = false): Promise<{
  total: number;
  pending: number;
  published: number;
  pendingToday: number;
  pendingPyq: number;
  pendingSyllabus: number;
  pendingNotes: number;
  pendingUnsorted: number;
}> {
  if (!force && adminStatsCache) return adminStatsCache;
  if (adminStatsInflight) return adminStatsInflight;

  adminStatsInflight = (async () => {
    const { data, error } = await supabase.rpc("paper_admin_stats");
    if (error) throw fail("Admin stats load nahi hue", error);
    const raw = (data ?? {}) as Record<string, number>;
    const stats = {
      total: raw.total ?? 0,
      pending: raw.pending ?? 0,
      published: raw.published ?? 0,
      pendingToday: raw.pendingToday ?? 0,
      pendingPyq: raw.pendingPyq ?? 0,
      pendingSyllabus: raw.pendingSyllabus ?? 0,
      pendingNotes: raw.pendingNotes ?? 0,
      pendingUnsorted: raw.pendingUnsorted ?? 0,
    };
    adminStatsCache = stats;
    return stats;
  })();

  try {
    return await adminStatsInflight;
  } finally {
    adminStatsInflight = null;
  }
}

export async function loadPendingPapers(
  offset = 0,
  force = false,
  kind?: PaperKind | "unsorted",
  search?: string
): Promise<AdminPaperPage> {
  const clean = search?.trim().replace(/[%,()]/g, " ").replace(/\s+/g, " ");
  const cacheKey = `${kind ?? "all"}|${clean ?? ""}|${offset}`;
  const cached = pendingCache.get(cacheKey);
  if (!force && cached) return cached;
  const running = pendingInflight.get(cacheKey);
  if (running) return running;

  const pending = (async () => {
    let query = supabase
      .from("papers")
      .select(ADMIN_COLUMNS, { count: "exact" })
      .eq("status", "pending");
    if (kind === "unsorted") query = query.is("kind", null);
    else if (kind) query = query.eq("kind", kind);
    if (clean) {
      query = query.or(`title.ilike.%${clean}%,subject.ilike.%${clean}%`);
    }
    const { data, error, count } = await query
      .order("created_at", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) throw fail("Pending queue load nahi hui", error);

    const page: AdminPaperPage = {
      papers: (data ?? []) as AdminPaperRow[],
      total: count ?? data?.length ?? 0,
    };
    pendingCache.set(cacheKey, page);
    return page;
  })();

  pendingInflight.set(cacheKey, pending);
  try {
    return await pending;
  } finally {
    pendingInflight.delete(cacheKey);
  }
}

export async function loadMySubmissions(userId: string): Promise<Paper[]> {
  const cached = mySubmissionsCache.get(userId);
  if (cached) return cached;
  const running = mySubmissionsInflight.get(userId);
  if (running) return running;

  const pending = (async () => {
    const { data, error } = await supabase
      .from("papers")
      .select(ADMIN_COLUMNS)
      .eq("created_by", userId)
      .order("created_at", { ascending: false })
      .range(0, PUBLIC_PAGE_SIZE - 1);
    if (error) throw fail("Tumhare submitted papers load nahi hue", error);
    const rows = (data ?? []) as Paper[];
    mySubmissionsCache.set(userId, rows);
    return rows;
  })();

  mySubmissionsInflight.set(userId, pending);
  try {
    return await pending;
  } finally {
    mySubmissionsInflight.delete(userId);
  }
}

const SAVED_PAPER_COLUMNS =
  "id,course,year,semester,subject,title,kind,type,drive_url";

export async function loadSavedPapers(userId: string): Promise<SavedPaper[]> {
  const cached = savedPapersCache.get(userId);
  if (cached) return cached as unknown as SavedPaper[];
  const running = savedPapersInflight.get(userId);
  if (running) return running;

  const pending = (async () => {
    const { data, error } = await supabase
      .from("saved_papers")
      .select(
        `paper_id,created_at,paper:papers!saved_papers_paper_id_fkey(${SAVED_PAPER_COLUMNS})`
      )
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .range(0, PUBLIC_PAGE_SIZE - 1);
    if (error) throw fail("Saved papers load nahi hue", error);
    const rows = (data ?? []) as unknown as SavedPaper[];
    savedPapersCache.set(userId, rows as unknown as Paper[]);
    return rows;
  })();

  savedPapersInflight.set(userId, pending);
  try {
    return await pending;
  } finally {
    savedPapersInflight.delete(userId);
  }
}

export async function loadSavedIds(userId: string): Promise<Set<string>> {
  const cached = savedIdsCache.get(userId);
  if (cached) return cached;
  const running = savedIdsInflight.get(userId);
  if (running) return running;

  const pending = (async () => {
    const { data, error } = await supabase
      .from("saved_papers")
      .select("paper_id")
      .eq("user_id", userId);
    if (error) return new Set<string>();
    const ids = new Set((data ?? []).map((row) => row.paper_id as string));
    savedIdsCache.set(userId, ids);
    return ids;
  })();

  savedIdsInflight.set(userId, pending);
  try {
    return await pending;
  } finally {
    savedIdsInflight.delete(userId);
  }
}

export async function savePaper(userId: string, paperId: string): Promise<void> {
  const { error } = await supabase
    .from("saved_papers")
    .insert({ user_id: userId, paper_id: paperId });
  if (error) throw fail("Paper save nahi hua", error);
  savedIdsCache.get(userId)?.add(paperId);
  savedPapersCache.delete(userId);
}

export async function unsavePaper(userId: string, paperId: string): Promise<void> {
  const { error } = await supabase
    .from("saved_papers")
    .delete()
    .eq("user_id", userId)
    .eq("paper_id", paperId);
  if (error) throw fail("Paper unsave nahi hua", error);
  savedIdsCache.get(userId)?.delete(paperId);
  savedPapersCache.delete(userId);
}

export async function loadRejectionReasons(
  paperIds: string[]
): Promise<Record<string, string>> {
  if (paperIds.length === 0) return {};
  const key = [...paperIds].sort().join(",");
  const cached = rejectionCache.get(key);
  if (cached) return cached;
  const running = rejectionInflight.get(key);
  if (running) return running;

  const pending = (async () => {
    const { data, error } = await supabase
      .from("paper_rejections")
      .select("paper_id,reason,created_at")
      .in("paper_id", paperIds)
      .order("created_at", { ascending: false });
    if (error) return {};
    const reasons: Record<string, string> = {};
    for (const row of data ?? []) {
      if (!reasons[row.paper_id as string]) {
        reasons[row.paper_id as string] = row.reason as string;
      }
    }
    rejectionCache.set(key, reasons);
    return reasons;
  })();

  rejectionInflight.set(key, pending);
  try {
    return await pending;
  } finally {
    rejectionInflight.delete(key);
  }
}

// ------------------------------------------------------------
// writing
// ------------------------------------------------------------

export async function createPaper(draft: PaperDraft, userId: string): Promise<Paper> {
  const { data, error } = await supabase
    .from("papers")
    .insert({
      course: draft.course,
      year: draft.kind === "syllabus" ? null : draft.year,
      semester: draft.semester,
      subject: draft.subject,
      title: draft.title,
      kind: draft.kind,
      type: draft.type,
      storage_path: draft.type === "file" ? draft.storagePath : null,
      drive_url: draft.type === "drive" ? draft.driveUrl : null,
      status: draft.status,
      created_by: userId,
    })
    .select(ADMIN_COLUMNS)
    .single();
  if (error) throw fail("Paper save nahi hua", error);
  invalidatePaperCache();
  return data as Paper;
}

export async function updatePaper(
  id: string,
  draft: Omit<PaperDraft, "status"> & { status?: PaperStatus }
): Promise<Paper> {
  const payload: Record<string, unknown> = {
    course: draft.course,
    year: draft.kind === "syllabus" ? null : draft.year,
    semester: draft.semester,
    subject: draft.subject,
    title: draft.title,
    kind: draft.kind,
    type: draft.type,
    storage_path: draft.type === "file" ? draft.storagePath : null,
    drive_url: draft.type === "drive" ? draft.driveUrl : null,
  };
  if (draft.status) payload.status = draft.status;

  const { data, error } = await supabase
    .from("papers")
    .update(payload)
    .eq("id", id)
    .select(ADMIN_COLUMNS)
    .single();
  if (error) throw fail("Paper update nahi hua", error);
  invalidatePaperCache();
  return data as Paper;
}

export async function setPaperStatus(
  id: string,
  status: PaperStatus
): Promise<void> {
  const { error } = await supabase.from("papers").update({ status }).eq("id", id);
  if (error) throw fail("Status change nahi hua", error);
  invalidatePaperCache();
}

/** Moderator/admin inline metadata fix on a queue card (RLS-guarded). */
export async function patchPaperMeta(
  id: string,
  patch: {
    kind?: PaperKind;
    title?: string;
    course?: string;
    year?: number | null;
    semester?: number | null;
    subject?: string;
  }
): Promise<void> {
  const update: Record<string, unknown> = { ...patch };
  // A syllabus is not tied to an exam year — keep the DB constraint happy.
  if (patch.kind === "syllabus") update.year = null;
  const { error } = await supabase.from("papers").update(update).eq("id", id);
  if (error) throw fail("Paper update nahi hua", error);
  invalidatePaperCache();
}

/** Admin-only bulk approve: one UPDATE for all selected ids. */
export async function bulkApprovePapers(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const { error } = await supabase
    .from("papers")
    .update({ status: "published" })
    .in("id", ids);
  if (error) throw fail("Bulk approve nahi hua", error);
  invalidatePaperCache();
}

/** Moderator raises / clears the "needs admin review" flag on a published paper. */
export async function flagPaperForAdmin(id: string, flagged: boolean): Promise<void> {
  const { error } = await supabase
    .from("papers")
    .update({ needs_admin_review: flagged })
    .eq("id", id);
  if (error) throw fail("Flag update nahi hua", error);
  invalidatePaperCache();
}

export async function loadStaffPublishedPapers(
  search?: string,
  force = false
): Promise<AdminPaperRow[]> {
  const clean = search?.trim().replace(/[%,()]/g, " ").replace(/\s+/g, " ");
  const key = clean ?? "";
  const cached = staffPublishedCache.get(key);
  if (!force && cached) return cached;
  const running = staffPublishedInflight.get(key);
  if (running) return running;

  const pending = (async () => {
    let query = supabase
      .from("papers")
      .select(ADMIN_COLUMNS)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .range(0, PUBLIC_PAGE_SIZE - 1);
    if (clean) {
      query = query.or(`title.ilike.%${clean}%,subject.ilike.%${clean}%`);
    }
    let { data, error } = await query;
    if (error && /needs_admin_review|PGRST204/i.test(error.message)) {
      // Migration 0010 not applied yet — load without the flag column.
      const columns = ADMIN_COLUMNS.replace(",needs_admin_review", "");
      const retry = await supabase
        .from("papers")
        .select(columns)
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .range(0, PUBLIC_PAGE_SIZE - 1);
      data = retry.data as typeof data;
      error = retry.error;
    }
    if (error) throw fail("Published papers load nahi hue", error);
    const list = (data ?? []) as AdminPaperRow[];
    staffPublishedCache.set(key, list);
    return list;
  })();

  staffPublishedInflight.set(key, pending);
  try {
    return await pending;
  } finally {
    staffPublishedInflight.delete(key);
  }
}

export async function rejectPaper(
  paper: Pick<Paper, "id">,
  reason: string,
  actorId: string
): Promise<void> {
  const clean = reason.trim();
  if (clean.length < 3) throw new Error("Reason kam se kam 3 characters ka likho");
  const { error } = await supabase
    .from("papers")
    .update({ status: "rejected" })
    .eq("id", paper.id);
  if (error) throw fail("Paper reject nahi hua", error);

  const { error: reasonError } = await supabase
    .from("paper_rejections")
    .insert({ paper_id: paper.id, reason: clean, created_by: actorId });
  if (reasonError) throw fail("Reject reason save nahi hua", reasonError);

  await supabase.from("mod_log").insert({
    actor_id: actorId,
    action: "paper_rejected",
    target_type: "paper",
    target_id: paper.id,
    detail: clean,
  });
  invalidatePaperCache();
}

export async function deletePaperCompletely(
  paper: Pick<Paper, "id" | "storage_path"> & { storage_provider?: "supabase" | "r2" }
): Promise<void> {
  // Anonymous submissions live in R2; the API owns that bucket, so let it
  // remove the object and the row in one go (and log the deletion).
  if (paper.storage_provider === "r2") {
    const { data } = await supabase.auth.getSession();
    const response = await fetch("/api/staff/moderate", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(data.session?.access_token
          ? { authorization: `Bearer ${data.session.access_token}` }
          : {}),
      },
      body: JSON.stringify({ paperId: paper.id, action: "delete" }),
    });
    if (!response.ok) throw fail("Paper delete nahi hua");
    invalidatePaperCache();
    return;
  }
  if (paper.storage_path) {
    const { error: storageError } = await supabase.storage
      .from("pyq-files")
      .remove([paper.storage_path]);
    if (storageError) console.warn("PDF cleanup failed", storageError.message);
    forgetSignedPaperUrl(paper.storage_path);
  }
  const { error } = await supabase.from("papers").delete().eq("id", paper.id);
  if (error) throw fail("Paper delete nahi hua", error);
  invalidatePaperCache();
}

// ------------------------------------------------------------
// storage
// ------------------------------------------------------------

const signedUrlCache = new Map<string, { url: string; expiresAt: number }>();

function forgetSignedPaperUrl(path: string): void {
  for (const key of signedUrlCache.keys()) {
    if (key.startsWith(`${path}|`)) signedUrlCache.delete(key);
  }
}

export async function uploadPaperFile(
  file: File,
  input: { course: string; year: number | null; semester: number; subject: string; kind: PaperKind }
): Promise<string> {
  if (!isPdfFile(file)) throw new Error("Sirf PDF file chuno");
  if (file.size > 26_214_400) throw new Error("PDF 25 MB se chhota hona chahiye");

  const folder = [
    slugPart(input.course) || "course",
    input.kind === "syllabus"
      ? "syllabus"
      : input.year
        ? String(input.year)
        : "no-year",
    `sem-${input.semester}`,
    slugPart(input.subject) || "subject",
  ].join("/");
  const path = `${folder}/${Date.now()}-${crypto.randomUUID().slice(0, 8)}.pdf`;

  const { error } = await supabase.storage.from("pyq-files").upload(path, file, {
    contentType: "application/pdf",
    upsert: false,
  });
  if (error) throw fail("PDF upload nahi hui", error);
  return path;
}

export async function removeStoredFile(path: string | null): Promise<void> {
  if (!path) return;
  const { error } = await supabase.storage.from("pyq-files").remove([path]);
  if (error) console.warn("Purani PDF cleanup failed", error.message);
  forgetSignedPaperUrl(path);
}

export async function signedPaperUrl(
  path: string,
  download?: string
): Promise<string> {
  const key = `${path}|${download ?? ""}`;
  const cached = signedUrlCache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.url;

  const { data, error } = await supabase.storage
    .from("pyq-files")
    .createSignedUrl(path, 60 * 60, download ? { download } : undefined);
  if (error || !data?.signedUrl) {
    throw fail("PDF link nahi bana", error);
  }
  // Refresh a little before the actual one-hour expiry.
  signedUrlCache.set(key, {
    url: data.signedUrl,
    expiresAt: Date.now() + 55 * 60 * 1000,
  });
  return data.signedUrl;
}

/**
 * Where a paper's bytes actually live. R2 papers (anonymous uploads) are served
 * through /api/files/:id, which redirects to a short-lived signed URL; older
 * papers still come from the Supabase bucket.
 */
export async function paperFileUrl(
  paper: Pick<Paper, "id" | "type" | "storage_path" | "storage_provider"> & { drive_url?: string | null },
  download?: string
): Promise<string> {
  if (paper.type === "drive") return paper.drive_url ?? "";
  if (paper.storage_provider === "r2") return `/api/files/${paper.id}`;
  if (!paper.storage_path) throw fail("PDF path nahi mila");
  return signedPaperUrl(paper.storage_path, download);
}

// ------------------------------------------------------------
// members (admin only in the UI; RLS + profiles_guard enforce it)
// ------------------------------------------------------------

export type MemberRow = {
  id: string;
  email: string;
  display_name: string;
  avatar_url: string | null;
  role: "user" | "moderator" | "admin";
  banned: boolean;
  created_at: string;
};

export async function loadMembers(): Promise<MemberRow[]> {
  const { data, error } = await supabase.rpc("list_members");
  if (error) throw fail("Members load nahi hue", error);
  return (data ?? []) as MemberRow[];
}

export async function setMemberRole(
  id: string,
  role: "user" | "moderator" | "admin"
): Promise<void> {
  const { error } = await supabase.from("profiles").update({ role }).eq("id", id);
  if (error) throw fail("Role change nahi hua", error);
}

// ------------------------------------------------------------
// taxonomy (admin)
// ------------------------------------------------------------

export async function addPaperCourse(code: string): Promise<void> {
  const value = code.trim().toUpperCase().slice(0, 20);
  if (value.length < 1) throw new Error("Course ka naam likho");
  const { error } = await supabase
    .from("paper_courses")
    .insert({ code: value, name: value });
  if (error?.code === "23505") throw new Error("Yeh course pehle se hai");
  if (error) throw fail("Course add nahi hua", error);
  invalidatePaperCache();
}

export async function addPaperYear(year: number): Promise<void> {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new Error("Sahi year daalo, jaise 2027");
  }
  const { error } = await supabase.from("paper_years").insert({ year });
  if (error?.code === "23505") throw new Error("Yeh year pehle se hai");
  if (error) throw fail("Year add nahi hua", error);
  invalidatePaperCache();
}

export async function addPaperSemester(number: number): Promise<void> {
  if (!Number.isInteger(number) || number < 1 || number > 8) {
    throw new Error("Semester 1 se 8 ke beech chuno");
  }
  const { error } = await supabase
    .from("paper_semesters")
    .insert({ number });
  if (error?.code === "23505") throw new Error("Yeh semester pehle se hai");
  if (error) throw fail("Semester add nahi hua", error);
  invalidatePaperCache();
}

export async function addPaperSubject(
  course: string,
  semester: number,
  name: string
): Promise<void> {
  const value = name.trim().slice(0, 80);
  if (value.length < 2) throw new Error("Subject ka naam likho");
  const { error } = await supabase.from("paper_subjects").insert({
    course,
    semester,
    name: value,
  });
  if (error?.code === "23505") throw new Error("Yeh subject pehle se hai");
  if (error) throw fail("Subject add nahi hua", error);
  invalidatePaperCache();
}
