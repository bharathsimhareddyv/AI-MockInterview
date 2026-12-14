/**
 * @file frontend/src/app/layout.tsx
 * Root layout – wraps the whole app in AuthProvider.
 */

import type { Metadata } from "next";
import { AuthProvider } from "@/contexts/AuthContext";
import "./globals.css";

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "AI Interview with Bharath";

export const metadata: Metadata = {
  title: { default: appName, template: `%s | ${appName}` },
  description: "Practice live voice interviews with Bharath, your AI-powered mentor.",
  icons: { icon: "/favicon.ico" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-paper text-ink">
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
