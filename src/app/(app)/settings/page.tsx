"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Settings,
  Save,
  Plus,
  Trash2,
  Download,
  Shield,
  ArrowUp,
  ArrowDown,
  MailCheck,
  KeyRound,
  AlertTriangle,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useData } from "@/components/providers/data-provider";
import {
  deleteAllUserData,
  deleteCategory,
  saveCategory,
  saveUserSettings,
  upsertUserProfile,
} from "@/lib/services/settings.service";
import {
  formatAuthError,
  reauthAndDeleteAccount,
  resendVerificationEmail,
  sendResetPasswordEmail,
  updateUserDisplayName,
} from "@/lib/supabase/auth";
import { COMMON_LOCALES, PALETTE_SWATCHES } from "@/lib/constants";
import type {
  DateFormatPreference,
  ThemeMode,
  TimeFormatPreference,
  WeekStartDay,
} from "@/lib/types";
import { TimeZoneSelector } from "@/components/ui/timezone-selector";
import { NotificationsSettingsPanel } from "@/components/settings/notifications-settings-panel";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";

export default function SettingsPage() {
  const { user, profile, setProfileLocal } = useAuth();
  const {
    settings,
    categories,
    goals,
    milestones,
    activities,
    dailyEntries,
    habits,
    habitLogs,
    journalEntries,
    templates,
    setSettingsLocal,
    refreshMeta,
  } = useData();
  const router = useRouter();

  const [nameDraft, setNameDraft] = React.useState<string | null>(null);
  const [taglineDraft, setTaglineDraft] = React.useState<string | null>(null);
  const [newCatName, setNewCatName] = React.useState("");
  const [newCatColor, setNewCatColor] = React.useState(PALETTE_SWATCHES[0]);
  const [newActType, setNewActType] = React.useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = React.useState(false);
  const [deletePassword, setDeletePassword] = React.useState("");
  const [deleting, setDeleting] = React.useState(false);
  const [saving, setSaving] = React.useState(false);

  const displayName = nameDraft ?? profile?.displayName ?? "";
  const tagline = taglineDraft ?? settings.tagline;

  const updateSettings = async (patch: Parameters<typeof saveUserSettings>[1], msg = "Settings saved") => {
    if (!user) return;
    setSaving(true);
    try {
      const updated = await saveUserSettings(user.uid, patch);
      setSettingsLocal(updated);
      toast.success(msg);
    } catch {
      toast.error("Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !profile) return;
    setSaving(true);
    try {
      await updateUserDisplayName(user, displayName);
      const nextProfile = {
        ...profile,
        displayName: displayName.trim() || profile.displayName,
        updatedAt: new Date().toISOString(),
      };
      await upsertUserProfile(nextProfile);
      setProfileLocal(nextProfile);
      const updatedSettings = await saveUserSettings(user.uid, { tagline });
      setSettingsLocal(updatedSettings);
      toast.success("Profile updated");
    } catch {
      toast.error("Could not update profile.");
    } finally {
      setSaving(false);
    }
  };

  const handleAddCategory = async () => {
    if (!user || !newCatName.trim()) return;
    await saveCategory(user.uid, {
      name: newCatName.trim(),
      color: newCatColor,
      sortOrder: categories.length,
    });
    await refreshMeta();
    setNewCatName("");
    toast.success("Category created");
  };

  const handleAddActivityType = async () => {
    if (!newActType.trim()) return;
    if (settings.customActivityTypes.includes(newActType.trim())) return;
    await updateSettings(
      { customActivityTypes: [...settings.customActivityTypes, newActType.trim()] },
      "Activity type added"
    );
    setNewActType("");
  };

  const handleMoveWidget = async (idx: number, dir: -1 | 1) => {
    const sorted = [...settings.widgets].sort((a, b) => a.order - b.order);
    const swap = idx + dir;
    if (swap < 0 || swap >= sorted.length) return;
    const temp = sorted[idx].order;
    sorted[idx] = { ...sorted[idx], order: sorted[swap].order };
    sorted[swap] = { ...sorted[swap], order: temp };
    await updateSettings({ widgets: sorted.sort((a, b) => a.order - b.order) }, "Layout updated");
  };

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      profile,
      settings,
      categories,
      goals,
      milestones,
      activities,
      dailyEntries,
      habits,
      habitLogs,
      journalEntries,
      templates,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `year-one-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Workspace exported as JSON");
  };

  const handleDeleteAccount = async () => {
    if (!user) return;
    setDeleting(true);
    try {
      await deleteAllUserData(user.uid);
      await reauthAndDeleteAccount(user, deletePassword || undefined);
      toast.success("Account and all workspace data deleted");
      router.replace("/");
    } catch (err) {
      toast.error(formatAuthError(err));
    } finally {
      setDeleting(false);
      setDeleteDialogOpen(false);
    }
  };

  const sortedWidgets = [...settings.widgets].sort((a, b) => a.order - b.order);
  const isGoogleUser = user?.providerData[0]?.providerId === "google.com";

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight flex items-center gap-2.5">
            <Settings className="h-6 w-6 text-[#8B5CF6]" />
            <span className="text-gradient">Settings</span>
          </h1>
          <p className="text-xs text-[var(--text-secondary)] mt-0.5">
            Adjust how Year One looks, notifies you, and keeps your account safe.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={handleExport}>
          <Download className="h-3.5 w-3.5" />
          Download My Data
        </Button>
      </div>

      <Tabs defaultValue="profile" className="w-full">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="profile">Profile</TabsTrigger>
          <TabsTrigger value="personalize">Personalize</TabsTrigger>
          <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="security">Account &amp; Security</TabsTrigger>
        </TabsList>

        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle>Profile &amp; Preferences</CardTitle>
              <CardDescription>Customize your name, tagline, timezone, and date format.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4 max-w-xl">
                <div className="space-y-1.5">
                  <Label htmlFor="p-name">Display Name</Label>
                  <Input id="p-name" value={displayName} onChange={(e) => setNameDraft(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="p-tag">Daily Note on Dashboard</Label>
                  <Input id="p-tag" value={tagline} onChange={(e) => setTaglineDraft(e.target.value)} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1.5">
                    <Label>Theme</Label>
                    <Select
                      value={settings.theme}
                      onValueChange={(v) => void updateSettings({ theme: v as ThemeMode })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="dark">Dark</SelectItem>
                        <SelectItem value="light">Light</SelectItem>
                        <SelectItem value="system">System</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Date Format</Label>
                    <Select
                      value={settings.dateFormat}
                      onValueChange={(v) =>
                        void updateSettings({ dateFormat: v as DateFormatPreference })
                      }
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="MMM d, yyyy">Jan 1, 2027</SelectItem>
                        <SelectItem value="yyyy-MM-dd">2027-01-01</SelectItem>
                        <SelectItem value="dd/MM/yyyy">01/01/2027</SelectItem>
                        <SelectItem value="MM/dd/yyyy">01/01/2027 (US)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Week Starts</Label>
                    <Select
                      value={String(settings.weekStartDay)}
                      onValueChange={(v) =>
                        void updateSettings({ weekStartDay: Number(v) as WeekStartDay })
                      }
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="1">Monday</SelectItem>
                        <SelectItem value="0">Sunday</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label>Time Format</Label>
                    <Select
                      value={settings.timeFormat ?? "12h"}
                      onValueChange={(v) =>
                        void updateSettings({ timeFormat: v as TimeFormatPreference })
                      }
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="12h">12-hour (9:30 AM)</SelectItem>
                        <SelectItem value="24h">24-hour (09:30)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label>Locale</Label>
                    <Select
                      value={settings.locale ?? "en-US"}
                      onValueChange={(v) => void updateSettings({ locale: v })}
                    >
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {COMMON_LOCALES.map((loc) => (
                          <SelectItem key={loc.value} value={loc.value}>
                            {loc.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>Timezone</Label>
                  <TimeZoneSelector
                    value={settings.timezone}
                    onChange={(tz) => void updateSettings({ timezone: tz })}
                  />
                </div>
                <Button type="submit" size="sm" disabled={saving}>
                  <Save className="h-3.5 w-3.5" />
                  Save Profile
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="personalize" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Your Categories</CardTitle>
              <CardDescription>Group your goals, habits, and tasks however you like.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 max-w-xl">
              <div className="flex gap-2">
                <Input
                  placeholder="New category name..."
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                />
                <input
                  type="color"
                  value={newCatColor}
                  onChange={(e) => setNewCatColor(e.target.value)}
                  className="h-9 w-12 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] p-1 cursor-pointer"
                />
                <Button type="button" variant="secondary" onClick={() => void handleAddCategory()}>
                  <Plus className="h-4 w-4" />
                  Add
                </Button>
              </div>
              {categories.length === 0 ? (
                <p className="text-xs text-[var(--text-tertiary)]">No categories yet.</p>
              ) : (
                <ul className="space-y-2">
                  {categories.map((c) => (
                    <li
                      key={c.id}
                      className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2 text-xs"
                    >
                      <span className="flex items-center gap-2">
                        <span className="h-3 w-3 rounded-full" style={{ backgroundColor: c.color }} />
                        {c.name}
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          if (!user) return;
                          await deleteCategory(user.uid, c.id);
                          await refreshMeta();
                          toast.success("Category removed");
                        }}
                        aria-label={`Remove category ${c.name}`}
                        className="text-[var(--text-tertiary)] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Task Labels</CardTitle>
              <CardDescription>Organize your tasks and filter your progress.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 max-w-xl">
              <div className="flex gap-2">
                <Input
                  placeholder="Add a label..."
                  value={newActType}
                  onChange={(e) => setNewActType(e.target.value)}
                />
                <Button type="button" variant="secondary" onClick={() => void handleAddActivityType()}>
                  Add
                </Button>
              </div>
              <div className="flex flex-wrap gap-2">
                {settings.customActivityTypes.map((t) => (
                  <Badge key={t} variant="secondary" className="gap-1.5 py-1">
                    {t}
                    <button
                      type="button"
                      aria-label={`Remove label ${t}`}
                      onClick={() =>
                        void updateSettings({
                          customActivityTypes: settings.customActivityTypes.filter((x) => x !== t),
                        })
                      }
                      className="text-[var(--text-tertiary)] hover:text-red-400 cursor-pointer"
                    >
                      ×
                    </button>
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="dashboard">
          <Card>
            <CardHeader>
              <CardTitle>Dashboard Layout</CardTitle>
              <CardDescription>Show, hide, and reorder sections on your Dashboard.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2 max-w-lg">
              {sortedWidgets.map((w, idx) => (
                <div
                  key={w.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3.5 py-2.5 text-xs"
                >
                  <span className="font-medium">{w.label}</span>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={idx === 0}
                      aria-label={`Move ${w.label} up`}
                      onClick={() => void handleMoveWidget(idx, -1)}
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      disabled={idx === sortedWidgets.length - 1}
                      aria-label={`Move ${w.label} down`}
                      onClick={() => void handleMoveWidget(idx, 1)}
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </Button>
                    <Switch
                      checked={w.enabled}
                      onCheckedChange={(checked) => {
                        const next = sortedWidgets.map((item) =>
                          item.id === w.id ? { ...item, enabled: checked } : item
                        );
                        void updateSettings({ widgets: next });
                      }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="notifications">
          <NotificationsSettingsPanel
            onUpdateNotifications={(next) =>
              updateSettings({ notifications: next }, "Notification preferences saved")
            }
          />
        </TabsContent>

        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Shield className="h-4 w-4 text-[var(--success)]" />
                Account Security
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs max-w-lg">
              <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2.5">
                <span className="text-[var(--text-secondary)]">Email</span>
                <span className="font-mono">{user?.email}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-secondary)] px-3 py-2.5">
                <span className="text-[var(--text-secondary)]">Verification</span>
                <Badge variant={user?.emailVerified ? "success" : "warning"}>
                  {user?.emailVerified ? "Verified" : "Unverified"}
                </Badge>
              </div>
              <div className="flex flex-wrap gap-2 pt-1">
                {user && !user.emailVerified && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      try {
                        await resendVerificationEmail(user);
                        toast.success("Verification email sent");
                      } catch (err) {
                        toast.error(formatAuthError(err));
                      }
                    }}
                  >
                    <MailCheck className="h-3.5 w-3.5" />
                    Resend Verification
                  </Button>
                )}
                {user?.email && !isGoogleUser && (
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={async () => {
                      try {
                        await sendResetPasswordEmail(user.email!);
                        toast.success("Password reset email sent");
                      } catch (err) {
                        toast.error(formatAuthError(err));
                      }
                    }}
                  >
                    <KeyRound className="h-3.5 w-3.5" />
                    Send Password Reset
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card className="border-red-500/30">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-red-400">
                <AlertTriangle className="h-4 w-4" />
                Danger Zone
              </CardTitle>
              <CardDescription>
                Permanently delete your account and every associated goal, habit, activity, and journal record.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <Button variant="destructive" size="sm" onClick={() => setDeleteDialogOpen(true)}>
                <Trash2 className="h-3.5 w-3.5" />
                Delete Account &amp; Data
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete account permanently?</AlertDialogTitle>
            <AlertDialogDescription>
              This cannot be undone. All of your goals, habits, tasks, notes, and your account will be permanently deleted.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {!isGoogleUser && (
            <div className="space-y-1.5 py-1">
              <Label htmlFor="del-pw">Confirm password</Label>
              <Input
                id="del-pw"
                type="password"
                placeholder="Enter your password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
              />
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={() => void handleDeleteAccount()} disabled={deleting}>
              {deleting ? "Deleting..." : "Delete Forever"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </motion.div>
  );
}
