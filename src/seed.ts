// ============================================================
// PYQwala seed data — student note-sharing community
// Shape mirrors the captured forum index: 4 category blocks,
// 17 forums, topic rows with starter / replies / last poster.
// ============================================================

export type Member = {
  name: string;
  color: string;
  role?: "admin" | "mod";
  since: string;
  posts: number;
};

export type Post = {
  author: Member;
  time: string;
  body: string[];
  likes: number;
};

export type Cover = {
  from: string;
  to: string;
  glyph: string;
  course: string;
  pages: string;
};

export type Topic = {
  id: string;
  title: string;
  prefix?: string;
  tag?: string;
  cover: Cover;
  starter: Member;
  started: string;
  views: number;
  lastTime: string;
  lastShort: string;
  posts: Post[];
};

export type Forum = {
  slug: string;
  name: string;
  description: string;
  postCount?: string;
  visits?: string;
  glyph: string;
  color: string;
  topics: Topic[];
};

export type Category = {
  slug: string;
  name: string;
  forums: Forum[];
};

// ------------------------------------------------------------
// members
// ------------------------------------------------------------

export const members: Record<string, Member> = {
  admin: { name: "Campus Admin", color: "#6a329f", role: "admin", since: "March 2024", posts: 412 },
  arjun: { name: "Arjun Mehta", color: "#62c4aa", since: "April 2024", posts: 186 },
  priya: { name: "Priya Nair", color: "#62c46d", since: "April 2024", posts: 241 },
  riya: { name: "Riya Sharma", color: "#5b9bd5", since: "May 2024", posts: 158 },
  kunal: { name: "Kunal Verma", color: "#e6a23c", since: "June 2024", posts: 97 },
  meera: { name: "Meera Iyer", color: "#b07cc6", since: "June 2024", posts: 134 },
  dev: { name: "Dev Patel", color: "#e06c75", since: "July 2024", posts: 203 },
  sana: { name: "Sana Khan", color: "#56b6c2", since: "August 2024", posts: 76 },
  nina: { name: "Nina Roy", color: "#98c379", since: "September 2024", posts: 64 },
  rahul: { name: "Rahul Menon", color: "#c678dd", since: "October 2024", posts: 119 },
  aisha: { name: "Aisha Fernandes", color: "#61afef", since: "November 2024", posts: 88 },
  tanvi: { name: "Tanvi Gupta", color: "#e5c07b", since: "January 2025", posts: 52 },
};

const P = (author: Member, time: string, body: string | string[], likes = 0): Post => ({
  author,
  time,
  body: typeof body === "string" ? [body] : body,
  likes,
});

// ------------------------------------------------------------
// covers — the gallery card art on the forum view
// ------------------------------------------------------------

const cover = (
  from: string,
  to: string,
  glyph: string,
  course: string,
  pages: string
): Cover => ({ from, to, glyph, course, pages });

// ------------------------------------------------------------
// forum index statistics
// ------------------------------------------------------------

export const siteStats = {
  topics: "9.7k",
  posts: "71.4k",
};

// ------------------------------------------------------------
// categories
// ------------------------------------------------------------

