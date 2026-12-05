import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const requestedNext = searchParams.get("next") ?? "/dashboard";
  const safeNext = requestedNext.startsWith("/") && !requestedNext.startsWith("//") ? requestedNext : "/dashboard";

  if (!code) {
    console.error("Auth callback: authorization code is missing.");
    return NextResponse.redirect(new URL("/login?error=verification_failed", origin));
  }

  const supabase = await createClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    console.error("Auth callback exchange failed:", exchangeError.message);
    return NextResponse.redirect(new URL("/login?error=verification_failed", origin));
  }

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError || !user) return NextResponse.redirect(new URL("/login?error=verification_failed", origin));

  const { data: roleRecord, error: roleError } = await supabase
    .from("admin_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();
  if (roleError) {
    console.error("Auth callback role lookup failed:", roleError.message);
    return NextResponse.redirect(new URL("/login?error=access_check_failed", origin));
  }

  const isAdmin = roleRecord && ["admin", "super_admin"].includes(roleRecord.role);
  return NextResponse.redirect(new URL(isAdmin ? "/admin" : safeNext, origin));
}
