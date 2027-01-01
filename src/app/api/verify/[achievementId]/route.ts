import { NextResponse } from "next/server";
import { getPublicVerificationById } from "@/lib/server/public-achievements";

export async function GET(
  _req: Request,
  context: { params: Promise<{ achievementId: string }> }
) {
  const { achievementId } = await context.params;
  const result = await getPublicVerificationById(achievementId);
  if (!result.found) {
    return NextResponse.json({ found: false, verified: false }, { status: 404 });
  }
  if (!result.isPublic) {
    return NextResponse.json(
      { found: true, isPublic: false, verified: false },
      { status: 403 }
    );
  }
  return NextResponse.json({
    ...result,
    verified: result.status === "verified",
  });
}
