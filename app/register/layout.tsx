import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "Create your account",
  description:
    "Register for SCI4O Connect to apply for your annual KUHeS Science for All membership.",
};

export default function RegisterLayout({ children }: { children: ReactNode }) {
  return children;
}
