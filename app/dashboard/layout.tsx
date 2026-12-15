import type { Metadata } from "next";
import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
};

/** Keep the member workspace exclusive to non-admin member accounts. */
export default async function MemberDashboardLayout({ children }: { children: ReactNode }) {
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");

  const { data: roleRecord, error: roleError } = await supabase
    .from("admin_roles")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (roleError) redirect("/login?error=access_check_failed");
  if (roleRecord && ["admin", "super_admin"].includes(roleRecord.role)) redirect("/admin");

  return <>{children}</>;
}
