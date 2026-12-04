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
      className={`shrink-0 rounded-[26%] border border-white/15 object-cover shadow-lg shadow-violet-950/40 ${className}`}
      style={{ width: size, height: size }}
    />
  );
}

export function BrandLink({ size = 36, href = "/", subtitle }: { size?: number; href?: string; subtitle?: string }) {
  return (
    <Link href={href} className="flex min-w-0 items-center gap-3">
      <Logo size={size} />
      <span className="min-w-0">
        <span className="block truncate font-display text-lg font-extrabold tracking-tight text-white">{APP_NAME}</span>
        {subtitle ? <span className="block truncate text-[10px] font-bold uppercase tracking-[0.22em] text-cyan-300">{subtitle}</span> : null}
      </span>
    </Link>
  );
}

/** Slowly drifting aurora light behind every page. */
export function Aurora() {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#0B1020]">
      <div className="absolute inset-0 bg-gradient-to-b from-[#160F3A] via-[#0B1020] to-[#06172A]" />
      <div className="animate-aurora absolute -right-32 -top-40 h-[520px] w-[520px] rounded-full bg-violet-600/20 blur-3xl" />
      <div className="animate-aurora-slow absolute -bottom-48 -left-40 h-[560px] w-[560px] rounded-full bg-cyan-500/10 blur-3xl" />
      <div className="animate-aurora absolute left-[30%] top-[35%] h-[360px] w-[360px] rounded-full bg-pink-500/[0.07] blur-3xl" style={{ animationDelay: "-6s" }} />
      <div className="absolute inset-0 opacity-[0.35]" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(255,255,255,0.05) 1px, transparent 0)", backgroundSize: "36px 36px" }} />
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
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-[#0B1020]/75 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 md:px-6">
        <BrandLink href="/dashboard" size={34} />
        <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
          {items.map((item) => {
            const active = pathname === item.href || (item.href !== "/dashboard" && pathname.startsWith(item.href));
            return (
              <Link key={item.href} href={item.href} className={`rounded-xl px-3.5 py-2 text-sm font-semibold transition ${active ? "bg-violet-500/15 text-white" : "text-slate-400 hover:bg-white/5 hover:text-white"}`}>
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/interview/setup" className="btn-primary hidden px-4 py-2 text-sm sm:inline-flex">Start session</Link>
          <div className="relative">
            <button type="button" onClick={() => setOpen((v) => !v)} aria-label="Account menu" className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-gradient text-sm font-bold text-white ring-2 ring-white/10">
              {user?.name?.[0]?.toUpperCase() ?? "S"}
            </button>
            {open ? (
              <div className="absolute right-0 mt-2 w-56 overflow-hidden rounded-2xl border border-white/10 bg-[#131A2E] p-1.5 shadow-2xl" onMouseLeave={() => setOpen(false)}>
                <p className="truncate px-3 pb-2 pt-1.5 text-xs text-slate-400">{user?.email}</p>
                {items.map((item) => <Link key={item.href} href={item.href} onClick={() => setOpen(false)} className="block rounded-xl px-3 py-2 text-sm text-slate-200 hover:bg-white/5 md:hidden">{item.label}</Link>)}
                <button type="button" onClick={() => void logout()} className="block w-full rounded-xl px-3 py-2 text-left text-sm text-rose-300 hover:bg-rose-500/10">Sign out</button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
}