export const categories: Category[] = [
  {
    slug: "support",
    name: "PYQwala support",
    forums: [
      {
        slug: "posting-tutorial",
        name: "Posting tutorial / doubts kaise puchho",
        description: "Pehli baar post kar rahe ho? Yeh pehle padho.",
        postCount: "4 posts",
        glyph: "?",
        color: "#6a329f",
        topics: [
          {
            id: "t-1501",
            title: "How to share notes — format and naming",
            prefix: "tutorial",
            cover: cover("#6a329f", "#a855f7", "?", "TUTORIAL", "3 pages"),
            starter: members.admin,
            started: "2 mahine pehle",
            views: 9820,
            lastTime: "1 hafte pehle",
            lastShort: "1 wk",
            posts: [
              P(
                members.admin,
                "2 mahine pehle",
                [
                  "Name the file with the course code, unit, and topic: CS204_unit2_normalisation.pdf. Posts with untitled attachments get moved to a temp folder.",
                  "Write one line about what the note covers and one line about what it does not. That is the whole format.",
                ],
                74
              ),
              P(members.riya, "6 hafte pehle", "The naming rule is why search works here at all. Worth following strictly.", 29),
              P(members.admin, "1 hafte pehle", "Added the cover image rule: first page crop, not a random screenshot.", 21),
            ],
          },
          {
            id: "t-1502",
            title: "How to attach a PDF and set a cover",
            prefix: "tutorial",
            cover: cover("#7c3aed", "#c4b5fd", "?", "TUTORIAL", "2 pages"),
            starter: members.admin,
            started: "10 hafte pehle",
            views: 6140,
            lastTime: "3 hafte pehle",
            lastShort: "3 wk",
            posts: [
              P(members.admin, "10 hafte pehle", "Attach from the paperclip icon, then pick the cover in the gallery settings. Covers are cropped to three by four, so upload accordingly.", 52),
              P(members.dev, "9 hafte pehle", "PDFs over twenty megabytes get split automatically. Keep each file under that to avoid the split.", 23),
              P(members.meera, "3 hafte pehle", "Cover rule explained clearly. Half the gallery used to be phone screenshots.", 14),
            ],
          },
        ],
      },
      {
        slug: "report",
        name: "Report / Copyright / Takedown",
        description: "Galat note, copyright claim ya kharab link report karo.",
        visits: "21,819",
        glyph: "!",
        color: "#c53030",
        topics: [
          {
            id: "t-1601",
            title: "Report a wrong or missing note",
            prefix: "report",
            cover: cover("#c53030", "#f87171", "!", "REPORT", "open"),
            starter: members.admin,
            started: "2 mahine pehle",
            views: 7211,
            lastTime: "2 hafte pehle",
            lastShort: "2 wk",
            posts: [
              P(members.admin, "2 mahine pehle", "Post the topic link, what is wrong, and the correct version if you have it. Reports with a link are handled within a day.", 58),
              P(members.kunal, "6 hafte pehle", "Reported a wrong answer key on a maths paper. Fixed the same evening.", 24),
              P(members.riya, "2 hafte pehle", "Missing units get flagged the same way. Do not double post, it slows the queue.", 16),
            ],
          },
          {
            id: "t-1602",
            title: "Copyright and takedown requests",
            prefix: "report",
            cover: cover("#9f1239", "#fda4af", "!", "REPORT", "open"),
            starter: members.admin,
            started: "2 mahine pehle",
            views: 5402,
            lastTime: "1 mahine pehle",
            lastShort: "1 mo",
            posts: [
              P(members.admin, "2 mahine pehle", "Rights holders: send the work, the link, and a contact address. Content comes down while the claim is checked, not after.", 47),
              P(members.admin, "5 hafte pehle", "Textbook chapter extracts stay within fair-use reference limits. Full book uploads are removed on sight.", 31),
              P(members.admin, "1 mahine pehle", "Two claims processed this month, both with the material removed inside twenty-four hours.", 19),
            ],
          },
        ],
      },
      {
        slug: "campus-app",
        name: "PYQwala app",
        description: "PYQwala app ka official link. Sab trending ek jagah.",
        visits: "258,127",
        glyph: "A",
        color: "#28a745",
        topics: [
          {
            id: "t-1701",
            title: "PYQwala App — download and features",
            prefix: "app",
            cover: cover("#28a745", "#86efac", "A", "APP", "android"),
            starter: members.admin,
            started: "3 mahine pehle",
            views: 18940,
            lastTime: "4 din pehle",
            lastShort: "4 dy",
            posts: [
              P(
                members.admin,
                "3 mahine pehle",
                [
                  "Android build with offline notes, download queue, and push alerts when a course you follow gets a new upload.",
                  "Same account as the site — no separate registration.",
                ],
                126
              ),
              P(members.tanvi, "2 mahine pehle", "Offline folder works on the bus. That is the whole reason it stays installed.", 44),
              P(members.meera, "4 din pehle", "Push alerts for followed course codes landed in the last update.", 28),
            ],
          },
          {
            id: "t-1702",
            title: "App-only extras: offline notes",
            prefix: "app",
            cover: cover("#16a34a", "#bbf7d0", "A", "APP", "android"),
            starter: members.admin,
            started: "2 mahine pehle",
            views: 8402,
            lastTime: "3 hafte pehle",
            lastShort: "3 wk",
            posts: [
              P(members.admin, "2 mahine pehle", "Downloads keep the original PDF plus a text index, so search works without a connection. Storage use is about four megabytes per hundred pages.", 63),
              P(members.dev, "6 hafte pehle", "The text index is the difference — it finds phrases inside scans that a plain file search cannot.", 27),
              P(members.aisha, "3 hafte pehle", "Clearing the cache does not remove downloaded notes. Tested.", 15),
            ],
          },
        ],
      },
    ],
  },
];

// ------------------------------------------------------------
// derived helpers
// ------------------------------------------------------------

export const forums: Forum[] = categories.flatMap((c) => c.forums);

export function findCategory(slug: string): Category | undefined {
  return categories.find((category) => category.slug === slug);
}

export function findForum(slug: string): { category: Category; forum: Forum } | undefined {
  for (const category of categories) {
    const forum = category.forums.find((f) => f.slug === slug);
    if (forum) return { category, forum };
  }
  return undefined;
}

