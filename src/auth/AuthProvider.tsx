import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { supabase, type Profile } from "../lib/supabase";
import { clearPrivateDataCache } from "../lib/papers";

const PROFILE_COLUMNS = "id, display_name, avatar_url, role, banned, created_at";

// Profile rows are stable for a session. Caching them here means the router,
// token refresh, and StrictMode remounts cannot trigger another query.
const profileCache = new Map<string, Profile>();
const profileInflight = new Map<string, Promise<{ profile: Profile | null; error: string | null }>>();

type AuthValue = {
  session: Session | null;
  profile: Profile | null;
  loading: boolean;
  profileError: string | null;
  signInWithGoogle: () => Promise<string | null>;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  updateProfile: (patch: { display_name?: string; bio?: string }) => Promise<string | null>;
};

const AuthContext = createContext<AuthValue | null>(null);

function nameFromUser(user: User): string {
  const meta = user.user_metadata ?? {};
  const raw =
    (meta.full_name as string | undefined) ??
    (meta.name as string | undefined) ??
    user.email?.split("@")[0] ??
    "Member";
  return raw.trim().slice(0, 40) || "Member";
}

function avatarFromUser(user: User): string | null {
  const meta = user.user_metadata ?? {};
  return (
    ((meta.avatar_url as string | undefined) ??
      (meta.picture as string | undefined)) ||
    null
  );
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [profileError, setProfileError] = useState<string | null>(null);

  const fetchProfile = useCallback(async (userId: string) => {
    const cached = profileCache.get(userId);
    if (cached) return { profile: cached, error: null };
    const running = profileInflight.get(userId);
    if (running) return running;

    const pending = (async () => {
      const { data, error } = await supabase
        .from("profiles")
        .select(PROFILE_COLUMNS)
        .eq("id", userId)
        .maybeSingle();
      if (error) return { profile: null, error: error.message };
      const profile = (data as Profile | null) ?? null;
      if (profile) profileCache.set(userId, profile);
      return { profile, error: null };
    })();

    profileInflight.set(userId, pending);
    try {
      return await pending;
    } finally {
      profileInflight.delete(userId);
    }
  }, []);

  /**
   * Loads the profile row. If the signup trigger has not created one yet
   * (first Google login racing the trigger, or a user imported before the
   * schema landed), the member creates their own row — RLS allows exactly
   * that one insert.
   */
  const loadProfile = useCallback(
    async (user: User) => {
      let first = await fetchProfile(user.id);
      // A brand new tab can ask before the auth token has reached the client.
      // A short retry beats showing "profile load nahi hui" for a row that is
      // already there.
      for (let attempt = 0; attempt < 3 && !first.profile && !first.error; attempt++) {
        await new Promise((resolve) => window.setTimeout(resolve, 250));
        first = await fetchProfile(user.id);
      }
      if (first.profile) {
        profileCache.set(user.id, first.profile);
        setProfile(first.profile);
        setProfileError(null);
        return;
      }
      if (first.error) {
        setProfileError(first.error);
        return;
      }

      const { data: created, error: insertError } = await supabase
        .from("profiles")
        .insert({
          id: user.id,
          display_name: nameFromUser(user),
          avatar_url: avatarFromUser(user),
        })
        .select(PROFILE_COLUMNS)
        .single();

      if (created) {
        profileCache.set(user.id, created as Profile);
        setProfile(created as Profile);
        setProfileError(null);
        return;
      }

      // A concurrent insert may have won, or the auth token may have landed
      // while we were writing. Re-read before surfacing an error.
      let retry = await fetchProfile(user.id);
      for (let attempt = 0; attempt < 3 && !retry.profile && !retry.error; attempt++) {
        await new Promise((resolve) => window.setTimeout(resolve, 300));
        retry = await fetchProfile(user.id);
      }
      if (retry.profile) {
        profileCache.set(user.id, retry.profile);
        setProfile(retry.profile);
        setProfileError(null);
        return;
      }
      setProfile(null);
      setProfileError(insertError?.message ?? retry.error ?? "Profile load nahi hui");
    },
    [fetchProfile]
  );

  useEffect(() => {
    let alive = true;

    const apply = async (next: Session | null) => {
      if (!alive) return;
      setSession(next);
      try {
        if (next) {
          await loadProfile(next.user);
        } else {
          profileCache.clear();
          profileInflight.clear();
          clearPrivateDataCache();
          setProfile(null);
          setProfileError(null);
        }
      } catch (error) {
        setProfile(null);
        setProfileError(
          error instanceof Error ? error.message : "Profile load nahi hui"
        );
      } finally {
        if (alive) setLoading(false);
      }
    };

    const failSafe = window.setTimeout(() => {
      // A paused tab, sleeping connection, or a contended auth lock must never
      // leave the panel on an endless spinner.
      if (alive) setLoading(false);
    }, 8000);

    void supabase.auth
      .getSession()
      .then(({ data }) => apply(data.session))
      .catch((error) => {
        if (!alive) return;
        setProfileError(
          error instanceof Error ? error.message : "Session tak nahi pahunch paye"
        );
        setLoading(false);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((_event, next) => {
      // Never await Supabase calls inside this callback: the client holds its
      // auth lock while notifying subscribers, and a query here can deadlock
      // the session bootstrap. Defer to the next tick instead.
      window.setTimeout(() => {
        void apply(next);
      }, 0);
    });

    return () => {
      alive = false;
      window.clearTimeout(failSafe);
      sub.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signInWithGoogle = useCallback(async () => {
    // Back to the panel after the provider round trip. Add this exact URL to
    // Supabase → Authentication → URL Configuration → Redirect URLs.
    const redirectTo = `${window.location.origin}/panel`;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    return error ? error.message : null;
  }, []);

  const signOut = useCallback(async () => {
    await supabase.auth.signOut();
    profileCache.clear();
    profileInflight.clear();
    clearPrivateDataCache();
    setSession(null);
    setProfile(null);
    setProfileError(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const { data } = await supabase.auth.getSession();
    if (data.session) await loadProfile(data.session.user);
  }, [loadProfile]);

  const updateProfile = useCallback(
    async (patch: { display_name?: string; bio?: string }) => {
      const { data } = await supabase.auth.getSession();
      const user = data.session?.user;
      if (!user) return "Login nahi ho";
      const update: { display_name?: string; bio?: string } = {};
      if (patch.display_name !== undefined) {
        const name = patch.display_name.trim();
        if (name.length < 2) return "Naam kam se kam 2 characters ka rakho";
        if (name.length > 40) return "Naam 40 characters se zyada nahi ho sakta";
        update.display_name = name;
      }
      if (patch.bio !== undefined) {
        const bio = patch.bio.trim();
        if (bio.length > 240) return "Bio 240 characters se zyada nahi ho sakti";
        update.bio = bio;
      }
      if (Object.keys(update).length === 0) return null;
      const { error } = await supabase
        .from("profiles")
        .update(update)
        .eq("id", user.id);
      if (error) return error.message;
      profileCache.delete(user.id);
      await loadProfile(user);
      return null;
    },
    [loadProfile]
  );

  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        loading,
        profileError,
        signInWithGoogle,
        signOut,
        refreshProfile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}
