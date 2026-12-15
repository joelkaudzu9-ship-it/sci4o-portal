
"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import jsQR from "jsqr";
import {
  Camera,
  CheckCircle2,
  RefreshCw,
  XCircle,
} from "lucide-react";

import { checkInMember } from "../../actions";
import { useToast } from "@/components/toast-provider";

type Props = {
  eventId: string;
};

type ScanResult = {
  success: boolean;
  message: string;
  alreadyCheckedIn?: boolean;
  memberName?: string;
  memberNumber?: string;
};

function extractToken(value: string) {
  const cleaned = value.trim();

  try {
    const url = new URL(cleaned);
    const parts = url.pathname.split("/").filter(Boolean);
    return parts[parts.length - 1] ?? cleaned;
  } catch {
    return cleaned;
  }
}

export default function EventScanner({ eventId }: Props) {
  const { toast } = useToast();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const frameRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const lastScanRef = useRef(0);

  const [cameraError, setCameraError] = useState("");
  const [scanning, setScanning] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);

  const stopCamera = useCallback(() => {
    if (frameRef.current !== null) {
      cancelAnimationFrame(frameRef.current);
      frameRef.current = null;
    }

    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;

    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }

    setScanning(false);
  }, []);

  const handleScan = useCallback(
    async (rawValue: string) => {
      if (busyRef.current) return;

      busyRef.current = true;
      setProcessing(true);
      setResult(null);
      stopCamera();

      try {
        const token = extractToken(rawValue);
        const response = await checkInMember(eventId, token);
        setResult(response);
        toast({ kind: response.success ? "success" : "error", title: response.success ? "Member checked in" : response.alreadyCheckedIn ? "Already checked in" : "Check-in not recorded", description: response.message });
      } catch (error) {
        console.error("Check-in failed:", error);
        const message = "Something went wrong while recording attendance. Please try again.";
        setResult({ success: false, message });
        toast({ kind: "error", title: "Check-in failed", description: message });
      } finally {
        setProcessing(false);
        busyRef.current = false;
      }
    },
    [eventId, stopCamera, toast]
  );

  const startCamera = useCallback(async () => {
    setCameraError("");
    setResult(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Camera access is unavailable. Open this page using HTTPS or localhost in a supported browser."
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: "environment" },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });

      streamRef.current = stream;

      const video = videoRef.current;
      const canvas = canvasRef.current;

      if (!video || !canvas) {
        stopCamera();
        return;
      }

      video.srcObject = stream;
      await video.play();

      const context = canvas.getContext("2d", {
        willReadFrequently: true,
      });

      if (!context) {
        setCameraError("Could not start the QR scanner.");
        stopCamera();
        return;
      }

      setScanning(true);

      const scanFrame = () => {
        const currentVideo = videoRef.current;

        if (
          !currentVideo ||
          currentVideo.readyState !== HTMLMediaElement.HAVE_ENOUGH_DATA
        ) {
          frameRef.current = requestAnimationFrame(scanFrame);
          return;
        }

        const now = performance.now();

        // Scan approximately 8 times per second.
        if (now - lastScanRef.current < 120) {
          frameRef.current = requestAnimationFrame(scanFrame);
          return;
        }

        lastScanRef.current = now;

        canvas.width = currentVideo.videoWidth;
        canvas.height = currentVideo.videoHeight;

        context.drawImage(
          currentVideo,
          0,
          0,
          canvas.width,
          canvas.height
        );

        const imageData = context.getImageData(
          0,
          0,
          canvas.width,
          canvas.height
        );

        const code = jsQR(
          imageData.data,
          imageData.width,
          imageData.height,
          {
            inversionAttempts: "attemptBoth",
          }
        );

        if (code?.data) {
          void handleScan(code.data);
          return;
        }

        frameRef.current = requestAnimationFrame(scanFrame);
      };

      frameRef.current = requestAnimationFrame(scanFrame);
    } catch (error) {
      console.error("Camera error:", error);

      setCameraError(
        "Could not access the camera. Check your browser's camera permissions and try again."
      );

      stopCamera();
    }
  }, [handleScan, stopCamera]);

  useEffect(() => {
    return () => {
      if (frameRef.current !== null) {
        cancelAnimationFrame(frameRef.current);
      }

      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  return (
    <div className="space-y-5">
      <div className="overflow-hidden rounded-2xl border border-[#E5EAF0] bg-[#10265C]">
        <div className="relative aspect-square w-full sm:aspect-[4/3]">
          <video
            ref={videoRef}
            className="h-full w-full object-cover"
            muted
            playsInline
          />

          <canvas ref={canvasRef} className="hidden" />

          {!scanning && !processing && (
            <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-white">
              <Camera size={42} className="mb-4 opacity-80" />
              <h2 className="text-lg font-bold">Ready to scan</h2>
              <p className="mt-2 max-w-xs text-sm text-white/70">
                Start the camera and hold a member&apos;s QR code in front of it.
              </p>
            </div>
          )}

          {scanning && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="h-56 w-56 rounded-2xl border-2 border-white shadow-[0_0_0_999px_rgba(0,0,0,0.25)]" />
            </div>
          )}

          {processing && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-white">
              <div className="text-center">
                <RefreshCw size={32} className="mx-auto animate-spin" />
                <p className="mt-3 text-sm font-semibold">
                  Recording attendance...
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {cameraError && (
        <div className="rounded-xl border border-[#F0D8D8] bg-[#FFF1F1] p-4 text-sm text-[#B4232C]">
          {cameraError}
        </div>
      )}

      {result && (
        <div
          className={`rounded-2xl border p-5 ${
            result.success
              ? "border-[#D6EAD9] bg-[#EDF7EF]"
              : result.alreadyCheckedIn
                ? "border-[#F2E4BE] bg-[#FFF8E8]"
                : "border-[#F0D8D8] bg-[#FFF1F1]"
          }`}
        >
          <div className="flex items-start gap-3">
            {result.success ? (
              <CheckCircle2 className="mt-0.5 shrink-0 text-[#327A43]" />
            ) : (
              <XCircle className="mt-0.5 shrink-0 text-[#B4232C]" />
            )}

            <div>
              <h2 className="font-bold text-[#34445C]">
                {result.success
                  ? "Checked in successfully"
                  : result.alreadyCheckedIn
                    ? "Already checked in"
                    : "Check-in unsuccessful"}
              </h2>

              <p className="mt-1 text-sm text-[#64748B]">
                {result.message}
              </p>

              {result.memberNumber && (
                <p className="mt-2 text-xs font-semibold text-[#64748B]">
                  {result.memberNumber}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row">
        {!scanning ? (
          <button
            type="button"
            onClick={startCamera}
            disabled={processing}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#10265C] px-5 py-3.5 text-sm font-semibold text-white transition hover:bg-[#193A7D] disabled:opacity-50"
          >
            <Camera size={18} />
            {result ? "Scan next member" : "Start camera"}
          </button>
        ) : (
          <button
            type="button"
            onClick={stopCamera}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#DCE3EC] bg-white px-5 py-3.5 text-sm font-semibold text-[#34445C]"
          >
            <XCircle size={18} />
            Stop scanning
          </button>
        )}

        <Link
          href={`/admin/events/${eventId}`}
          className="inline-flex items-center justify-center rounded-xl border border-[#DCE3EC] bg-white px-5 py-3.5 text-sm font-semibold text-[#34445C]"
        >
          View attendance
        </Link>
      </div>

      <p className="text-center text-xs leading-5 text-[#8491A5]">
        Each member can only be checked in once for this event. Their permanent
        SCI4O QR code remains unchanged.
      </p>
    </div>
  );
}
