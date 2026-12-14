/**
 * @file frontend/src/components/layout/SiteNav.tsx
 * Public top navigation (landing page).
 */

import Link from "next/link";
import { Brand } from "./Brand";

export function SiteNav() {
  return (
    <nav className="sticky top-0 z-50 border-b border-paper-300/70 bg-paper/80 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3.5">
        <Brand />
        <div className="hidden items-center gap-8 text-sm text-ink-500 md:flex">
          <a href="#features" className="hover:text-ink">Features</a>
          <a href="#how" className="hover:text-ink">How it works</a>
          <a href="#reports" className="hover:text-ink">Reports</a>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/auth/login" className="btn-ghost px-4 py-2">Sign in</Link>
          <Link href="/auth/register" className="btn-primary px-4 py-2">Get started</Link>
        </div>
      </div>
    </nav>
  );
}
