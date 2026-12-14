"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";

export const APP_NAME = "AI Mentor Studio";

/** The app logo (same image as the mobile launcher icon), used everywhere. */
export function Logo({ size = 40, className = "" }: { size?: number; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/logo.png"
      alt={APP_NAME}
      width={size}
      height={size}
      className={`shrink-0 rounded-[26%] border border-line object-cover ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

export function BrandLink({ size = 36, href = "/", subtitle }: { size?: number; href?: string; subtitle?: string }) {
  return (
    <Link href={href} className="flex min-w-0 items-center gap-3">
      <Logo size={size} />
      <span className="min-w-0">
        <span className="block truncate font-jakarta text-lg font-extrabold tracking-tight text-ink">{APP_NAME}</span>
        {subtitle ? <span className="block truncate text-[10px] font-semibold uppercase tracking-[0.22em] text-taupe">{subtitle}</span> : null}
      </span>
    </Link>
  );
}

/** Quiet Atelier backdrop behind every page: beige canvas with a faint dot grid. */
export function Aurora() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 bg-canvas">
      <div className="absolute inset-0 opacity-[0.5]" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(50,50,50,0.07) 1px, transparent 0)", backgroundSize: "28px 28px" }} />
    </div>
  );
}

const links = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/interview/setup", label: "Practice" },
  { href: "/mentor", label: "Mentor" },
  { href: "/profile", label: "Profile" },
];

/** Top navigation for signed-in pages. */
export function AppNav() {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const items = user?.role === "admin" ? [...links, { href: "/admin", label: "Admin" }] : links;
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-6">
        <BrandLink href="/dashboard" size={34} />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {items.map((item) => {
            const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href} className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition ${active ? "border border-line bg-white text-ink" : "border border-transparent text-taupe hover:bg-ink/[0.05] hover:text-ink"}`}>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/interview/setup" className="btn-primary hidden px-4 py-2 text-sm sm:inline-flex">Start session</Link>
          <div className="relative">
            <button type="button" onClick={() => setOpen((v) => !v)} aria-label="Account menu" className="flex h-10 w-10 items-center justify-center rounded-full bg-stage text-sm font-semibold text-ink ring-1 ring-line">
              {user?.name?.[0]?.toUpperCase() ?? "S"}
            </button>
            {open ? (
              <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-line bg-white p-1.5 shadow-[0_12px_32px_-12px_rgba(50,50,50,0.25)]" onMouseLeave={() => setOpen(false)}>
                <p className="truncate px-3 pb-2 pt-1.5 text-xs text-taupe">{user?.email}</p>
                {items.map((item) => <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2 text-sm text-ink hover:bg-ink/[0.05] md:hidden">{item.label}</Link>)}
                <button type="button" onClick={() => void logout()} className="block w-full rounded-xl px-3 py-2 text-left text-sm text-[#9C3524] hover:bg-[#FBEFEA]">Sign out</button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
