import { requireSupabase } from "@/lib/supabase/client";
import {
  fromCategoryRow,
  fromNotificationRow,
  fromProfileRow,
  fromSettingsRow,
  fromTemplateRow,
  toCategoryRow,
  toNotificationRow,
  toProfileRow,
  toSettingsRow,
  toTemplateRow,
} from "@/lib/supabase/mappers";
import { SETTINGS_DOC_ID, createDefaultUserSettings } from "@/lib/constants";
import type {
  ActivityTemplate,
  AppNotification,
  Category,
  UserProfile,
  UserSettings,
} from "@/lib/types";
import { detectBrowserTimezone, generateId } from "@/lib/utils";

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("uid", uid)
    .maybeSingle();
  if (error) throw error;
  return data ? fromProfileRow(data) : null;
}

export async function upsertUserProfile(profile: UserProfile): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("profiles")
    .upsert(toProfileRow(profile), { onConflict: "uid" });
  if (error) throw error;
}

export async function getUserSettings(uid: string): Promise<UserSettings | null> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("user_settings")
    .select("*")
    .eq("user_id", uid)
    .maybeSingle();
  if (error) throw error;
  return data ? fromSettingsRow(data) : null;
}

export async function saveUserSettings(
  uid: string,
  patch: Partial<UserSettings>
): Promise<UserSettings> {
  const existing = await getUserSettings(uid);
  const base = existing ?? createDefaultUserSettings(detectBrowserTimezone());
  const now = new Date().toISOString();
  const merged: UserSettings = {
    ...base,
    ...patch,
    id: SETTINGS_DOC_ID,
    createdAt: base.createdAt || now,
    updatedAt: now,
  };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("user_settings")
    .upsert(toSettingsRow(uid, merged), { onConflict: "user_id" });
  if (error) throw error;
  return merged;
}

/**
 * Ensures a private workspace exists for a newly signed-in user.
 * Does NOT seed forced categories or fake goals.
 */
export async function ensureUserWorkspace(
  uid: string,
  email: string,
  displayName: string,
  photoURL?: string,
  emailVerified?: boolean
): Promise<{ profile: UserProfile; settings: UserSettings }> {
  let step = "read-workspace";
  try {
    // Run profile and settings reads in parallel (halves cold-boot latency)
    const [existingProfile, existingSettings] = await Promise.all([
      getUserProfile(uid),
      getUserSettings(uid),
    ]);
    const now = new Date().toISOString();

    const safePhoto = photoURL || existingProfile?.photoURL || undefined;
    const profile: UserProfile = {
      uid,
      email: email || existingProfile?.email || "",
      displayName: displayName || existingProfile?.displayName || email.split("@")[0] || "User",
      ...(safePhoto ? { photoURL: safePhoto } : {}),
      onboardingCompleted: Boolean(existingProfile?.onboardingCompleted),
      emailVerified: Boolean(emailVerified),
      createdAt: existingProfile?.createdAt || now,
      updatedAt: now,
      lastLoginAt: now,
    };

    step = "upsert-profile";
    if (existingProfile) {
      const profileChanged =
        existingProfile.email !== profile.email ||
        existingProfile.displayName !== profile.displayName ||
        (existingProfile.photoURL ?? "") !== (profile.photoURL ?? "") ||
        existingProfile.emailVerified !== profile.emailVerified;

      const supabase = requireSupabase();
      if (profileChanged) {
        const { error: updErr } = await supabase
          .from("profiles")
          .update({
            email: profile.email,
            display_name: profile.displayName,
            photo_url: profile.photoURL ?? null,
            onboarding_completed: profile.onboardingCompleted,
            email_verified: profile.emailVerified,
            last_login_at: profile.lastLoginAt,
            updated_at: profile.updatedAt,
          })
          .eq("uid", uid);
        if (updErr) throw updErr;
      } else {
        // Non-blocking last_login_at ping throttled to once per 10 minutes per tab session
        const pingKey = `yo_login_ping_${uid}`;
        let shouldPing = true;
        if (typeof window !== "undefined") {
          try {
            const last = Number(window.sessionStorage.getItem(pingKey) || 0);
            if (Date.now() - last < 10 * 60 * 1000) shouldPing = false;
            else window.sessionStorage.setItem(pingKey, String(Date.now()));
          } catch {
            // Ignore storage errors
          }
        }
        if (shouldPing) {
          void supabase
            .from("profiles")
            .update({ last_login_at: profile.lastLoginAt })
            .eq("uid", uid)
            .then(() => undefined, () => undefined);
        }
      }
    } else {
      await upsertUserProfile(profile);
    }

    if (existingSettings) {
      return { profile, settings: existingSettings };
    }

    step = "create-settings";
    const settings = createDefaultUserSettings(detectBrowserTimezone());
    const supabase = requireSupabase();
    const { error } = await supabase
      .from("user_settings")
      .upsert(toSettingsRow(uid, settings), { onConflict: "user_id" });
    if (error) throw error;
    return { profile, settings };
  } catch (err) {
    console.error(`[ensureUserWorkspace failed at step="${step}" uid="${uid}"]`, err);
    throw err;
  }
}

