import { LockKeyhole, ShieldAlert } from "lucide-react";

type NoticeProps = {
  className?: string;
};

type LockedBannerProps = NoticeProps & {
  until?: string | null;
};

export function IdentityLockedBanner({
  until,
  className = "",
}: LockedBannerProps) {
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-900 ${className}`}
      role="status"
    >
      <LockKeyhole className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <div>
        <p className="font-semibold">Identity details are locked</p>
        <p className="mt-1 text-sm leading-6">
          Your identity details cannot be changed while you have an active
          membership term. Contact SCI4O administration if a correction is
          needed.
          {until ? ` Your current term ends on ${until}.` : ""}
        </p>
      </div>
    </div>
  );
}

export default function IdentityLockNotice({
  className = "",
}: NoticeProps) {
  return (
    <div
      className={`flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 text-blue-900 ${className}`}
      role="note"
    >
      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
      <p className="text-sm leading-6">
        Your membership identity details are protected during an active
        membership term. Contact SCI4O administration if a correction is
        needed.
      </p>
    </div>
  );
}
