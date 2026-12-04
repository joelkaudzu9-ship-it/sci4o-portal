
"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";

export default function MemberQrCode({ token }: { token: string }) {
  const [verificationUrl, setVerificationUrl] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only origin is only known after mount
    setVerificationUrl(`${window.location.origin}/verify/${token}`);
  }, [token]);

  if (!verificationUrl) {
    return (
      <div className="flex h-48 w-48 items-center justify-center rounded-xl bg-slate-100 text-xs text-slate-400">
        Preparing QR code…
      </div>
    );
  }

  return (
    <div className="inline-flex rounded-xl bg-white p-3">
      <QRCodeSVG
        value={verificationUrl}
        size={192}
        level="H"
        includeMargin
        bgColor="#FFFFFF"
        fgColor="#10265C"
      />
    </div>
  );
}
