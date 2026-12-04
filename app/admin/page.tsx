
import Link from "next/link";
import {
  ArrowRight,
  CreditCard,
  Users,
  CalendarDays,
  ShieldCheck,
  ClipboardList,
} from "lucide-react";

const sections = [
  {
    title: "Payment accounts",
    description:
      "Configure TNM Mpamba, Airtel Money and National Bank accounts displayed to members.",
    href: "/admin/payment-methods",
    icon: CreditCard,
  },
  {
    title: "Member management",
    description:
      "Review membership records, manage member status and prepare for the 2027 handover import.",
    href: "/admin/members",
    icon: Users,
  },
  {
    title: "Annual membership terms",
    description:
      "Manage annual cycles, registration periods and membership fees.",
    href: "/admin/terms",
    icon: CalendarDays,
  },
  {
    title: "Payment verification",
    description:
      "Review submitted payment references and receipts before approving membership.",
    href: "/admin/payments",
    icon: ShieldCheck,
  },
  {
    title: "Events and attendance",
    description:
      "Create SCI4O events, scan member QR codes, manage check-in and view attendance records.",
    href: "/admin/events",
    icon: ClipboardList,
  },
];

export default function AdminOverviewPage() {
  return (
    <div className="admin-overview-page">
      <div className="admin-page-heading mb-8">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-[#1769E8]">
          SCI4O Connect
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-[#10265C]">
          Administration
        </h1>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          Manage membership, member records, payments and SCI4O activities.
        </p>
      </div>

      <div className="admin-cycle-panel mb-8 rounded-2xl bg-[#10265C] p-6 text-white sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-blue-200">
          Current membership cycle
        </p>
        <div className="mt-3 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-2xl font-semibold">
              Annual Membership 2027
            </h2>
            <p className="mt-2 text-sm text-blue-100/80">
              New membership IDs will be issued after payment approval.
            </p>
          </div>
          <span className="w-fit rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-blue-100">
            Registration configured
          </span>
        </div>
      </div>

      <div className="mb-4">
        <h2 className="font-semibold text-[#10265C]">
          Administration tools
        </h2>
        <p className="mt-1 text-sm text-slate-500">
          Choose an area to manage.
        </p>
      </div>

      <div className="admin-tool-grid grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {sections.map((section) => {
          const Icon = section.icon;

          return (
            <Link
              key={section.href}
              href={section.href}
              className="admin-tool-card group rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md"
            >
              <div className="admin-tool-card-icon mb-5 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-[#1769E8]">
                <Icon className="h-5 w-5" />
              </div>

              <h3 className="font-semibold text-[#10265C]">
                {section.title}
              </h3>

              <p className="mt-2 min-h-12 text-sm leading-6 text-slate-500">
                {section.description}
              </p>

              <span className="admin-tool-card-cta mt-5 inline-flex items-center gap-2 text-sm font-semibold text-[#1769E8]">
                Open section
                <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
