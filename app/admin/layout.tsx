import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import Link from "next/link";
import Image from "next/image";
import { redirect } from "next/navigation";
import { LayoutDashboard, CreditCard, Users, ShieldCheck, CalendarDays, ArrowUpRight, Settings2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import Sci4OLoader from "@/components/sci4o-loader";
import AdminNavLink from "./admin-nav-link";
import AdminToastBridge from "./admin-toast-bridge";
import "./admin-premium.css";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return <Suspense fallback={<AdminLoading />}><AdminWorkspace>{children}</AdminWorkspace></Suspense>;
}

async function AdminWorkspace({ children }: { children: ReactNode }) {
  await connection();
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) redirect("/login");
  const { data: adminRole, error: roleError } = await supabase.from("admin_roles").select("role").eq("user_id", user.id).maybeSingle();
  if (roleError || !adminRole) redirect("/dashboard");

  return (
    <div className="admin-workspace min-h-screen lg:flex">
      <aside className="admin-sidebar flex w-full shrink-0 flex-col border-b border-slate-200 bg-white lg:fixed lg:inset-y-0 lg:w-64 lg:border-b-0 lg:border-r">
        <Link href="/admin" className="admin-brand flex items-center gap-3">
          <Image src="/sci4o-logo.png" alt="SCI4O logo" width={48} height={48} priority />
          <span><span className="admin-brand-title block font-bold">SCI4O <span className="font-medium text-slate-500">Connect</span></span><span className="admin-brand-subtitle mt-1 block font-semibold uppercase">KUHeS · Admin workspace</span></span>
        </Link>
        <div className="px-4 py-6">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.18em] text-slate-400">Workspace</p>
          <nav className="admin-nav flex gap-1 overflow-x-auto lg:flex-col lg:overflow-visible">
            <AdminNavLink href="/admin" icon={<LayoutDashboard size={17}/>} label="Overview" />
            <AdminNavLink href="/admin/members" icon={<Users size={17}/>} label="Members" />
            <AdminNavLink href="/admin/events" icon={<CalendarDays size={17}/>} label="Events & attendance" />
            <AdminNavLink href="/admin/payment-methods" icon={<CreditCard size={17}/>} label="Payment accounts" />
            <AdminNavLink href="/admin/payments" icon={<ShieldCheck size={17}/>} label="Payment verification" />
            <AdminNavLink href="/admin/terms" icon={<Settings2 size={17}/>} label="Membership terms" />
          </nav>
        </div>
        <div className="admin-sidebar-foot mt-auto border-t border-slate-100 p-4">
          <div className="admin-role-card rounded-lg bg-slate-50 p-3"><p className="text-xs font-bold text-slate-700">Administrator access</p><p className="mt-1 text-xs capitalize text-slate-500">{String(adminRole.role).replaceAll("_", " ")}</p><p className="mt-2 text-[10px] text-slate-400">Secure SCI4O workspace</p></div>
          <Link href="/dashboard" className="mt-3 flex items-center justify-between rounded-xl border border-slate-200 px-3 py-3 text-xs font-bold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-[#10265C]">Member portal <ArrowUpRight size={15}/></Link>
        </div>
      </aside>

      <div className="admin-content-area min-w-0 flex-1 lg:ml-[268px]">
        <header className="admin-topbar">
          <div className="min-w-0"><div className="admin-topbar-kicker"><Image src="/sci4o-logo.png" alt="" width={34} height={34}/><span>SCI4O Connect</span><span className="hidden text-slate-300 sm:inline">/</span><span className="admin-topbar-title hidden sm:inline">Administration</span></div><p className="mt-1 pl-[43px] text-[10px] font-medium text-slate-400">Membership operations · KUHeS Science for All</p></div>
          <div className="flex shrink-0 items-center gap-2"><span className="hidden rounded-full border border-emerald-100 bg-emerald-50 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-emerald-700 sm:inline-flex">Secure workspace</span><Link href="/dashboard" className="admin-topbar-link">Member portal <ArrowUpRight size={14}/></Link></div>
        </header>
        <AdminToastBridge />
        <div className="admin-page-shell">{children}</div>
      </div>
    </div>
  );
}

function AdminLoading() { return <main className="page-loading" aria-label="Loading administration"><Sci4OLoader label="Loading secure administration workspace…" /></main>; }
