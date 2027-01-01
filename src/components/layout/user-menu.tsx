"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Settings,
  LogOut,
  ChevronsUpDown,
  Sun,
  Moon,
  Target,
  BarChart3,
  Trophy,
  BookOpen,
  Download,
  ShieldCheck,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import { usePwaInstall } from "@/components/pwa/pwa-install";
import { signOutUser } from "@/lib/supabase/auth";
import { saveUserSettings } from "@/lib/services/settings.service";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";

interface UserMenuProps {
  variant?: "avatar" | "sidebar";
  collapsed?: boolean;
  onNavigate?: () => void;
}

export function UserMenu({
  variant = "avatar",
  collapsed = false,
  onNavigate,
}: UserMenuProps) {
  const { user, profile } = useAuth();
  const { settings, setSettingsLocal } = useData();
  const { isStandalone, openInstall } = usePwaInstall();
  const router = useRouter();
  const [isAdmin, setIsAdmin] = React.useState(false);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/me");
        const json = (await res.json()) as { isAdmin?: boolean };
        if (!cancelled && json.isAdmin) setIsAdmin(true);
      } catch {
        // Ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const initials = (profile?.displayName || user?.email || "U")
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const handleSignOut = async () => {
    await signOutUser();
    toast.success("Signed out");
    router.replace("/");
  };

  const handleToggleTheme = async () => {
    if (!user) return;
    try {
      const nextTheme = settings.theme === "light" ? "dark" : "light";
      const updated = await saveUserSettings(user.uid, { theme: nextTheme });
      setSettingsLocal(updated);
    } catch (err) {
      console.error("Failed toggling theme:", err);
      toast.error("Could not update theme.");
    }
  };

  const trigger =
    variant === "sidebar" ? (
      <button
        type="button"
        className={cn(
          "flex w-full items-center gap-2.5 rounded-xl p-2 text-left hover:bg-[var(--bg-elevated)]/70 transition-colors cursor-pointer",
          collapsed && "justify-center p-1.5"
        )}
        aria-label="Account menu"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#1919B6_0%,#4748CF_55%,#8B5CF6_100%)] text-[11px] font-semibold text-white">
          {initials}
        </div>
        {!collapsed && (
          <>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                {profile?.displayName || "User"}
              </p>
              <p className="text-[10px] text-[var(--text-tertiary)] truncate">
                {user?.email}
              </p>
            </div>
            <ChevronsUpDown className="h-3.5 w-3.5 text-[var(--text-tertiary)] shrink-0" />
          </>
        )}
      </button>
    ) : (
      <button
        type="button"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[linear-gradient(135deg,#1919B6_0%,#4748CF_55%,#8B5CF6_100%)] text-[11px] font-semibold text-white ring-2 ring-white/10 hover:ring-[#8B5CF6]/60 transition-all cursor-pointer"
        aria-label="Open user menu"
        title={profile?.displayName || user?.email || "Account"}
      >
        {initials}
      </button>
    );

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent
        side={variant === "sidebar" ? (collapsed ? "right" : "top") : "bottom"}
        align={variant === "sidebar" ? "start" : "end"}
        className="w-60"
      >
        <DropdownMenuLabel className="space-y-0.5">
          <p className="text-sm sm:text-xs font-semibold text-[var(--text-primary)] truncate">
            {profile?.displayName || "User"}
          </p>
          <p className="text-xs sm:text-[11px] text-[var(--text-tertiary)] truncate font-normal">
            {user?.email}
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/goals" onClick={onNavigate}>
            <Target className="h-3.5 w-3.5" />
            My Goals
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/journal" onClick={onNavigate}>
            <BookOpen className="h-3.5 w-3.5" />
            Journal
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/analytics" onClick={onNavigate}>
            <BarChart3 className="h-3.5 w-3.5" />
            Analytics
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/achievements" onClick={onNavigate}>
            <Trophy className="h-3.5 w-3.5 text-amber-400" />
            Achievements
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => void handleToggleTheme()}>
          {settings.theme === "light" ? (
            <>
              <Moon className="h-3.5 w-3.5" />
              Dark theme
            </>
          ) : (
            <>
              <Sun className="h-3.5 w-3.5" />
              Light theme
            </>
          )}
        </DropdownMenuItem>
        {!isStandalone && (
          <DropdownMenuItem
            onClick={() => {
              onNavigate?.();
              void openInstall();
            }}
          >
            <Download className="h-3.5 w-3.5 text-[var(--accent)]" />
            Install App
          </DropdownMenuItem>
        )}
        {isAdmin && (
          <DropdownMenuItem asChild>
            <Link href="/admin" onClick={onNavigate} className="text-amber-300 focus:text-amber-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin Panel
            </Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild>
          <Link href="/settings" onClick={onNavigate}>
            <Settings className="h-3.5 w-3.5" />
            Settings
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          onClick={() => void handleSignOut()}
          className="text-red-400 focus:text-red-300"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
