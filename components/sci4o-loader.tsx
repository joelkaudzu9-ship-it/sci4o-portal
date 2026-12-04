import Image from "next/image";

type Sci4OLoaderProps = { label?: string; compact?: boolean };

export default function Sci4OLoader({ label = "Preparing your workspace…", compact = false }: Sci4OLoaderProps) {
  return (
    <div className={`sci4o-loader-wrap${compact ? " is-compact" : ""}`} role="status" aria-live="polite">
      <div className="sci4o-loader-brand">
        <span className="flex h-12 w-16 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-[#E8EDF5] bg-white shadow-sm">
          <Image src="/sci4o-logo.png" alt="" width={88} height={58} priority className="h-11 w-[60px] object-contain" />
        </span>
        <span><strong>SCI4O Connect</strong><small>KUHeS Science for All</small></span>
      </div>
      <div className="sci4o-loader" aria-hidden="true" />
      <p className="sci4o-loader-label">{label}</p>
    </div>
  );
}