export async function deleteAllUserData(uid: string): Promise<void> {
  const supabase = requireSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user || data.user.id !== uid) {
    throw new Error("Authenticated user does not match workspace owner.");
  }
  const { error } = await supabase.rpc("delete_my_workspace");
  if (error) throw error;
}

// CATEGORIES
export async function listCategories(uid: string): Promise<Category[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("categories")
    .select("*")
    .eq("user_id", uid)
    .order("sort_order", { ascending: true });
  if (error) throw error;
  return (data ?? []).map(fromCategoryRow);
}

export async function saveCategory(
  uid: string,
  input: Omit<Category, "id" | "createdAt" | "updatedAt"> & {
    id?: string;
    createdAt?: string;
  }
): Promise<Category> {
  const now = new Date().toISOString();
  const id = input.id ?? generateId("cat");
  const record: Category = {
    id,
    name: input.name.trim(),
    color: input.color,
    description: input.description?.trim() ?? "",
    icon: input.icon ?? "",
    sortOrder: input.sortOrder ?? 0,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("categories")
    .upsert(toCategoryRow(uid, record), { onConflict: "id" });
  if (error) throw error;
  return record;
}

export async function deleteCategory(uid: string, id: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("categories")
    .delete()
    .eq("user_id", uid)
    .eq("id", id);
  if (error) throw error;
}

// TEMPLATES
export async function listTemplates(uid: string): Promise<ActivityTemplate[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("activity_templates")
    .select("*")
    .eq("user_id", uid)
    .order("updated_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map(fromTemplateRow);
}

export async function saveTemplate(
  uid: string,
  input: Omit<ActivityTemplate, "id" | "createdAt" | "updatedAt"> & {
    id?: string;
    createdAt?: string;
  }
): Promise<ActivityTemplate> {
  const now = new Date().toISOString();
  const id = input.id ?? generateId("tpl");
  const record: ActivityTemplate = {
    id,
    name: input.name.trim(),
    description: input.description?.trim() ?? "",
    items: input.items,
    createdAt: input.createdAt ?? now,
    updatedAt: now,
  };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("activity_templates")
    .upsert(toTemplateRow(uid, record), { onConflict: "id" });
  if (error) throw error;
  return record;
}

export async function deleteTemplate(uid: string, id: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("activity_templates")
    .delete()
    .eq("user_id", uid)
    .eq("id", id);
  if (error) throw error;
}

// NOTIFICATIONS
export async function listNotifications(uid: string): Promise<AppNotification[]> {
  const supabase = requireSupabase();
  const { data, error } = await supabase
    .from("notifications")
    .select("*")
    .eq("user_id", uid)
    .order("created_at", { ascending: false })
    .limit(40);
  if (error) throw error;
  return (data ?? []).map(fromNotificationRow);
}

export async function createNotification(
  uid: string,
  input: Omit<AppNotification, "id" | "createdAt" | "read">
): Promise<AppNotification> {
  const id = generateId("ntf");
  const record: AppNotification = {
    id,
    ...input,
    read: false,
    createdAt: new Date().toISOString(),
  };
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("notifications")
    .upsert(toNotificationRow(uid, record), { onConflict: "id" });
  if (error) throw error;
  return record;
}

export async function markNotificationRead(uid: string, id: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("notifications")
    .update({ read: true })
    .eq("user_id", uid)
    .eq("id", id);
  if (error) throw error;
}

export async function deleteNotification(uid: string, id: string): Promise<void> {
  const supabase = requireSupabase();
  const { error } = await supabase
    .from("notifications")
    .delete()
    .eq("user_id", uid)
    .eq("id", id);
  if (error) throw error;
}
