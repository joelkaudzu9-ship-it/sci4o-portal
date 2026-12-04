
"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  Lock,
  LoaderCircle,
  Trash2,
  Upload,
  UserRound,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useToast } from "@/components/toast-provider";

type Props = {
  userId: string;
  initialPath: string | null;
  /** True while an active membership term locks the profile photograph. */
  locked?: boolean;
};

const MAX_FILE_SIZE = 3 * 1024 * 1024;

function getFriendlyError(err: unknown, fallback: string) {
  const rawMessage =
    err &&
    typeof err === "object" &&
    "message" in err &&
    typeof err.message === "string"
      ? err.message
      : err instanceof Error
        ? err.message
        : "";

  if (
    rawMessage.toLowerCase().includes("locked") ||
    rawMessage.toLowerCase().includes("identity details")
  ) {
    return "Your membership photograph is locked for the current term. Contact SCI4O administration if it needs to be corrected.";
  }

  return rawMessage || fallback;
}

export default function ProfilePhotoUpload({
  userId,
  initialPath,
  locked = false,
}: Props) {
  const supabase = useMemo(() => createClient(), []);
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);

  const [photoPath, setPhotoPath] = useState(initialPath);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadPhoto() {
      if (!photoPath) {
        setPhotoUrl(null);
        return;
      }

      const { data, error: urlError } = await supabase.storage
        .from("member-photos")
        .createSignedUrl(photoPath, 3600);

      if (!active) return;

      if (urlError) {
        console.error("Profile photo URL failed:", urlError);
        setPhotoUrl(null);
        return;
      }

      setPhotoUrl(data.signedUrl);
    }

    loadPhoto();

    return () => {
      active = false;
    };
  }, [photoPath, supabase]);

  async function uploadPhoto(file: File) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast({
        kind: "error",
        title: "Unsupported image",
        description: "Choose a JPG, PNG or WEBP image.",
      });
      return;
    }

    if (file.size > MAX_FILE_SIZE) {
      toast({
        kind: "error",
        title: "Image is too large",
        description: "Choose an image that is 3 MB or smaller.",
      });
      return;
    }

    setBusy(true);

    let newPath: string | null = null;

    try {
      const extension =
        file.type === "image/jpeg"
          ? "jpg"
          : file.type === "image/png"
            ? "png"
            : "webp";

      newPath = `${userId}/${crypto.randomUUID()}.${extension}`;

      const { error: uploadError } = await supabase.storage
        .from("member-photos")
        .upload(newPath, file, {
          contentType: file.type,
          cacheControl: "3600",
          upsert: false,
        });

      if (uploadError) throw uploadError;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_path: newPath })
        .eq("id", userId);

      if (updateError) throw updateError;

      const previousPath = photoPath;

      setPhotoPath(newPath);

      toast({
        kind: "success",
        title: "Photo updated",
        description: "Your profile photograph has been saved.",
      });

      if (previousPath) {
        const { error: removeError } = await supabase.storage
          .from("member-photos")
          .remove([previousPath]);

        if (removeError) {
          console.error("Old profile photo cleanup failed:", removeError);
        }
      }
    } catch (err) {
      console.error("Profile photo upload failed:", err);

      // Clean up the newly uploaded file if the profile update was rejected.
      if (newPath) {
        const { error: cleanupError } = await supabase.storage
          .from("member-photos")
          .remove([newPath]);

        if (cleanupError) {
          console.error("Failed to clean up rejected photo upload:", cleanupError);
        }
      }

      toast({
        kind: "error",
        title: "Photo upload failed",
        description: getFriendlyError(
          err,
          "We could not upload your photograph."
        ),
      });
    } finally {
      setBusy(false);

      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  }

  async function removePhoto() {
    if (!photoPath) return;

    setBusy(true);

    try {
      const oldPath = photoPath;

      const { error: updateError } = await supabase
        .from("profiles")
        .update({ avatar_path: null })
        .eq("id", userId);

      if (updateError) throw updateError;

      setPhotoPath(null);
      setPhotoUrl(null);

      toast({
        kind: "success",
        title: "Photo removed",
        description: "Your profile photograph has been removed.",
      });

      const { error: removeError } = await supabase.storage
        .from("member-photos")
        .remove([oldPath]);

      if (removeError) {
        console.error("Photo storage cleanup failed:", removeError);
      }
    } catch (err) {
      console.error("Profile photo removal failed:", err);

      toast({
        kind: "error",
        title: "Could not remove photo",
        description: getFriendlyError(
          err,
          "We could not remove your photograph."
        ),
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-white/90 bg-white/95 p-5 shadow-[0_14px_40px_rgba(16,38,92,0.06)] backdrop-blur sm:p-6">
      <div className="mb-5">
        <div className="mb-1 inline-flex items-center gap-2 rounded-full bg-[#EDF3FC] px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-[0.15em] text-[#31558F]">
          Member identity
        </div>

        <h2 className="mt-2 font-bold text-[#10265C]">
          Profile photograph
        </h2>

        <p className="mt-1 text-sm leading-6 text-[#718096]">
          {locked
            ? "This photograph appears on your issued SCI4O membership card and is locked for this membership year."
            : "Upload a clear, recent photograph. It will appear on your official SCI4O membership card. Once your membership is active it stays fixed for the membership year."}
        </p>
      </div>

      <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="relative flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-4 border-white bg-gradient-to-br from-[#EDF3FC] to-[#F8FAFD] shadow-[0_8px_24px_rgba(16,38,92,0.12)] ring-1 ring-[#DCE4EF]">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={photoUrl}
              alt="Your profile photograph"
              className="h-full w-full object-cover object-top"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-[#9AA9BD]">
              <UserRound size={42} strokeWidth={1.4} />
              <span className="text-[10px] font-semibold uppercase tracking-wider">
                No photo
              </span>
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1">
          {locked ? (
            <p className="flex items-start gap-2 rounded-xl bg-[#F0F4FA] p-3 text-xs leading-5 text-[#46587A]">
              <Lock size={15} className="mt-0.5 shrink-0" />
              Locked until the next membership period. Contact an administrator if
              your photograph needs correcting.
            </p>
          ) : (
            <>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#10265C] px-4 py-2.5 text-sm font-bold text-white shadow-[0_6px_16px_rgba(16,38,92,0.18)] transition duration-200 hover:-translate-y-0.5 hover:bg-[#193B7B] hover:shadow-[0_10px_22px_rgba(16,38,92,0.22)] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busy ? (
                <LoaderCircle className="animate-spin" size={16} />
              ) : photoPath ? (
                <Camera size={16} />
              ) : (
                <Upload size={16} />
              )}

              {photoPath ? "Change photograph" : "Upload photograph"}
            </button>

            {photoPath && (
              <button
                type="button"
                disabled={busy}
                onClick={removePhoto}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#E5EAF0] bg-white px-4 py-2.5 text-sm font-semibold text-[#64748B] transition hover:border-[#E7C8C8] hover:bg-[#FFF8F8] hover:text-[#B42318] disabled:opacity-60"
              >
                <Trash2 size={15} />
                Remove
              </button>
            )}
          </div>

          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) uploadPhoto(file);
            }}
          />

          <p className="mt-3 text-xs leading-5 text-[#8491A5]">
            JPG, PNG or WEBP · Maximum 3 MB. A clear, front-facing portrait
            works best.
          </p>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
