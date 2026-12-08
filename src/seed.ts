// ============================================================
// PYQwala static chrome data — the team list and footer links.
// (The old forum content bundle was removed when the forum went.)
// ============================================================

export type Member = {
  name: string;
  color: string;
  role?: "admin" | "mod";
  since: string;
  posts: number;
};

export const members: Record<string, Member> = {
  admin: { name: "Campus Admin", color: "#6a329f", role: "admin", since: "March 2024", posts: 412 },
  riya: { name: "Riya Sharma", color: "#5b9bd5", since: "May 2024", posts: 158 },
  dev: { name: "Dev Patel", color: "#e06c75", since: "July 2024", posts: 203 },
  priya: { name: "Priya Nair", color: "#62c46d", since: "April 2024", posts: 241 },
  rahul: { name: "Rahul Menon", color: "#c678dd", since: "October 2024", posts: 119 },
};

export const staff: { member: Member; position: string; scope: string }[] = [
  { member: members.admin, position: "Administrator", scope: "Site, uploads, circulars" },
  { member: members.riya, position: "Moderator", scope: "Notes library aur moderation" },
  { member: members.dev, position: "Moderator", scope: "Syllabus library aur moderation" },
  { member: members.priya, position: "Moderator", scope: "Paper library" },
  { member: members.rahul, position: "Curator", scope: "Paper library" },
];

export const footerLinks = [
  { label: "Privacy Policy", to: "/privacy" },
  { label: "Contact Us", to: "/contact" },
  { label: "Copyright / DMCA", to: "/contact" },
  { label: "Community Guidelines", to: "/guidelines" },
];
