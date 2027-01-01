import * as React from "react";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { getAdminActor } from "@/lib/admin/server-auth";
import { AdminShell } from "@/components/admin/admin-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export const instant = false;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const actor = await getAdminActor();

  if (!actor) {
    return (
      <div className="min-h-screen bg-[var(--bg-primary)] flex items-center justify-center p-4">
        <Card className="w-full max-w-md border-red-500/25">
          <CardContent className="py-10 text-center space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-500/15 text-red-400">
              <ShieldAlert className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <h1 className="text-lg font-semibold">Admin Access Required</h1>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                This area is restricted to authorized Year One administrators. Sign in with an authorized account or return to your workspace.
              </p>
            </div>
            <div className="flex justify-center gap-2 pt-1">
              <Button asChild variant="secondary">
                <Link href="/dashboard">Back to Workspace</Link>
              </Button>
              <Button asChild>
                <Link href="/login">Sign In</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <AdminShell actor={actor}>{children}</AdminShell>;
}
