import { NextResponse } from "next/server";
import { createSupabaseServer } from "@/lib/supabase/server";

export async function GET(req: Request) {
  const { searchParams, origin } = new URL(req.url);
  const code = searchParams.get("code");
  const errorParam = searchParams.get("error");
  const errorCode = searchParams.get("error_code");
  const errorDesc = searchParams.get("error_description");
  const next = searchParams.get("next") || "/dashboard";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";

  if (errorParam || errorCode) {
    const qs = new URLSearchParams();
    if (errorParam) qs.set("error", errorParam);
    if (errorCode) qs.set("error_code", errorCode);
    if (errorDesc) qs.set("error_description", errorDesc);
    return NextResponse.redirect(`${origin}/login?${qs.toString()}`);
  }

  if (code) {
    const supabase = await createSupabaseServer();
    if (supabase) {
      const { error } = await supabase.auth.exchangeCodeForSession(code);
      if (!error) {
        return NextResponse.redirect(`${origin}${safeNext}`);
      }
      const qs = new URLSearchParams({
        error: "access_denied",
        error_description: error.message,
      });
      return NextResponse.redirect(`${origin}/login?${qs.toString()}`);
    }
  }

  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}
