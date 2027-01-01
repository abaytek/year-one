import { AuthGuard } from "@/components/layout/auth-guard";
import { DataProvider } from "@/components/providers/data-provider";
import { AchievementProvider } from "@/components/achievements/achievement-provider";
import { AppShell } from "@/components/layout/app-shell";
import { MaintenanceScreen } from "@/components/experience/maintenance-screen";
import { getServerResolvedExperience } from "@/lib/experience/server";
import { getAdminActor } from "@/lib/admin/server-auth";

export const instant = false;

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const experience = await getServerResolvedExperience("app");

  if (experience.maintenanceActive) {
    // Authorized admins retain full access; normal users see the maintenance screen server-side
    const adminActor = await getAdminActor();
    if (!adminActor) {
      return (
        <MaintenanceScreen
          config={experience.maintenance}
          appName={experience.appName}
        />
      );
    }
  }

  return (
    <AuthGuard>
      <DataProvider>
        <AchievementProvider>
          <AppShell>{children}</AppShell>
        </AchievementProvider>
      </DataProvider>
    </AuthGuard>
  );
}
