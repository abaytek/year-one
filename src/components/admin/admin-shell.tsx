"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ArrowLeft,
  BarChart3,
  Bell,
  ChevronRight,
  FileText,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ScrollText,
  Settings,
  ShieldCheck,
  Sun,
  Trophy,
  Users,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { signOutUser } from "@/lib/supabase/auth";
import { hasPermission, ROLE_META, type AdminPermission } from "@/lib/admin/rbac";
import type { AdminActor } from "@/lib/admin/server-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MobileInstallBanner } from "@/components/pwa/pwa-install";
import { cn } from "@/lib/utils";
import { toast } from "sonner";

interface AdminNavItem {
  label: string;
  href: string;
  icon: React.ElementType;
  permission?: AdminPermission;
}

const ADMIN_NAV: AdminNavItem[] = [
  { label: "Overview", href: "/admin", icon: LayoutDashboard, permission: "analytics.view" },
  { label: "Users", href: "/admin/users", icon: Users, permission: "users.view" },
  { label: "Challenges", href: "/admin/challenges", icon: Flame, permission: "challenges.manage" },
  { label: "Achievements", href: "/admin/achievements", icon: Trophy, permission: "achievements.manage" },
  { label: "Content", href: "/admin/content", icon: FileText, permission: "content.manage" },
  { label: "Notifications", href: "/admin/notifications", icon: Bell, permission: "notifications.manage" },
  { label: "Analytics", href: "/admin/analytics", icon: BarChart3, permission: "analytics.view" },
  { label: "Settings", href: "/admin/settings", icon: Settings, permission: "experience.manage" },
  { label: "Audit Logs", href: "/admin/audit-logs", icon: ScrollText, permission: "audit.view" },
];

