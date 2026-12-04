/**
 * @file frontend/src/app/layout.tsx
 * Root layout – animated aurora backdrop + AuthProvider.
 */

import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Aurora } from "@/components/brand/Brand";
import { AuthProvider } from "@/contexts/AuthContext";
import "./globals.css";

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "AI Mentor Studio";

export const metadata: Metadata = {
  title: { default: appName, template: `%s | ${appName}` },
  description: "Practice live voice interviews and mentor classes with Bharath and Bhargavi, your AI mentors.",
  icons: { icon: "/logo.png", apple: "/logo.png" },
};

export const viewport: Viewport = {
  themeColor: "#0B1020",
};

// Import ReactNode from "react" (not the global namespace) so it resolves to
// the frontend's own React 18 types rather than the hoisted React 19 types.
export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0B1020] text-[#EEF2FF]">
        <Aurora />
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
