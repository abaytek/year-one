"use client";

import * as React from "react";
import { usePathname, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Menu,
  Search,
  Bell,
  Plus,
  Sun,
  Moon,
  Target,
  CheckSquare,
  Repeat,
  Check,
  LayoutDashboard,
  BookOpen,
} from "lucide-react";
import { Sidebar } from "./sidebar";
import { UserMenu } from "./user-menu";
import { MobileInstallBanner } from "@/components/pwa/pwa-install";
import { cn } from "@/lib/utils";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import { markNotificationRead, saveUserSettings } from "@/lib/services/settings.service";
import { saveActivity } from "@/lib/services/daily.service";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DatePicker } from "@/components/ui/date-picker";
import { toast } from "sonner";

const PAGE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: "/dashboard", title: "Dashboard" },
  { prefix: "/goals", title: "My Goals" },
  { prefix: "/tracker", title: "Daily Tracker" },
  { prefix: "/habits", title: "Habits" },
  { prefix: "/calendar", title: "Calendar" },
  { prefix: "/journal", title: "Journal" },
  { prefix: "/analytics", title: "Your Progress" },
  { prefix: "/achievements", title: "Achievements" },
  { prefix: "/activity", title: "Consistency" },
  { prefix: "/settings", title: "Settings" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const {
    settings,
    goals,
    activities,
    habits,
    notifications,
    todayKey,
    setSettingsLocal,
    refreshActivities,
    refreshNotifications,
  } = useData();
  const router = useRouter();
  const pathname = usePathname();
  const mobileTitle =
    PAGE_TITLES.find((entry) => pathname === entry.prefix || pathname.startsWith(`${entry.prefix}/`))
      ?.title ?? "Year One";

  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const [quickAddOpen, setQuickAddOpen] = React.useState(false);
  const [qaTitle, setQaTitle] = React.useState("");
  const [qaGoalId, setQaGoalId] = React.useState("none");
  const [qaDate, setQaDate] = React.useState(todayKey);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const toggleTheme = async () => {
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

  const handleQuickAddActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !qaTitle.trim()) return;
    try {
      await saveActivity(user.uid, {
        title: qaTitle.trim(),
        goalId: qaGoalId === "none" ? "" : qaGoalId,
        date: qaDate || todayKey,
        priority: "medium",
        weight: 1,
        status: "not_started",
        repeat: "none",
      });
      await refreshActivities();
      setQaTitle("");
      setQaGoalId("none");
      setQuickAddOpen(false);
      toast.success("Activity added");
    } catch {
      toast.error("Failed to add activity.");
    }
  };

  const searchResults = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return {
        goals: goals.slice(0, 4),
        activities: activities.slice(0, 4),
        habits: habits.slice(0, 3),
      };
    }
    return {
      goals: goals.filter((g) => g.name.toLowerCase().includes(q)).slice(0, 5),
      activities: activities.filter((a) => a.title.toLowerCase().includes(q)).slice(0, 5),
      habits: habits.filter((h) => h.name.toLowerCase().includes(q)).slice(0, 5),
    };
  }, [searchQuery, goals, activities, habits]);

  return (
    <div className="min-h-screen flex bg-[var(--bg-primary)] text-[var(--text-primary)]">
      <Sidebar
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onOpenSearch={() => setSearchOpen(true)}
      />

      <div
        className={cn(
          "flex-1 flex flex-col min-w-0 relative transition-[padding] duration-200 ease-out",
          collapsed ? "lg:pl-[72px]" : "lg:pl-64"
        )}
      >
        {/* Subtle ambient corner glow */}
        <div
          className="pointer-events-none fixed right-0 top-0 h-[360px] w-full max-w-[520px] bg-[radial-gradient(circle_at_top_right,rgba(71,72,207,0.08),transparent_65%)]"
          aria-hidden="true"
        />

        {/* Header — clean native-app bar on mobile, full toolbar on desktop */}
        <header className="sticky top-0 z-30 flex min-h-14 sm:h-16 pt-[env(safe-area-inset-top)] items-center justify-between gap-2 sm:gap-3 border-b border-[var(--border-subtle)] bg-[var(--bg-primary)]/92 backdrop-blur-md px-3 sm:px-4 lg:px-8">
          <div className="flex items-center gap-2 sm:gap-3 flex-1 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] lg:hidden cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Mobile native-style page title */}
            <span className="sm:hidden text-[17px] font-semibold tracking-tight text-[var(--text-primary)] truncate">
              {mobileTitle}
            </span>

            {/* Desktop / tablet search bar */}
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="hidden sm:flex h-9 w-full max-w-xs items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 text-xs text-[var(--text-tertiary)] hover:border-[var(--border-strong)] transition-colors cursor-pointer"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">Search goals, activities, habits...</span>
            </button>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <Button
              variant="ghost"
              size="icon-sm"
              onClick={() => void toggleTheme()}
              title="Toggle theme"
              aria-label="Toggle color theme"
              className="hidden sm:inline-flex"
            >
              {settings.theme === "light" ? (
                <Moon className="h-4 w-4" />
              ) : (
                <Sun className="h-4 w-4" />
              )}
            </Button>

            {/* Notifications */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="relative h-9 w-9 sm:h-8 sm:w-8 rounded-xl sm:rounded-lg"
                  aria-label="Notifications"
                >
                  <Bell className="h-[18px] w-[18px] sm:h-4 sm:w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute right-2 top-2 sm:right-1.5 sm:top-1.5 h-2 w-2 rounded-full bg-[#8B5CF6] ring-2 ring-[var(--bg-primary)]" />
                  )}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-72">
                <DropdownMenuLabel className="flex items-center justify-between">
                  <span>Notifications</span>
                  {unreadCount > 0 && (
                    <span className="text-[10px] text-[#a78bfa]">{unreadCount} unread</span>
                  )}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {notifications.length === 0 ? (
                  <p className="px-3 py-5 text-center text-xs text-[var(--text-tertiary)]">
                    All caught up.
                  </p>
                ) : (
                  <div className="max-h-72 overflow-y-auto">
                    {notifications.slice(0, 8).map((n) => (
                      <DropdownMenuItem
                        key={n.id}
                        className="flex flex-col items-start gap-0.5 py-2.5"
                        onClick={async () => {
                          if (!user) return;
                          try {
                            if (!n.read) {
                              await markNotificationRead(user.uid, n.id);
                              await refreshNotifications();
                            }
                            if (n.href) router.push(n.href);
                          } catch (err) {
                            console.error("Failed marking notification read:", err);
                          }
                        }}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="font-medium text-xs truncate">{n.title}</span>
                          {!n.read && (
                            <span className="h-1.5 w-1.5 rounded-full bg-[#8B5CF6] shrink-0" />
                          )}
                        </div>
                        <span className="text-[11px] text-[var(--text-secondary)] line-clamp-2">
                          {n.message}
                        </span>
                      </DropdownMenuItem>
                    ))}
                  </div>
                )}
              </DropdownMenuContent>
            </DropdownMenu>

            <Button
              size="sm"
              onClick={() => {
                setQaDate(todayKey);
                setQuickAddOpen(true);
              }}
              className="hidden sm:inline-flex"
            >
              <Plus className="h-3.5 w-3.5" />
              Quick Add
            </Button>
            <Button
              size="icon-sm"
              onClick={() => {
                setQaDate(todayKey);
                setQuickAddOpen(true);
              }}
              className="sm:hidden h-9 w-9 rounded-xl"
              aria-label="Quick add"
            >
              <Plus className="h-4 w-4" />
            </Button>

            {/* User icon with full account menu on top navbar */}
            <div className="pl-0.5 sm:pl-1">
              <UserMenu variant="avatar" />
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="relative z-10 flex-1 w-full max-w-[1440px] mx-auto px-3.5 sm:px-4 py-5 sm:py-6 lg:px-8 lg:py-8 pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-8">
          {children}
        </main>

        {/* Dismissible mobile PWA install banner */}
        <MobileInstallBanner />

        {/* Mobile Bottom Navigation Bar */}
        <nav
          aria-label="Primary mobile navigation"
          className="lg:hidden fixed bottom-0 inset-x-0 z-30 border-t border-[var(--border-subtle)] bg-[var(--bg-secondary)]/95 backdrop-blur-lg pb-[env(safe-area-inset-bottom)]"
        >
          <div className="grid grid-cols-5 h-16 px-1">
            {[
              { label: "Home", href: "/dashboard", icon: LayoutDashboard },
              { label: "Tracker", href: "/tracker", icon: CheckSquare },
              { label: "Goals", href: "/goals", icon: Target },
              { label: "Habits", href: "/habits", icon: Repeat },
              { label: "Journal", href: "/journal", icon: BookOpen },
            ].map((item) => {
              const Icon = item.icon;
              const active =
                pathname === item.href ||
                (item.href !== "/dashboard" && pathname.startsWith(item.href));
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
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </div>
        </nav>
      </div>

      {/* Global Search Dialog */}
      <Dialog open={searchOpen} onOpenChange={setSearchOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Search workspace</DialogTitle>
            <DialogDescription>Jump to goals, activities, or habits.</DialogDescription>
          </DialogHeader>
          <Input
            autoFocus
            placeholder="Type to search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div className="space-y-4 max-h-72 overflow-y-auto pt-1">
            {searchResults.goals.length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">
                  Goals
                </p>
                {searchResults.goals.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      router.push("/goals");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                  >
                    <Target className="h-3.5 w-3.5 text-[#8B5CF6]" />
                    <span className="truncate">{g.name}</span>
                  </button>
                ))}
              </div>
            )}
            {searchResults.activities.length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">
                  Activities
                </p>
                {searchResults.activities.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      router.push(`/tracker?date=${a.date}`);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <CheckSquare className="h-3.5 w-3.5 text-[#629543]" />
                      {a.title}
                    </span>
                    <span className="text-[10px] font-mono text-[var(--text-tertiary)]">
                      {a.date}
                    </span>
                  </button>
                ))}
              </div>
            )}
            {searchResults.habits.length > 0 && (
              <div className="space-y-1">
                <p className="text-[10px] uppercase tracking-wider text-[var(--text-tertiary)]">
                  Habits
                </p>
                {searchResults.habits.map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setSearchOpen(false);
                      router.push("/habits");
                    }}
                    className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs hover:bg-[var(--bg-elevated)] text-left cursor-pointer"
                  >
                    <Repeat className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    <span className="truncate">{h.name}</span>
                  </button>
                ))}
              </div>
            )}
            {searchResults.goals.length === 0 &&
              searchResults.activities.length === 0 &&
              searchResults.habits.length === 0 && (
                <p className="py-6 text-center text-xs text-[var(--text-tertiary)]">
                  No matching items found.
                </p>
              )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Quick Add Dialog */}
      <Dialog open={quickAddOpen} onOpenChange={setQuickAddOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Quick Add Activity</DialogTitle>
            <DialogDescription>Capture a focused action in one step.</DialogDescription>
          </DialogHeader>
          <form onSubmit={handleQuickAddActivity} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label htmlFor="qa-title">Activity Title</Label>
              <Input
                id="qa-title"
                autoFocus
                placeholder="What will you execute?"
                value={qaTitle}
                onChange={(e) => setQaTitle(e.target.value)}
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="qa-date">Date</Label>
                <DatePicker
                  id="qa-date"
                  value={qaDate}
                  onChange={setQaDate}
                  todayKey={todayKey}
                  dateFormat={settings.dateFormat}
                  weekStartDay={settings.weekStartDay}
                  label="Activity date"
                />
              </div>
              <div className="space-y-1.5">
                <Label>Link Goal</Label>
                <Select value={qaGoalId} onValueChange={setQaGoalId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Optional" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">No goal</SelectItem>
                    {goals
                      .filter((g) => g.status === "active")
                      .map((g) => (
                        <SelectItem key={g.id} value={g.id}>
                          {g.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center justify-between pt-2">
              <div className="flex gap-1.5">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setQuickAddOpen(false);
                    router.push("/goals");
                  }}
                >
                  New Goal
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setQuickAddOpen(false);
                    router.push("/habits");
                  }}
                >
                  New Habit
                </Button>
              </div>
              <Button type="submit" size="sm" variant="success">
                <Check className="h-3.5 w-3.5" />
                Add
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
