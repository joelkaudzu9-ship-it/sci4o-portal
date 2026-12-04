"use client";

import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";

export default function BackButton({ fallback = "/dashboard", label = "Back", className = "" }: { fallback?: string; label?: string; className?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        const cameFromThisApp =
          document.referrer.length > 0 &&
          new URL(document.referrer).origin === window.location.origin;
        if (window.history.length > 1 && cameFromThisApp) router.back();
        else router.push(fallback);
      }}
      className={`back-button ${className}`}
    >
      <ArrowLeft size={16} />
      <span>{label}</span>
    </button>
  );
}
