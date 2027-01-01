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

interface BootSnapshot {
  user: AuthUser;
  profile: UserProfile | null;
  settings: UserSettings | null;
  savedAt: number;
}

// Prefix `yo_user_` ensures signOutUser() wipes this snapshot automatically.
const BOOT_CACHE_KEY = "yo_user_boot_v1";
const SESSION_TIMEOUT_MS = 6000;
const WORKSPACE_TIMEOUT_MS = 8000;

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = window.setTimeout(() => {
      reject(new Error(`${label} timed out after ${ms}ms`));
    }, ms);
    promise.then(
      (value) => {
        window.clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        window.clearTimeout(timer);
        reject(err);
      }
    );
  });
}

function readBootSnapshot(): BootSnapshot | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BOOT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as BootSnapshot;
    if (!parsed?.user?.uid) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeBootSnapshot(snapshot: BootSnapshot): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(BOOT_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

function clearBootSnapshot(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(BOOT_CACHE_KEY);
  } catch {
    // Ignore storage access errors
  }
}

function sameAuthUser(a: AuthUser | null, b: AuthUser): boolean {
  if (!a) return false;
  return (
    a.uid === b.uid &&
    a.email === b.email &&
    a.displayName === b.displayName &&
    a.photoURL === b.photoURL &&
    a.emailVerified === b.emailVerified
  );
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<AuthUser | null>(null);
  const [profile, setProfile] = React.useState<UserProfile | null>(null);
  const [initialSettings, setInitialSettings] = React.useState<UserSettings | null>(null);
  const [loading, setLoading] = React.useState(isSupabaseConfigured);

  const userRef = React.useRef<AuthUser | null>(null);
  const profileRef = React.useRef<UserProfile | null>(null);
  const settingsRef = React.useRef<UserSettings | null>(null);

  React.useEffect(() => {
    userRef.current = user;
  }, [user]);
  React.useEffect(() => {
    profileRef.current = profile;
  }, [profile]);
  React.useEffect(() => {
    settingsRef.current = initialSettings;
  }, [initialSettings]);

  const setProfileLocal = React.useCallback((nextProfile: UserProfile) => {
    setProfile(nextProfile);
    profileRef.current = nextProfile;
    const currentUser = userRef.current;
    if (currentUser && currentUser.uid === nextProfile.uid) {
      writeBootSnapshot({
        user: currentUser,
        profile: nextProfile,
        settings: settingsRef.current,
        savedAt: Date.now(),
      });
    }
  }, []);

  const loadWorkspace = React.useCallback(async (nextUser: AuthUser) => {
    const ws = await withTimeout(
      ensureUserWorkspace(
        nextUser.uid,
        nextUser.email ?? "",
        nextUser.displayName ?? "",
        nextUser.photoURL ?? undefined,
        nextUser.emailVerified
      ),
      WORKSPACE_TIMEOUT_MS,
      "ensureUserWorkspace"
    );
    setProfile(ws.profile);
    profileRef.current = ws.profile;
    setInitialSettings(ws.settings);
    settingsRef.current = ws.settings;
    writeBootSnapshot({
      user: nextUser,
      profile: ws.profile,
      settings: ws.settings,
      savedAt: Date.now(),
    });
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
    let hasCachedSession = false;

    const isRecoveryRoute = () =>
      typeof window !== "undefined" &&
      window.location.pathname.startsWith("/reset-password");

    // Instant first-paint hydration for returning users & installed PWA launches.
    // Revalidated immediately against Supabase auth below.
    if (!isRecoveryRoute()) {
      const boot = readBootSnapshot();
      if (boot) {
        hasCachedSession = true;
        userRef.current = boot.user;
        profileRef.current = boot.profile;
        settingsRef.current = boot.settings;
        if (boot.settings && typeof document !== "undefined") {
          applyThemeClass(boot.settings.theme);
        }
        window.queueMicrotask(() => {
          if (cancelled || seq > 0) return;
          setUser(boot.user);
          setProfile(boot.profile);
          setInitialSettings(boot.settings);
          setLoading(false);
        });
      }
    }

    const handleSessionUser = async (
      rawUser: Parameters<typeof mapSupabaseUser>[0] | null,
      event?: string
    ) => {
      if (cancelled) return;
      const mySeq = ++seq;

      if (!rawUser) {
        inFlightUid = null;
        clearBootSnapshot();
        userRef.current = null;
        profileRef.current = null;
        settingsRef.current = null;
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
        setUser((prev) => (sameAuthUser(prev, nextUser) ? prev : nextUser));
        setLoading(false);
        return;
      }

      const isSameHydratedUser = userRef.current?.uid === nextUser.uid;

      // Silent background refresh on TOKEN_REFRESHED / USER_UPDATED / same-user SIGNED_IN:
      // NEVER toggle `loading = true` and unmount the app shell!
      if (isSameHydratedUser && (event === "TOKEN_REFRESHED" || event === "USER_UPDATED" || event === "SIGNED_IN")) {
        if (!sameAuthUser(userRef.current, nextUser)) {
          userRef.current = nextUser;
          setUser(nextUser);
          writeBootSnapshot({
            user: nextUser,
            profile: profileRef.current,
            settings: settingsRef.current,
            savedAt: Date.now(),
          });
        }
        if (event === "USER_UPDATED") {
          void loadWorkspace(nextUser).catch(() => {});
        }
        setLoading(false);
        return;
      }

      // Deduplicate concurrent initial session hydration for the same user
      if (inFlightUid === nextUser.uid && event === "INITIAL_SESSION") {
        return;
      }
      inFlightUid = nextUser.uid;

      // Only show the blocking skeleton when we do NOT already have this user hydrated
      if (!isSameHydratedUser && !hasCachedSession) {
        setLoading(true);
      }

      // Expose auth user right away so returning users don't wait on DB round-trips
      if (!isSameHydratedUser) {
        userRef.current = nextUser;
        setUser(nextUser);
      } else if (!sameAuthUser(userRef.current, nextUser)) {
        userRef.current = nextUser;
        setUser(nextUser);
      }

      try {
        await loadWorkspace(nextUser);
        if (!cancelled && mySeq === seq && !sameAuthUser(userRef.current, nextUser)) {
          userRef.current = nextUser;
          setUser(nextUser);
        }
      } catch (err) {
        const pgErr = err as { code?: string };
        const { data: stillSignedIn } = await supabase.auth
          .getSession()
          .catch(() => ({ data: { session: userRef.current ? { user: rawUser } : null } }));
        if (cancelled || mySeq !== seq || !stillSignedIn.session || pgErr?.code === "42501") {
          if (!stillSignedIn.session) {
            clearBootSnapshot();
            setUser(null);
            setProfile(null);
            setInitialSettings(null);
          }
          return;
        }
        // If we already have cached profile/settings, stay quiet instead of alarming on slow mobile links
        if (!profileRef.current) {
          console.error("Failed initializing user workspace:", err);
          toast.error(
            "Signed in, but could not load your workspace right now. Please try refreshing."
          );
        } else {
          console.warn("Background workspace refresh deferred:", err);
        }
      } finally {
        if (inFlightUid === nextUser.uid) inFlightUid = null;
        if (!cancelled && mySeq === seq) setLoading(false);
      }
    };

    // Hydrate initial session with timeout guard so stalled mobile networks never hang forever
    withTimeout(supabase.auth.getSession(), SESSION_TIMEOUT_MS, "getSession")
      .then(({ data }) => handleSessionUser(data.session?.user ?? null, "INITIAL_SESSION"))
      .catch((err) => {
        console.warn("Initial session check deferred:", err);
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
        setProfileLocal,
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
