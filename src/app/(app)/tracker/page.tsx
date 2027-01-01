import { Suspense } from "react";
import { DailyTrackerClient } from "@/components/tracker/daily-tracker-client";
import { Skeleton } from "@/components/ui/skeleton";

export default function TrackerPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <Skeleton className="h-10 w-64" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <DailyTrackerClient />
    </Suspense>
  );
}
