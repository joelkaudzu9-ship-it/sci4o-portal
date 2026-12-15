"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

const links = [
  { href: "#how-it-works", label: "How it works" },
  { href: "#benefits", label: "Benefits" },
  { href: "#faq", label: "FAQ" },
];

/** Mobile navigation that closes after a link is tapped, on Escape, or outside tap. */
export default function HomeMenu() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    const onPointer = (event: PointerEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const close = () => setOpen(false);

  return (
    <details
      ref={ref}
      className="portal-mobile-menu"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary aria-label={open ? "Close menu" : "Open menu"}>
        {open ? <X size={27} strokeWidth={2} /> : <Menu size={29} strokeWidth={2} />}
      </summary>
      <nav aria-label="Main">
        {links.map((link) => (
          <a key={link.href} href={link.href} onClick={close}>
            {link.label}
          </a>
        ))}
        <Link href="/login" onClick={close}>
          Sign in
        </Link>
        <Link href="/register" onClick={close} className="portal-menu-cta">
          Become a member
        </Link>
        <a
          href="https://www.mlw.mw/science-for-all/"
          target="_blank"
          rel="noopener noreferrer"
          onClick={close}
        >
          About Science for All
        </a>
      </nav>
    </details>
  );
}
