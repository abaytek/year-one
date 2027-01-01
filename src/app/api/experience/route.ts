import { NextResponse } from "next/server";
import { getServerResolvedExperience } from "@/lib/experience/server";
import type { BannerVisibility } from "@/lib/experience/types";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rawScope = searchParams.get("scope") || "all";
  const scope: BannerVisibility =
    rawScope === "landing" || rawScope === "app" ? rawScope : "all";

  const resolved = await getServerResolvedExperience(scope);
  return NextResponse.json(
    { ok: true, experience: resolved },
    { headers: { "Cache-Control": "public, s-maxage=15, stale-while-revalidate=30" } }
  );
}
