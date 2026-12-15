import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, SearchX } from "lucide-react";
import StatusScreen, {
  statusPrimaryClass,
  statusSecondaryClass,
} from "@/components/status-screen";

export const metadata: Metadata = {
  title: "Page not found",
};

export default function NotFound() {
  return (
    <StatusScreen
      icon={SearchX}
      eyebrow="Error 404"
      title="We couldn’t find that page."
      description="The link may be out of date or the page may have moved. Head back to the portal and pick up from there."
    >
      <Link href="/" className={statusPrimaryClass}>
        Back to home
        <ArrowRight size={16} aria-hidden="true" />
      </Link>
      <Link href="/dashboard" className={statusSecondaryClass}>
        Go to my dashboard
      </Link>
    </StatusScreen>
  );
}
