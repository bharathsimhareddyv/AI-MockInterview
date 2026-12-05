import type { Metadata } from "next";
import type { ReactNode } from "react";

// Not linked anywhere in the app and kept out of search engines.
export const metadata: Metadata = {
  title: "Admin recovery",
  robots: { index: false, follow: false, nocache: true },
};

export default function RecoveryLayout({ children }: { children: ReactNode }) {
  return children;
}