export function findTopic(id: string): { category: Category; forum: Forum; topic: Topic } | undefined {
  for (const category of categories) {
    for (const forum of category.forums) {
      const topic = forum.topics.find((t) => t.id === id);
      if (topic) return { category, forum, topic };
    }
  }
  return undefined;
}

export function fmtCount(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return String(n);
}

// ------------------------------------------------------------
// chrome content — nav, static pages
// ------------------------------------------------------------

export const browseNav = [
  { label: "Forums", to: "/" },
  { label: "Guidelines", to: "/guidelines" },
  { label: "Staff", to: "/staff" },
  { label: "Leaderboard", to: "/leaderboard" },
];

export const primaryNav = [
  { label: "Browse", to: "/", children: browseNav },
  { label: "Notes library", to: "/notes" },
  {
    label: "Activity",
    to: "/discover",
    children: [
      { label: "All Activity", to: "/discover" },
      { label: "Search", to: "/search" },
    ],
  },
];

export const searchFilters = [
  "Everywhere",
  "Notes",
  "Topics",
  "Pages",
  "Courses",
  "Members",
];

export const guidelines = [
  "Notes library mein hi notes hain — forum pe notes, papers ya syllabus share ya maango mat.",
  "Attachment ka naam course_code_unit_topic.pdf rakho. Bina naam ki file temp folder mein ek hafta padi rehti hai.",
  "Ek line likho note kis cheez ka hai, ek line likho kya missing hai.",
  "Reading lists aur summaries apni likho. Chapter extracts reference limit ke andar rakho.",
  "Requests request forum mein daalo. Kisi aur ke topic ke andar mat maango.",
  "Galat answer key ko link ke saath report karo. Link wali report ek din mein handle hoti hai.",
  "Upload mein personal details nahi — roll number, phone number, address hata diye jaate hain.",
];

export const staff: { member: Member; position: string; scope: string }[] = [
  { member: members.admin, position: "Administrator", scope: "Site, uploads, circulars" },
  { member: members.riya, position: "Moderator", scope: "Notes library aur moderation" },
  { member: members.dev, position: "Moderator", scope: "Lab manual, repositories" },
  { member: members.priya, position: "Moderator", scope: "Paper library" },
  { member: members.rahul, position: "Curator", scope: "Paper library" },
];

export const leaderboard: { member: Member; notes: number; helpful: number; streak: string }[] = [
  { member: members.admin, notes: 148, helpful: 1204, streak: "41 hafte" },
  { member: members.riya, notes: 96, helpful: 878, streak: "28 hafte" },
  { member: members.dev, notes: 84, helpful: 742, streak: "22 hafte" },
  { member: members.priya, notes: 79, helpful: 690, streak: "19 hafte" },
  { member: members.kunal, notes: 61, helpful: 511, streak: "14 hafte" },
  { member: members.meera, notes: 58, helpful: 474, streak: "12 hafte" },
  { member: members.rahul, notes: 52, helpful: 436, streak: "11 hafte" },
  { member: members.sana, notes: 44, helpful: 352, streak: "9 hafte" },
];

export const activity: { member: Member; verb: string; target: string; targetId: string; time: string }[] = [
  { member: members.priya, verb: "ne reply diya —", target: "Exam timetable — spring 2027", targetId: "t-1001", time: "6 ghante pehle" },
  { member: members.meera, verb: "ne reply diya —", target: "Intro to Data Structures — week 1 summary", targetId: "t-101", time: "3 min pehle" },
  { member: members.tanvi, verb: "ne reply diya —", target: "Exam timetable — spring 2027", targetId: "t-1001", time: "6 ghante pehle" },
  { member: members.kunal, verb: "ne reply diya —", target: "DBMS normalisation — 1NF to BCNF with examples", targetId: "t-106", time: "8 ghante pehle" },
  { member: members.rahul, verb: "ne reply diya —", target: "CS101 — solved paper, last autumn", targetId: "t-201", time: "10 ghante pehle" },
  { member: members.riya, verb: "ne reply diya —", target: "DBMS normalisation — 1NF to BCNF with examples", targetId: "t-106", time: "5 din pehle" },
  { member: members.admin, verb: "ne update kiya —", target: "Semester 4 course outline — B.Sc CS", targetId: "t-901", time: "21 ghante pehle" },
];

export const footerLinks = [
  { label: "Privacy Policy", to: "/privacy" },
  { label: "Contact Us", to: "/contact" },
  { label: "Copyright / DMCA", to: "/forum/report" },
  { label: "Community Guidelines", to: "/guidelines" },
];
