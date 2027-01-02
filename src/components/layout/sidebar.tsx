"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Target,
  CheckSquare,
  Repeat,
  CalendarDays,
  BookOpen,
  BarChart3,
  Trophy,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Search,
  X,
} from "lucide-react";
import { BrandLogo } from "@/components/brand/logo";
import { UserMenu } from "@/components/layout/user-menu";
import { ROLE_META, type AppRole } from "@/lib/admin/rbac";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface NavItem {
  label: string;
  href: string;
  icon: React.ElementType;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "My Goals", href: "/goals", icon: Target },
  { label: "Daily Tracker", href: "/tracker", icon: CheckSquare },
  { label: "Habits", href: "/habits", icon: Repeat },
  { label: "Calendar", href: "/calendar", icon: CalendarDays },
  { label: "Journal", href: "/journal", icon: BookOpen },
  { label: "Your Progress", href: "/analytics", icon: BarChart3 },
  { label: "Achievements", href: "/achievements", icon: Trophy },
  { label: "Settings", href: "/settings", icon: Settings },
];

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenSearch?: () => void;
}

export function Sidebar({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenSearch,
}: SidebarProps) {
  const pathname = usePathname();
  const [adminRole, setAdminRole] = React.useState<AppRole | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/me");
        const json = (await res.json()) as { isAdmin?: boolean; role?: AppRole };
        if (!cancelled && json.isAdmin && json.role) {
          setAdminRole(json.role);
        }
      } catch {
        // Ignore silently — normal user sidebar remains unaffected
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const body = (
    <div className="flex h-full flex-col bg-[var(--bg-secondary)] border-r border-[var(--border-subtle)] pt-[env(safe-area-inset-top)] lg:pt-0 pb-[env(safe-area-inset-bottom)] lg:pb-0">
      {/* Brand */}
      <div
        className={cn(
          "flex h-14 sm:h-16 items-center border-b border-[var(--border-subtle)] px-4",
          collapsed ? "justify-center px-2" : "justify-between"
        )}
      >
        <Link href="/dashboard" onClick={onCloseMobile} className="min-w-0">
          <BrandLogo compact={collapsed} size="sm" />
        </Link>

        {mobileOpen && (
          <button
            onClick={onCloseMobile}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] lg:hidden cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Mobile Search inside drawer (keeps top mobile navbar clean & aligned) */}
      {onOpenSearch && (
        <div className="lg:hidden px-3 pt-3">
          <button
            type="button"
            onClick={() => {
              onCloseMobile();
              onOpenSearch();
            }}
            className="flex h-11 w-full items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-primary)]/55 px-3.5 text-sm text-[var(--text-secondary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
          >
            <Search className="h-4 w-4 shrink-0 text-[var(--text-tertiary)]" />
            <span className="truncate">Search workspace...</span>
          </button>
        </div>
      )}

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active =
            pathname === item.href ||
            (item.href !== "/dashboard" && pathname.startsWith(item.href));

          const link = (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              className={cn(
                "group flex items-center gap-3 rounded-xl px-3.5 lg:px-3 py-3 lg:py-2.5 text-[15px] lg:text-[13px] font-medium transition-all duration-150",
                active
                  ? "text-[var(--text-primary)] bg-[linear-gradient(135deg,rgba(25,25,182,0.28)_0%,rgba(71,72,207,0.2)_55%,rgba(139,92,246,0.18)_100%)]"
                  : "text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]/65 hover:text-[var(--text-primary)]",
                collapsed && "justify-center px-0"
              )}
            >
              <Icon
                className={cn(
                  "h-5 w-5 lg:h-4 lg:w-4 shrink-0 transition-colors",
                  active
                    ? "text-[var(--accent)]"
                    : "text-[var(--text-tertiary)] group-hover:text-[var(--text-primary)]"
                )}
              />
              {!collapsed && <span className="truncate">{item.label}</span>}
            </Link>
          );

          if (collapsed) {
            return (
              <Tooltip key={item.href}>
                <TooltipTrigger asChild>{link}</TooltipTrigger>
                <TooltipContent side="right">{item.label}</TooltipContent>
              </Tooltip>
            );
          }

          return link;
        })}

        {adminRole && (
          <div className="pt-3 mt-3 border-t border-[var(--border-subtle)] space-y-1">
            {!collapsed && (
              <p className="px-3 pb-1 text-[10px] font-mono uppercase tracking-[0.14em] text-amber-300/80">
                {ROLE_META[adminRole].label}
              </p>
            )}
            {collapsed ? (
              <Tooltip>
                <TooltipTrigger asChild>
                  <Link
                    href="/admin"
                    onClick={onCloseMobile}
                    className="group flex items-center justify-center rounded-xl py-2.5 text-amber-300 hover:bg-amber-500/12 transition-colors"
                    aria-label="Open Admin Dashboard"
                  >
                    <ShieldCheck className="h-4 w-4" />
                  </Link>
                </TooltipTrigger>
                <TooltipContent side="right">Admin Panel</TooltipContent>
              </Tooltip>
            ) : (
              <Link
                href="/admin"
                onClick={onCloseMobile}
                className="group flex items-center justify-between gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium text-amber-200 bg-amber-500/10 hover:bg-amber-500/18 border border-amber-400/25 transition-colors"
              >
                <span className="flex items-center gap-3 min-w-0">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-amber-300" />
                  <span className="truncate">Admin Panel</span>
                </span>
                <span className="text-[9px] font-mono uppercase tracking-wider text-amber-300/80 shrink-0">
                  Open
                </span>
              </Link>
            )}
          </div>
        )}
      </nav>

      {/* Bottom Profile & Collapse */}
      <div className="border-t border-[var(--border-subtle)] p-3 space-y-2">
        <UserMenu variant="sidebar" collapsed={collapsed} onNavigate={onCloseMobile} />

        <button
          onClick={onToggleCollapse}
          className={cn(
            "hidden lg:flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-xs text-[var(--text-tertiary)] hover:bg-[var(--bg-elevated)]/60 hover:text-[var(--text-primary)] transition-colors cursor-pointer",
            collapsed && "justify-center px-0"
          )}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside
        className={cn(
          "hidden lg:block fixed inset-y-0 left-0 z-30 h-screen transition-[width] duration-200 ease-out",
          collapsed ? "w-[72px]" : "w-64"
        )}
      >
        {body}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-68 max-w-[84vw] h-full shadow-2xl">
            {body}
          </aside>
        </div>
      )}
    </>
  );
}
