const HOME_TITLE = "PYQwala — PYQ aur Syllabus, seedha kholo";

const STATIC_TITLES: Record<string, string> = {
  "/search": "Search - PYQwala",
  "/guidelines": "Guidelines - PYQwala",
  "/leaderboard": "Leaderboard - PYQwala",
  "/staff": "Community team - PYQwala",
  "/new": "Discussion shuru karo - PYQwala",
  "/privacy": "Privacy - PYQwala",
  "/contact": "Contact - PYQwala",
  "/login": "Login - PYQwala",
  "/register": "Join karo - PYQwala",
  "/admin": "Admin - PYQwala",
  "/admin/papers": "Admin - Papers - PYQwala",
  "/admin/new": "Admin - Naya paper - PYQwala",
  "/admin/users": "Admin - Users - PYQwala",
  "/admin/options": "Admin - Course aur subject - PYQwala",
  "/moderator": "Moderation queue - PYQwala",
  "/panel": "Tumhari space - PYQwala",
  "/panel/submit": "Naya paper submit - PYQwala",
};

const COURSE_NAMES: Record<string, string> = {
  ba: "BA",
  bsc: "BSc",
  bcom: "BCom",
};

function pretty(value: string): string {
  let decoded = value;
  try {
    decoded = decodeURIComponent(value);
  } catch {
    /* keep the raw segment if it is malformed */
  }
  return decoded
    .replace(/[-_]+/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function semester(value: string | undefined): string | null {
  const match = value?.match(/^sem-(\d+)$/);
  if (!match) return null;
  const number = Number(match[1]);
  return `${number}${number === 1 ? "st" : number === 2 ? "nd" : number === 3 ? "rd" : "th"} Sem`;
}

function libraryTitle(
  pathname: string,
  root: "PYQs" | "Syllabus" | "Notes"
): string {
  const parts = pathname.split("/").filter(Boolean);
  const course = parts[1] ? COURSE_NAMES[parts[1].toLowerCase()] ?? pretty(parts[1]) : null;
  const tail: string[] = [root];
  if (course) tail.push(course);

  if (root !== "Syllabus") {
    if (parts[2]) tail.push(parts[2]);
    const sem = semester(parts[3]);
    if (sem) tail.push(sem);
    if (parts[4]) tail.push(pretty(parts[4]));
  } else {
    const sem = semester(parts[2]);
    if (sem) tail.push(sem);
    if (parts[3]) tail.push(pretty(parts[3]));
  }
  return `${tail.join(" - ")} - PYQwala`;
}

/** One predictable document title for every route. PaperView refines it with the paper name. */
export function pageTitleFor(pathname: string, search = ""): string {
  if (pathname === "/") return HOME_TITLE;
  if (pathname.startsWith("/pyqs")) return libraryTitle(pathname, "PYQs");
  if (pathname.startsWith("/syllabus")) return libraryTitle(pathname, "Syllabus");
  if (pathname.startsWith("/notes")) return libraryTitle(pathname, "Notes");
  if (pathname.startsWith("/paper/")) return "Paper - PYQwala";
  if (pathname.startsWith("/admin/") && pathname.endsWith("/edit")) {
    return "Admin - Paper edit - PYQwala";
  }
  if (pathname.startsWith("/moderator/") && pathname.endsWith("/edit")) {
    return "Moderation - Paper edit - PYQwala";
  }

  const exact = STATIC_TITLES[pathname];
  if (exact) {
    if (pathname === "/search") {
      const query = new URLSearchParams(search).get("q")?.trim();
      if (query) return `Search: ${query} - PYQwala`;
    }
    return exact;
  }

  if (pathname.startsWith("/category/")) {
    return `${pretty(pathname.slice("/category/".length))} - Forum - PYQwala`;
  }
  if (pathname.startsWith("/forum/")) {
    return `${pretty(pathname.slice("/forum/".length))} - Forum - PYQwala`;
  }
  if (pathname.startsWith("/topic/")) return "Topic - PYQwala";
  return "Page nahi mila - PYQwala";
}
