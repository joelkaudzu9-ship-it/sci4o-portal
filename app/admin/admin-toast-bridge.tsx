"use client";

import { useEffect, useRef } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useToast } from "@/components/toast-provider";

const messages: Record<string, { kind: "success" | "error"; title: string; description?: string }> = {
  "event-created": { kind: "success", title: "Event created", description: "Your SCI4O event is now available." },
  "event-updated": { kind: "success", title: "Event updated", description: "The event settings have been saved." },
  "event-create-failed": { kind: "error", title: "Event not created", description: "Please check the details and try again." },
  "event-update-failed": { kind: "error", title: "Event not updated", description: "The event status could not be changed." },
  "event-invalid": { kind: "error", title: "Check the event details", description: "An event title and date are required." },
  unauthorized: { kind: "error", title: "Access denied", description: "You do not have permission to perform that action." },
};

export default function AdminToastBridge() {
  const params = useSearchParams();
  const pathname = usePathname();
  const { toast } = useToast();
  const lastKey = useRef("");

  useEffect(() => {
    const code = params.get("notice") || params.get("error");
    if (!code) return;
    const key = `${pathname}:${code}`;
    if (lastKey.current === key) return;
    lastKey.current = key;
    const message = messages[code];
    if (message) toast(message);
    const url = new URL(window.location.href);
    url.searchParams.delete("notice");
    url.searchParams.delete("error");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
  }, [params, pathname, toast]);

  return null;
}
