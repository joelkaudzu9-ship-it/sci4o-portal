"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCw, TriangleAlert } from "lucide-react";
import StatusScreen, {
  statusPrimaryClass,
  statusSecondaryClass,
} from "@/components/status-screen";

export default function RouteError({
  error,
  retry,
}: {
  error: unknown;
  retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  const digest =
    error && typeof error === "object" && "digest" in error
      ? String((error as { digest?: unknown }).digest ?? "")
      : "";

  return (
    <StatusScreen
      icon={TriangleAlert}
      eyebrow="Something went wrong"
      title="That didn’t work as expected."
      description="An unexpected problem stopped this page from loading. Your information is safe. Try again, and if it keeps happening, contact the SCI4O administration team."
      reference={digest || undefined}
    >
      <button type="button" onClick={() => retry()} className={statusPrimaryClass}>
        <RotateCw size={16} aria-hidden="true" />
        Try again
      </button>
      <Link href="/" className={statusSecondaryClass}>
        Back to home
      </Link>
    </StatusScreen>
  );
}
