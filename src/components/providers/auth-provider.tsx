"use client";

import * as React from "react";
import { getSupabaseBrowser, isSupabaseConfigured } from "@/lib/supabase/client";
import { mapSupabaseUser, type AuthUser } from "@/lib/supabase/auth";
import { ensureUserWorkspace } from "@/lib/services/settings.service";
import type { UserProfile, UserSettings } from "@/lib/types";
import { toast } from "sonner";

interface AuthContextValue {
  user: AuthUser | null;
  profile: UserProfile | null;
  initialSettings: UserSettings | null;
  loading: boolean;
  configured: boolean;
  setProfileLocal: (profile: UserProfile) => void;
  refreshProfile: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue>({
  user: null,
  profile: null,
  initialSettings: null,
  loading: isSupabaseConfigured,
  configured: isSupabaseConfigured,
  setProfileLocal: () => {},
  refreshProfile: async () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [initialSettings, setInitialSettings] = React.useState<UserSettings | null>(null);
  const [loading, setLoading] = React.useState(isSupabaseConfigured);

  const loadWorkspace = React.useCallback(async (nextUser: AuthUser) => {
    const ws = await ensureUserWorkspace(
      nextUser.uid,
      nextUser.email ?? "",
      nextUser.displayName ?? "",
      nextUser.photoURL ?? undefined,
      nextUser.emailVerified
    );
    setProfile(ws.profile);
    setInitialSettings(ws.settings);
    if (typeof document !== "undefined") {
      applyThemeClass(ws.settings.theme);
    }
  }, []);

  React.useEffect(() => {
    if (!isSupabaseConfigured) return;
    const supabase = getSupabaseBrowser();
    if (!supabase) return;

    let cancelled = false;
    let seq = 0;
    let inFlightUid: string | null = null;

    const isRecoveryRoute = () =>
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/reset-password");

    const handleSessionUser = async (
      rawUser: Parameters<typeof mapSupabaseUser>[0] | null,
      event?: string
    ) => {
      if (cancelled) return;
      const mySeq = ++seq;

      if (!rawUser) {
        inFlightUid = null;
        setUser(null);
        setProfile(null);
        setInitialSettings(null);
        setLoading(false);
        return;
      }

      const nextUser = mapSupabaseUser(rawUser);

      // Never run workspace profile upserts during a temporary password-recovery session
      // (it fires right before signOut and causes spurious 42501 RLS errors).
      if (event === "PASSWORD_RECOVERY" || isRecoveryRoute()) {
        setUser(nextUser);
        setLoading(false);
        return;
      }

      // Deduplicate concurrent initial session hydration for the same user
      if (inFlightUid === nextUser.uid && event === "INITIAL_SESSION") {
        return;
      }
      inFlightUid = nextUser.uid;
      setLoading(true);

      try {
        await loadWorkspace(nextUser);
        if (!cancelled && mySeq === seq) {
          setUser(nextUser);
        }
      } catch (err) {
        // Ignore RLS errors caused by a concurrent sign-out during auth transitions
        const pgErr = err as { code?: string };
        const { data: stillSignedIn } = await supabase.auth.getSession();
        if (cancelled || mySeq !== seq || !stillSignedIn.session || pgErr?.code === "42501") {
          if (!stillSignedIn.session) {
            setUser(null);
            setProfile(null);
            setInitialSettings(null);
          }
          return;
        }
        console.error("Failed initializing user workspace:", err);
        setUser(nextUser);
        toast.error(
          "Signed in, but could not load your Supabase workspace. Check migration & RLS policies."
        );
      } finally {
        if (inFlightUid === nextUser.uid) inFlightUid = null;
        if (!cancelled && mySeq === seq) setLoading(false);
      }
    };

    // Hydrate initial session immediately
    supabase.auth
      .getSession()
      .then(({ data }) => handleSessionUser(data.session?.user ?? null, "INITIAL_SESSION"))
      .catch(() => {
        if (!cancelled) setLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "INITIAL_SESSION") return;
      void handleSessionUser(session?.user ?? null, event);
    });

    return () => {
      cancelled = true;
      subscription.subscription.unsubscribe();
    };
  }, [loadWorkspace]);

  const refreshProfile = React.useCallback(async () => {
    if (!user) return;
    await loadWorkspace(user);
  }, [user, loadWorkspace]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        initialSettings,
        loading,
        configured: isSupabaseConfigured,
        setProfileLocal: setProfile,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function applyThemeClass(theme: "dark" | "light" | "system") {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  const resolved =
    theme === "system"
      ? window.matchMedia("(prefers-color-scheme: light)").matches
        ? "light"
        : "dark"
      : theme;
  if (resolved === "light") {
    root.classList.remove("dark");
    root.classList.add("light");
  } else {
    root.classList.remove("light");
    root.classList.add("dark");
  }
}

export function useAuth() {
  return React.useContext(AuthContext);
}
