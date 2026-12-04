
import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);

  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/dashboard";

  const safeNext =
    next.startsWith("/") && !next.startsWith("//")
      ? next
      : "/dashboard";

  if (!code) {
    console.error("Auth callback: authorization code is missing.");
    return NextResponse.redirect(
      new URL("/login?error=verification_failed", origin)
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);

  if (error) {
    // Keep the detailed error in the terminal, not in the browser URL.
    console.error("Auth callback exchange failed:", error.message);

    return NextResponse.redirect(
      new URL("/login?error=verification_failed", origin)
    );
  }

  return NextResponse.redirect(new URL(safeNext, origin));
}
