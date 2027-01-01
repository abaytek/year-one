export type AppRole = "USER" | "SUPPORT" | "ADMIN" | "SUPER_ADMIN";

export type AccountStatus = "active" | "suspended";

export type AdminPermission =
  | "admin.access"
  | "analytics.view"
  | "users.view"
  | "users.manage"
  | "users.delete"
  | "roles.manage"
  | "challenges.manage"
  | "achievements.manage"
  | "content.manage"
  | "notifications.manage"
  | "experience.manage"
  | "settings.manage"
  | "audit.view";

const ROLE_PERMISSIONS: Record<AppRole, ReadonlySet<AdminPermission>> = {
  USER: new Set(),
  SUPPORT: new Set(["admin.access", "users.view"]),
  ADMIN: new Set([
    "admin.access",
    "analytics.view",
    "users.view",
    "users.manage",
    "challenges.manage",
    "achievements.manage",
    "content.manage",
    "notifications.manage",
    "experience.manage",
  ]),
  SUPER_ADMIN: new Set([
    "admin.access",
    "analytics.view",
    "users.view",
    "users.manage",
    "users.delete",
    "roles.manage",
    "challenges.manage",
    "achievements.manage",
    "content.manage",
    "notifications.manage",
    "experience.manage",
    "settings.manage",
    "audit.view",
  ]),
};

export function isAdminRole(role: string | null | undefined): role is AppRole {
  return role === "SUPPORT" || role === "ADMIN" || role === "SUPER_ADMIN";
}

export function hasPermission(
  role: AppRole | string | null | undefined,
  permission: AdminPermission
): boolean {
  if (!role) return false;
  const set = ROLE_PERMISSIONS[role as AppRole];
  return Boolean(set && set.has(permission));
}

export function listPermissions(role: AppRole): AdminPermission[] {
  return Array.from(ROLE_PERMISSIONS[role] ?? []);
}

export const ROLE_META: Record<
  AppRole,
  { label: string; description: string; badgeClass: string }
> = {
  SUPER_ADMIN: {
    label: "Super Admin",
    description: "Full access including role management, app settings, deletion & audit logs.",
    badgeClass: "bg-amber-500/18 text-amber-300 border-amber-400/45",
  },
  ADMIN: {
    label: "Admin",
    description: "Manage users, challenges, achievements, content, announcements & analytics.",
    badgeClass: "bg-[#8B5CF6]/18 text-[#d8b4fe] border-[#8B5CF6]/45",
  },
  SUPPORT: {
    label: "Support",
    description: "Read-only user lookup and account status assistance. No destructive actions.",
    badgeClass: "bg-[#4748CF]/18 text-[#a5b4fc] border-[#4748CF]/40",
  },
  USER: {
    label: "User",
    description: "Standard workspace member.",
    badgeClass: "bg-zinc-500/15 text-zinc-300 border-zinc-500/30",
  },
};
