import { createClient } from "@supabase/supabase-js";

// Vite exposes NEXT_PUBLIC_* through the envPrefix set in vite.config.ts.
// The service role key deliberately has no public prefix and never lands here.
const url = import.meta.env.NEXT_PUBLIC_SUPABASE_URL as string | undefined;
const key = (import.meta.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) as string | undefined;

if (!url || !key) {
  throw new Error(
    "Supabase env missing — set NEXT_PUBLIC_SUPABASE_URL and " +
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY in .env.local"
  );
}

export const supabase = createClient(url, key);

// ------------------------------------------------------------
// row shapes
// ------------------------------------------------------------

export type Role = "user" | "moderator" | "admin";

export type Profile = {
  id: string;
  display_name: string;
  avatar_url: string | null;
  role: Role;
  banned: boolean;
  bio: string;
  created_at: string;
};

/** Staff-only directory row (public.profiles + auth.users.email via RPC). */
export type MemberRow = Profile & { email: string | null };

export type ModLogEntry = {
  id: string;
  actor_id: string;
  action: string;
  target_type: string;
  target_id: string;
  detail: string | null;
  created_at: string;
  actor?: Pick<Profile, "id" | "display_name" | "avatar_url">;
};

export type SiteSetting = {
  key: string;
  value: string;
  updated_at: string;
};

export const ROLE_RANK: Record<Role, number> = {
  user: 0,
  moderator: 1,
  admin: 2,
};