export function AdminShell({
  actor,
  children,
}: {
  actor: AdminActor;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [isLight, setIsLight] = React.useState(false);

  React.useEffect(() => {
    window.queueMicrotask(() => {
      setIsLight(document.documentElement.classList.contains("light"));
    });
  }, []);

  const navItems = ADMIN_NAV.filter(
    (item) => !item.permission || hasPermission(actor.role, item.permission)
  );

  // Curated bottom tabs for mobile PWA (filtered by role permissions + "More" drawer trigger)
  const mobilePriorityHrefs = ["/admin", "/admin/users", "/admin/challenges", "/admin/settings"];
  const mobilePrimaryItems = mobilePriorityHrefs
    .map((href) => navItems.find((item) => item.href === href))
    .filter((item): item is AdminNavItem => Boolean(item));
  if (mobilePrimaryItems.length < 4) {
    for (const item of navItems) {
      if (mobilePrimaryItems.length >= 4) break;
      if (!mobilePrimaryItems.some((m) => m.href === item.href)) {
        mobilePrimaryItems.push(item);
      }
    }
  }

  const breadcrumbs = React.useMemo(() => {
    const parts = pathname.split("/").filter(Boolean);
    const out: Array<{ label: string; href: string }> = [];
    let acc = "";
    for (const part of parts) {
      acc += `/${part}`;
      const label =
        part === "admin"
          ? "Admin"
          : part.length > 22
            ? `${part.slice(0, 12)}…`
            : part.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
      out.push({ label, href: acc });
    }
    return out;
  }, [pathname]);

  const toggleTheme = () => {
    const root = document.documentElement;
    const nextLight = !root.classList.contains("light");
    root.classList.toggle("light", nextLight);
    root.classList.toggle("dark", !nextLight);
    setIsLight(nextLight);
  };

  const handleSignOut = async () => {
    await signOutUser();
    toast.success("Signed out");
    router.replace("/login");
  };

  const roleMeta = ROLE_META[actor.role];

  const sidebarBody = (
    <div className="flex h-full flex-col bg-[var(--bg-secondary)] border-r border-[var(--border-subtle)] pt-[env(safe-area-inset-top)] lg:pt-0 pb-[env(safe-area-inset-bottom)] lg:pb-0">
      <div className="flex h-14 sm:h-16 items-center justify-between px-4 border-b border-[var(--border-subtle)]">
        <Link href="/admin" className="flex items-center gap-2" onClick={() => setMobileOpen(false)}>
          <BrandLogo size="sm" />
          <Badge variant="outline" className="text-[9px] px-1.5 py-0 border-amber-400/40 text-amber-300 bg-amber-500/10">
            ADMIN
          </Badge>
        </Link>
        {mobileOpen && (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
            aria-label="Close admin menu"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active =
            item.href === "/admin"
              ? pathname === "/admin"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3.5 lg:px-3 py-3 lg:py-2.5 text-[15px] lg:text-[13px] font-medium transition-colors",
                active
                  ? "text-[var(--text-primary)] bg-[linear-gradient(135deg,rgba(25,25,182,0.28)_0%,rgba(71,72,207,0.2)_55%,rgba(139,92,246,0.18)_100%)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/65 hover:text-[var(--text-primary)]"
              )}
            >
              <Icon className={cn("h-5 w-5 lg:h-4 lg:w-4 shrink-0", active ? "text-[var(--accent)]" : "text-[var(--text-tertiary)]")} />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[var(--border-subtle)] p-3 space-y-2.5">
        <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-2.5 space-y-1">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs font-semibold truncate">{actor.displayName}</p>
            <Badge variant="outline" className={cn("text-[9px] shrink-0", roleMeta.badgeClass)}>
              {roleMeta.label}
            </Badge>
          </div>
          <p className="text-[10px] text-[var(--text-tertiary)] truncate">{actor.email}</p>
        </div>

        <div className="flex gap-1.5">
          <Button asChild size="sm" variant="secondary" className="flex-1 text-[11px]">
            <Link href="/dashboard">
              <ArrowLeft className="h-3 w-3" />
              App
            </Link>
          </Button>
          <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => void handleSignOut()}
            className="text-red-400 hover:text-red-300 text-[11px]"
          >
            <LogOut className="h-3 w-3" />
          </Button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <aside className="hidden lg:block fixed inset-y-0 left-0 z-30 w-64 h-screen">
        {sidebarBody}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-68 max-w-[85vw] h-full shadow-2xl">
            {sidebarBody}
          </aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <header className="sticky top-0 z-30 min-h-14 sm:h-16 pt-[env(safe-area-inset-top)] flex items-center justify-between gap-2 sm:gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/90 backdrop-blur-md px-3 sm:px-4 lg:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg p-2 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs min-w-0 overflow-hidden">
              {breadcrumbs.map((bc, idx) => (
                <React.Fragment key={bc.href}>
                  {idx > 0 && <ChevronRight className="h-3 w-3 text-[var(--text-tertiary)] shrink-0" />}
                  <Link
                    href={bc.href}
                    className={cn(
                      "truncate transition-colors",
                      idx === breadcrumbs.length - 1
                        ? "text-[var(--text-primary)] font-medium"
                        : "text-[var(--text-tertiary)] hover:text-[var(--text-primary)]"
                    )}
                  >
                    {bc.label}
                  </Link>
                </React.Fragment>
              ))}
            </nav>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[var(--text-tertiary)] font-mono">
              <ShieldCheck className="h-3.5 w-3.5 text-[var(--success)]" />
              RBAC Verified
            </span>
            <Button variant="ghost" size="icon-sm" onClick={toggleTheme} aria-label="Toggle theme">
              {isLight ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </Button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-[1440px] mx-auto px-3.5 sm:px-4 py-5 sm:py-6 lg:px-8 lg:py-8 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-8">
          {children}
        </main>

        {/* Dismissible mobile PWA install banner */}
        <MobileInstallBanner />

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Primary admin mobile navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]"
        >
          <div
            className="grid h-16 px-1"
            style={{
              gridTemplateColumns: `repeat(${mobilePrimaryItems.length + 1}, minmax(0, 1fr))`,
            }}
          >
            {mobilePrimaryItems.map((item) => {
              const Icon = item.icon;
              const active =
                item.href === "/admin"
                  ? pathname === "/admin"
                  : pathname.startsWith(item.href);
              const shortLabel =
                item.href === "/admin" ? "Home" : item.label;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "relative flex flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors active:scale-95",
                    active
                      ? "text-[var(--text-primary)]"
                      : "text-[var(--text-tertiary)]"
                  )}
                >
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute top-1.5 h-0.5 w-6 rounded-full bg-[linear-gradient(90deg,#4748CF,#8B5CF6)]"
                    />
                  )}
                  <Icon
                    className={cn(
                      "h-5 w-5",
                      active ? "text-[var(--accent)]" : "text-[var(--text-tertiary)]"
                    )}
                  />
                  <span className="truncate max-w-full px-0.5">{shortLabel}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="More admin sections"
              className={cn(
                "relative flex flex-col items-center justify-center gap-1 rounded-xl text-[11px] font-medium transition-colors active:scale-95 cursor-pointer",
                mobileOpen
                  ? "text-[var(--text-primary)]"
                  : "text-[var(--text-tertiary)]"
              )}
            >
              <Menu
                className={cn(
                  "h-5 w-5",
                  mobileOpen ? "text-[var(--accent)]" : "text-[var(--text-tertiary)]"
                )}
              />
              <span>More</span>
            </button>
          </div>
        </nav>
      </div>
    </div>
  );
}
