"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { toJpeg, toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import {
  ArrowLeft,
  CheckCircle2,
  Download,
  Image as ImageIcon,
  LoaderCircle,
  Microscope,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import BackButton from "@/components/back-button";
import Sci4OLoader from "@/components/sci4o-loader";

/**
 * The card is always laid out at this fixed design size, on every device.
 * It is then visually scaled (transform) to fit the screen, so nothing
 * ever reflows. Exports capture the card at this exact size too.
 */
const CARD_W = 900;
const CARD_H = 567; // 900 / 1.586 (CR80 ratio)

/**
 * Yields to the browser so it can repaint (spinner, button state) before the
 * next heavy step blocks the main thread.
 */
const paint = () =>
  new Promise<void>((resolve) =>
    requestAnimationFrame(() => setTimeout(resolve, 30))
  );

type CardData = {
  fullName: string;
  memberNumber: string;
  programme: string;
  academicYear: string;
  termName: string;
  startsOn: string;
  endsOn: string;
  qrToken: string;
  photoUrl: string | null;
  issuedAt: string;
};

function formatDate(value: string) {
  return new Date(`${value}T00:00:00`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function BackField({
  label,
  value,
  status = false,
}: {
  label: string;
  value: string;
  status?: boolean;
}) {
  return (
    <div className="grid grid-cols-[30%_1fr] items-center gap-2 text-[16px] leading-tight">
      <span className="font-medium text-[#10265C]">{label}</span>
      <span className="min-w-0 break-words font-bold text-[#10265C]">
        {status ? (
          <span className="inline-flex rounded-full bg-[#159B50] px-3 py-1 text-white">
            {value}
          </span>
        ) : (
          value
        )}
      </span>
    </div>
  );
}

/**
 * Wraps a fixed-size card and scales it down to fit the available width.
 * The layout inside is always CARD_W x CARD_H, so it can never overlap.
 */
function ScaledCard({ children }: { children: ReactNode }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;

    const update = () => setScale(Math.min(1, el.clientWidth / CARD_W));
    update();

    const observer = new ResizeObserver(update);
    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  const s = scale ?? 1;

  return (
    <div
      ref={wrapRef}
      className="w-full max-w-[900px]"
      style={{ visibility: scale === null ? "hidden" : "visible" }}
    >
      <div
        className="card-scale-box relative mx-auto"
        style={{ width: CARD_W * s, height: CARD_H * s }}
      >
        <div
          className="card-scale-inner absolute left-0 top-0 overflow-hidden rounded-[22px] shadow-[0_16px_45px_rgba(16,38,92,0.16)]"
          style={{
            width: CARD_W,
            height: CARD_H,
            transform: `scale(${s})`,
            transformOrigin: "top left",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export default function MembershipCardPage() {
  const router = useRouter();
  const [card, setCard] = useState<CardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [origin, setOrigin] = useState("");
  const [exporting, setExporting] = useState("");
  const [exportError, setExportError] = useState("");

  const frontRef = useRef<HTMLElement>(null);
  const backRef = useRef<HTMLElement>(null);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- client-only origin is only known after mount
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    let mounted = true;

    async function loadCard() {
      const supabase = createClient();

      try {
        const {
          data: { user },
          error: authError,
        } = await supabase.auth.getUser();

        if (authError || !user) {
          router.replace("/login");
          return;
        }

        const { data: member, error: memberError } = await supabase
          .from("members")
          .select("id, member_number, qr_token")
          .eq("user_id", user.id)
          .maybeSingle();

        if (memberError) throw memberError;

        if (!member?.member_number || !member.qr_token) {
          throw new Error(
            "Your permanent SCI4O membership identity or QR token has not been issued yet."
          );
        }

        const { data: membership, error: membershipError } = await supabase
          .from("memberships")
          .select("id, status, term_id")
          .eq("member_id", member.id)
          .eq("status", "active")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (membershipError) throw membershipError;

        if (!membership) {
          throw new Error(
            "There is no approved annual membership associated with your account."
          );
        }

        const [
          { data: term, error: termError },
          { data: membershipCard, error: cardError },
        ] = await Promise.all([
          supabase
            .from("membership_terms")
            .select("name, starts_on, ends_on")
            .eq("id", membership.term_id)
            .maybeSingle(),

          supabase
            .from("membership_cards")
            .select(
              "issued_at, full_name_snapshot, student_number_snapshot, programme_snapshot, academic_year_snapshot, member_number_snapshot, avatar_snapshot_path"
            )
            .eq("membership_id", membership.id)
            .is("revoked_at", null)
            .order("issued_at", { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);

        if (termError) throw termError;
        if (cardError) throw cardError;

        if (!term) {
          throw new Error("Your membership term could not be found. Please contact SCI4O administration.");
        }

        // Older versions could create a card without an ID photograph. Treat
        // those records as awaiting photo completion so the member can receive
        // a proper photo-backed card; the issuance RPC will supersede the old
        // empty-photo card safely.
        if (!membershipCard || !membershipCard.avatar_snapshot_path) {
          window.location.replace("/dashboard/id-photo");
          return;
        }

        // New cards carry an immutable identity snapshot. Do not silently use
        // the live profile for older cards, because that could display details
        // that were not present when the card was issued.
        if (
          !membershipCard.full_name_snapshot ||
          !membershipCard.programme_snapshot ||
          !membershipCard.academic_year_snapshot ||
          !membershipCard.member_number_snapshot
        ) {
          throw new Error(
            "This card was issued before identity snapshots were introduced. " +
              "Please contact SCI4O administration to have the card reissued."
          );
        }

        let photoUrl: string | null = null;

        if (membershipCard.avatar_snapshot_path) {
          const { data: photo, error: photoError } = await supabase.storage
            .from("member-card-snapshots")
            .createSignedUrl(membershipCard.avatar_snapshot_path, 3600);

          if (photoError) {
            console.error("Card snapshot photograph could not be loaded:", photoError);
          }

          photoUrl = photo?.signedUrl || null;
        }

        if (!mounted) return;

        setCard({
          fullName: membershipCard.full_name_snapshot,
          memberNumber: membershipCard.member_number_snapshot,
          programme: membershipCard.programme_snapshot,
          academicYear: membershipCard.academic_year_snapshot,
          termName: term.name,
          startsOn: term.starts_on,
          endsOn: term.ends_on,
          qrToken: member.qr_token,
          photoUrl,
          issuedAt: membershipCard.issued_at,
        });
      } catch (err) {
        console.error("Membership card loading failed:", err);

        if (mounted) {
          setError(
            err instanceof Error
              ? err.message
              : "We could not load your membership card."
          );
        }
      } finally {
        if (mounted) setLoading(false);
      }
    }

    loadCard();

    return () => {
      mounted = false;
    };
  }, [router]);

  const verificationUrl =
    card && origin ? `${origin}/verify/${card.qrToken}` : "";

  async function captureCard(
    side: "front" | "back",
    format: "png" | "jpeg" = "png"
  ) {
    const element = side === "front" ? frontRef.current : backRef.current;

    if (!element) {
      throw new Error("The card could not be found.");
    }

    await document.fonts.ready;

    const images = Array.from(element.querySelectorAll("img"));

    await Promise.all(
      images.map(async (img) => {
        if (img.complete && img.naturalWidth > 0) return;

        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error("A card image failed to load."));
        });
      })
    );

    // The element is always CARD_W x CARD_H (the scaling happens on a parent
    // wrapper), so the capture is identical on phones and desktops.
    const options = {
      // PDF: 2x is ~530 dpi at card size, far more than print needs.
      // Single PNG saves keep 3x for maximum sharpness.
      pixelRatio: format === "jpeg" ? 2 : 3,
      cacheBust: true,
      width: CARD_W,
      height: CARD_H,
      backgroundColor: "#F5F8FF",
      style: { transform: "none", margin: "0" },
    };

    return format === "jpeg"
      ? toJpeg(element, { ...options, quality: 0.92 })
      : toPng(element, options);
  }

  async function downloadImage(side: "front" | "back") {
    if (!card) return;

    setExporting(side);
    setExportError("");

    try {
      await paint(); // let the spinner show before the heavy work starts
      const dataUrl = await captureCard(side);

      const link = document.createElement("a");
      link.download = `KUHeS-SCI4O-${card.memberNumber}-${side}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error("PNG export failed:", err);
      setExportError(
        err instanceof Error
          ? err.message
          : "The image could not be generated. Please try again."
      );
    } finally {
      setExporting("");
    }
  }

  async function downloadPDF() {
    if (!card) return;

    setExporting("pdf");
    setExportError("");

    try {
      await paint(); // let the spinner show before the heavy work starts
      const frontImage = await captureCard("front", "jpeg");
      await paint(); // repaint between the two captures
      const backImage = await captureCard("back", "jpeg");
      await paint();

      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "mm",
        format: [85.6, 54],
        compress: true,
      });

      pdf.addImage(frontImage, "JPEG", 0, 0, 85.6, 54);
      pdf.addPage([85.6, 54], "landscape");
      pdf.addImage(backImage, "JPEG", 0, 0, 85.6, 54);

      pdf.save(`KUHeS-SCI4O-${card.memberNumber}-membership-card.pdf`);
    } catch (err) {
      console.error("PDF export failed:", err);
      setExportError(
        err instanceof Error
          ? err.message
          : "The PDF could not be generated. Please try again."
      );
    } finally {
      setExporting("");
    }
  }

  if (loading) {
    return (
      <main className="page-loading flex min-h-screen items-center justify-center bg-[#F5F7FA]">
        <Sci4OLoader label="Preparing your digital membership card…" />
      </main>
    );
  }

  if (error || !card) {
    return (
      <main className="min-h-screen bg-[#F5F7FA] px-5 py-12">
        <div className="mx-auto max-w-xl rounded-xl border border-[#E5EAF0] bg-white p-7 shadow-sm">
          <ShieldCheck className="mb-4 text-[#D92735]" size={30} />
          <h1 className="text-xl font-bold text-[#10265C]">
            Membership card unavailable
          </h1>
          <p className="mt-2 text-sm leading-6 text-[#64748B]">{error}</p>
          <Link
            href="/dashboard"
            className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-[#2458A6]"
          >
            <ArrowLeft size={16} /> Return to dashboard
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F3F5F9] text-[#10265C]">
      {/* Print rules: cards print at one fixed size on every device */}
      <style>{`
        @media print {
          .no-print { display: none !important; }
          html, body, main {
            background: #fff !important;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .card-scale-box {
            width: 675px !important;   /* 900 x 0.75 */
            height: 425px !important;  /* 567 x 0.75 */
            break-inside: avoid;
            page-break-inside: avoid;
          }
          .card-scale-inner {
            transform: scale(0.75) !important;
            box-shadow: none !important;
          }
        }
      `}</style>

      <header className="no-print sticky top-0 z-30 border-b border-[#E4E9F0] bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-[68px] max-w-7xl items-center justify-between px-5 sm:px-8">
          <BackButton fallback="/dashboard" label="Dashboard" />

          <button
            onClick={downloadPDF}
            disabled={exporting !== ""}
            className="inline-flex items-center gap-2 rounded-lg bg-[#10265C] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#193B7B] disabled:opacity-60"
          >
            {exporting === "pdf" ? (
              <LoaderCircle size={16} className="animate-spin" />
            ) : (
              <Download size={16} />
            )}
            {exporting === "pdf" ? "Generating PDF..." : "Download PDF"}
          </button>
        </div>
      </header>

      <div className="no-print mx-auto max-w-6xl px-5 pb-5 pt-9 sm:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.17em] text-[#718096]">
          Member identification
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-[#10265C]">
          Your membership card
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#718096]">
          Your official KUHeS Science for All membership identification.
          Present the card when required, or let someone scan its QR code to
          verify your membership.
        </p>
      </div>

      <section className="mx-auto flex max-w-6xl flex-col items-center gap-8 px-4 pb-12 pt-5 sm:px-8">
        {!card.photoUrl && (
          <div className="no-print w-full max-w-[900px] rounded-lg border border-[#E8DDBA] bg-[#FFFAEC] px-4 py-3 text-sm leading-6 text-[#765B20]">
            This issued card has no available photograph. Please contact SCI4O
            administration if a photograph needs to be added or restored.
          </div>
        )}

        {/* FRONT */}
        <ScaledCard>
          <article
            ref={frontRef}
            className="membership-card card-front relative isolate h-full w-full overflow-hidden rounded-[22px] border border-[#D5DCE8] bg-[#F5F8FF]"
          >
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_70%_50%,rgba(174,205,243,0.42),transparent_50%),linear-gradient(120deg,#fff_0%,#f3f7ff_60%,#e9f1ff_100%)]" />

            <div className="absolute -right-16 -top-28 h-[280px] w-[280px] rounded-full border-[20px] border-[#D92735]/95" />
            <div className="absolute -right-12 -top-24 h-[280px] w-[280px] rounded-full border-[10px] border-white" />
            <div className="absolute -right-10 -top-20 h-[280px] w-[280px] rounded-full border-[6px] border-[#178A4A]" />

            <div className="absolute inset-x-0 bottom-0 h-[13%] bg-[#10265C]" />
            <div className="absolute bottom-[12%] right-0 h-[3%] w-[38%] -skew-x-[35deg] bg-[#D92735]" />
            <div className="absolute bottom-[9%] right-0 h-[2%] w-[38%] -skew-x-[35deg] bg-white" />
            <div className="absolute bottom-[6%] right-0 h-[2%] w-[38%] -skew-x-[35deg] bg-[#178A4A]" />

            <div className="relative z-10 flex h-full flex-col p-[3.4%]">
              <div className="flex h-[35%] items-center gap-[2.5%]">
                <div className="flex h-full w-[22%] flex-col items-center justify-center border-r-2 border-[#10265C] pr-[2%]">
                  <div className="flex h-[70%] w-full items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src="/sci4o-logo.png"
                      alt="KUHeS Science for All logo"
                      crossOrigin="anonymous"
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <span className="mt-1 text-[14px] font-black tracking-[0.2em] text-[#10265C]">
                    KUHeS SCI4O
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <h2 className="text-[70px] font-black leading-[0.9] tracking-[-0.06em] text-[#10265C]">
                    SCI4O
                  </h2>
                  <p className="mt-1 text-[23px] font-extrabold uppercase tracking-tight text-[#10265C]">
                    Membership Identification
                  </p>
                  <p className="mt-1 text-[19px] font-semibold italic text-[#10265C]">
                    Science is for everyone.
                  </p>
                  <div className="mt-1 h-[3px] w-[36%] rotate-[-3deg] rounded-full bg-[#D92735]" />
                </div>
              </div>

              <div className="flex min-h-0 flex-1 items-center gap-[3%] pb-[5%]">
                <div className="h-[91%] w-[23%] shrink-0 overflow-hidden rounded-[12px] border-[3px] border-[#10265C] bg-white">
                  {card.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={card.photoUrl}
                      alt={`${card.fullName} member photograph`}
                      crossOrigin="anonymous"
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-[#9AA9BD]">
                      <UserRound className="h-[38%] w-[38%]" />
                      <span className="text-[11px] font-semibold">PHOTO</span>
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-[38px] font-extrabold leading-tight text-[#10265C]">
                    {card.fullName}
                  </h3>
                  <p className="mt-1 truncate text-[25px] font-semibold text-[#10265C]">
                    {card.programme}
                  </p>
                  <p className="text-[22px] font-medium text-[#10265C]">
                    {card.academicYear}
                  </p>

                  <div className="mt-[3%] inline-flex max-w-full items-center rounded-lg bg-[#10265C] px-[4%] py-[1.5%]">
                    <span className="truncate text-[23px] font-extrabold tracking-wide text-white">
                      {card.memberNumber}
                    </span>
                  </div>

                  <div className="mt-[2%] flex">
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-[#159B50] px-3 py-1 text-[17px] font-extrabold uppercase tracking-wide text-white">
                      <CheckCircle2 size={18} />
                      Approved
                    </div>
                  </div>
                </div>

                <div className="flex w-[20%] shrink-0 flex-col items-center justify-center">
                  <div className="w-full rounded-xl border-[5px] border-white bg-white p-1 shadow-md">
                    {verificationUrl && (
                      <QRCodeSVG
                        value={verificationUrl}
                        size={220}
                        level="H"
                        includeMargin
                        className="block h-auto w-full"
                        fgColor="#101828"
                        bgColor="#FFFFFF"
                      />
                    )}
                  </div>
                  <p className="mt-2 text-center text-[17px] font-semibold italic leading-tight text-[#10265C]">
                    Scan to verify
                    <br />
                    membership
                  </p>
                </div>
              </div>

              <div className="absolute bottom-[1.5%] left-[5%] z-20 text-[21px] font-bold tracking-wide text-white">
                KUHeS SCI4O <span className="mx-1">·</span> MEMBERSHIP CARD
              </div>
            </div>
          </article>
        </ScaledCard>

        {/* BACK */}
        <ScaledCard>
          <article
            ref={backRef}
            className="membership-card card-back relative isolate h-full w-full overflow-hidden rounded-[22px] border border-[#D5DCE8] bg-[#F5F8FF]"
          >
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_85%_65%,rgba(174,205,243,0.45),transparent_45%),linear-gradient(120deg,#fff_0%,#f4f7ff_100%)]" />

            <div className="absolute inset-x-0 top-0 h-[29%] bg-[#10265C]" />
            <div className="absolute right-0 top-[26%] h-[4%] w-[40%] -skew-x-[35deg] bg-[#D92735]" />
            <div className="absolute right-0 top-[30%] h-[2%] w-[40%] -skew-x-[35deg] bg-white" />
            <div className="absolute right-0 top-[32%] h-[2%] w-[40%] -skew-x-[35deg] bg-[#178A4A]" />

            <div className="absolute bottom-0 left-0 h-[13%] w-full bg-[#10265C]" />
            <div className="absolute bottom-[12%] left-0 h-[3%] w-[35%] -skew-x-[35deg] bg-[#D92735]" />
            <div className="absolute bottom-[9%] left-0 h-[2%] w-[35%] -skew-x-[35deg] bg-white" />
            <div className="absolute bottom-[6%] left-0 h-[2%] w-[35%] -skew-x-[35deg] bg-[#178A4A]" />

            <div className="relative z-10 flex h-full flex-col">
              <div className="flex h-[29%] items-center justify-between gap-4 px-[5%] pb-[1%] text-white">
                <div>
                  <h2 className="text-[60px] font-black leading-none tracking-[-0.05em]">
                    SCI4O
                  </h2>
                  <p className="text-[20px] font-semibold italic">
                    Membership Verification
                  </p>
                </div>
                <div className="h-[65%] w-px bg-white/80" />
                <p className="max-w-[55%] text-right text-[20px] font-semibold italic leading-snug text-white">
                  “Science is for everyone.”
                </p>
              </div>

              <div className="grid min-h-0 flex-1 grid-cols-[1.15fr_0.85fr] gap-[5%] px-[5%] pb-[11%] pt-[2%]">
                <div className="grid grid-rows-7 gap-y-1">
                  <BackField label="Member ID" value={card.memberNumber} />
                  <BackField label="Name" value={card.fullName} />
                  <BackField label="Programme" value={card.programme} />
                  <BackField label="Year" value={card.academicYear} />
                  <BackField label="Status" value="Approved" status />
                  <BackField
                    label="Valid until"
                    value={formatDate(card.endsOn)}
                  />
                  <BackField label="Membership year" value={card.termName} />
                </div>

                <div className="relative flex min-w-0 flex-col border-l border-[#AAB9D0] pl-[8%] pt-5">
                  <div className="flex items-center gap-2">
                    <h3 className="text-[22px] font-extrabold text-[#10265C]">
                      About SCI4O
                    </h3>
                    <Microscope className="h-5 w-5 shrink-0 text-[#5273A5]" />
                  </div>

                  <p className="mt-2 text-[14px] leading-[1.4] text-[#34445C]">
                    KUHeS Science for All is the KUHeS branch of the Science
                    for All initiative, founded by Associate Professor
                    Kondwani Jambo. It promotes scientific curiosity,
                    research, innovation and opportunities for the next
                    generation of scientists.
                  </p>

                  <div className="mt-auto">
                    <p className="text-[17px] font-bold text-[#10265C]">
                      KUHeS Science for All
                    </p>
                    <p className="mt-1 text-[11px] text-[#718096]">
                      Issued {formatDate(card.issuedAt.slice(0, 10))}
                    </p>
                  </div>
                </div>
              </div>

              <div className="absolute bottom-[2%] left-0 z-20 flex w-full items-center justify-center text-[17px] font-bold tracking-wide text-white">
                KUHeS Science for All <span className="mx-2">·</span> SCI4O
              </div>
            </div>
          </article>
        </ScaledCard>

        {/* DOWNLOAD CONTROLS */}
        <div className="no-print w-full max-w-[900px] rounded-xl border border-[#E5EAF0] bg-white p-5">
          <h2 className="font-semibold text-[#10265C]">
            Save your membership card
          </h2>
          <p className="mt-1 text-sm leading-6 text-[#718096]">
            Download a properly sized two-sided PDF or save either side as a
            high-resolution PNG image.
          </p>

          <button
            onClick={downloadPDF}
            disabled={exporting !== ""}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#10265C] px-4 py-3 text-sm font-semibold text-white transition hover:bg-[#193B7B] disabled:opacity-60"
          >
            {exporting === "pdf" ? (
              <LoaderCircle size={17} className="animate-spin" />
            ) : (
              <Download size={17} />
            )}
            {exporting === "pdf"
              ? "Generating PDF..."
              : "Download membership card (PDF)"}
          </button>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <button
              onClick={() => downloadImage("front")}
              disabled={exporting !== ""}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D8E0EB] px-4 py-3 text-sm font-semibold text-[#10265C] transition hover:bg-[#F5F7FA] disabled:opacity-60"
            >
              {exporting === "front" ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <ImageIcon size={17} />
              )}
              Save front as PNG
            </button>

            <button
              onClick={() => downloadImage("back")}
              disabled={exporting !== ""}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D8E0EB] px-4 py-3 text-sm font-semibold text-[#10265C] transition hover:bg-[#F5F7FA] disabled:opacity-60"
            >
              {exporting === "back" ? (
                <LoaderCircle size={17} className="animate-spin" />
              ) : (
                <ImageIcon size={17} />
              )}
              Save back as PNG
            </button>
          </div>

          {exportError && (
            <p className="mt-3 text-sm text-[#B42318]">{exportError}</p>
          )}

          <div className="mt-4 rounded-lg bg-[#F5F7FA] p-3 text-xs leading-5 text-[#64748B]">
            <strong className="text-[#10265C]">Printing guidance:</strong>{" "}
            The PDF contains two pages at CR80 card size (85.6 × 54 mm).
            Print at actual size / 100% scale. For a double-sided physical
            card, use duplex printing and check the flip-edge setting.
          </div>
        </div>
      </section>
    </main>
  );
}
