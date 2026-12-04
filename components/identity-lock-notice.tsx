
"use client";

import { ShieldAlert } from "lucide-react";

export default function IdentityLockNotice() {
  return (
    <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900">
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" />
      <div>
        <p className="font-semibold">Membership identity protected</p>
        <p className="mt-1 text-sm">
          Your identity details are protected during an active membership
          term. Contact SCI4O administration if you need a correction.
        </p>
      </div>
    </div>
  );
}
