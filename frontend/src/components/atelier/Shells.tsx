"use client";

/**
 * Page shells.
 *  - StudentShell: top bar on desktop; compact header + bottom tab bar on mobile.
 *  - AdminShell: fixed sidebar on desktop; top bar + bottom tab bar on mobile,
 *    with the ⌘K command palette and a live system-status pill.
 */
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { AtelierRoot, cx, StatusDot } from "./ui";

const APP_NAME = process.env.NEXT_PUBLIC_APP_NAME ?? "AI Mentor Studio";
const MONOGRAM = APP_NAME.split(/\s+/).filter((word) => /^[A-Za-z]/.test(word)).slice(0, 2).map((word) => word[0].toUpperCase()).join("");

export function Wordmark({ compact = false, href = "/", subtitle }: { compact?: boolean; href?: string; subtitle?: string }) {
  return (
    <Link href={href} className="flex min-w-0 items-center gap-2.5" aria-label={`${APP_NAME} home`}>
      <span className="grid h-8 w-8 shrink-0 place-items-center rounded-[10px] bg-ink font-jakarta text-[12px] font-bold text-canvas">{MONOGRAM}</span>
      {!compact ? (
        <span className="min-w-0 leading-tight">
          <span className="block truncate font-jakarta text-[15px] font-semibold tracking-tight text-ink">{APP_NAME}</span>
          {subtitle ? <span className="block text-[11px] text-taupe">{subtitle}</span> : null}
        </span>
      ) : null}
    </Link>
  );
}

function Initials({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") || "?";
  return <span className="grid shrink-0 place-items-center rounded-full border border-line bg-stage font-jakarta text-xs font-semibold text-ink" style={{ width: size, height: size }}>{initials}</span>;
}
export { Initials };

type Icon = "home" | "play" | "book" | "user" | "grid" | "users" | "file" | "cube" | "chip" | "tag";
export function Glyph({ name, className = "h-[18px] w-[18px]" }: { name: Icon; className?: string }) {
  const paths: Record<Icon, ReactNode> = {
    home: <path d="M3 11 12 4l9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
    play: <><circle cx="12" cy="12" r="9" /><path d="m10 8.5 5 3.5-5 3.5z" /></>,
    book: <path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 5v16M8 7h7" />,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
    grid: <path d="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" />,
    users: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M21.5 20a6.5 6.5 0 0 0-4-6" /></>,
    file: <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6" />,
    cube: <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12 4 7.5M12 12v9" />,
    chip: <><rect x="6" y="6" width="12" height="12" rx="2" /><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" /></>,
    tag: <path d="M3 12V4h8l10 10-8 8zM7.5 7.5h.01" />,
  };
  return <svg aria-hidden viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>;
}

// ─── Student ────────────────────────────────────────────────────────────────

const studentNav: Array<{ href: string; label: string; icon: Icon }> = [
  { href: "/dashboard", label: "Home", icon: "home" },
  { href: "/interview/setup", label: "Practice", icon: "play" },
  { href: "/mentor", label: "Mentor", icon: "book" },
  { href: "/profile", label: "Profile", icon: "user" },
];

export function StudentShell({ active, userName, onSignOut, children }: { active: string; userName: string; onSignOut?: () => void; children: ReactNode }) {
  const [menu, setMenu] = useState(false);
  return (
    <AtelierRoot className="pb-24 md:pb-0">
      <header className="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <Wordmark href="/dashboard" />
          <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
            {studentNav.map((item) => (
              <Link key={item.href} href={item.href} aria-current={active === item.href ? "page" : undefined}
                className={cx("rounded-lg px-3 py-2 text-sm font-medium transition-colors", active === item.href ? "bg-white text-ink ring-1 ring-line" : "text-taupe hover:text-ink")}>{item.label}</Link>
            ))}
          </nav>
          <div className="relative">
            <button type="button" onClick={() => setMenu((value) => !value)} aria-expanded={menu} aria-haspopup="menu" className="flex items-center gap-2 rounded-full p-0.5 pr-2 hover:bg-white">
              <Initials name={userName} />
              <span className="hidden text-sm font-medium sm:inline">{userName.split(" ")[0]}</span>
            </button>
            {menu ? (
              <div role="menu" className="absolute right-0 top-11 w-48 rounded-xl border border-line bg-white p-1 text-sm" onMouseLeave={() => setMenu(false)}>
                <Link role="menuitem" href="/profile" className="block rounded-lg px-3 py-2 hover:bg-canvas">Profile & topics</Link>
                {onSignOut ? <button role="menuitem" type="button" onClick={onSignOut} className="block w-full rounded-lg px-3 py-2 text-left text-[#9C3524] hover:bg-canvas">Sign out</button> : null}
              </div>
            ) : null}
          </div>
        </div>
      </header>
      {children}
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur md:hidden">
        <div className="mx-auto grid max-w-md grid-cols-4 px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5">
          {studentNav.map((item) => (
            <Link key={item.href} href={item.href} aria-current={active === item.href ? "page" : undefined} className={cx("flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium", active === item.href ? "text-ink" : "text-taupe")}>
              <Glyph name={item.icon} className={cx("h-5 w-5", active === item.href && "text-clay")} />{item.label}
            </Link>
          ))}
        </div>
      </nav>
    </AtelierRoot>
  );
}

// ─── Admin ──────────────────────────────────────────────────────────────────

export type AdminSection = "overview" | "students" | "reports" | "fleet" | "providers" | "catalogue";
export const adminSections: Array<{ id: AdminSection; label: string; icon: Icon }> = [
  { id: "overview", label: "Overview", icon: "grid" },
  { id: "students", label: "Students", icon: "users" },
  { id: "reports", label: "Reports", icon: "file" },
  { id: "fleet", label: "Avatar fleet", icon: "cube" },
  { id: "providers", label: "AI providers", icon: "chip" },
  { id: "catalogue", label: "Catalogue", icon: "tag" },
];

export function AdminShell({ active, hrefFor, onOpenPalette, health, adminName, onSignOut, children }: {
  active: AdminSection;
  hrefFor: (section: AdminSection) => string;
  onOpenPalette: () => void;
  health?: { ok: boolean; label: string } | null;
  adminName: string;
  onSignOut?: () => void;
  children: ReactNode;
}) {
  const mobileTabs = adminSections.filter((section) => ["overview", "students", "reports", "fleet"].includes(section.id));
  return (
    <AtelierRoot className="pb-24 lg:pb-0">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-canvas px-3 py-4 lg:flex">
        <div className="px-2"><Wordmark href="/admin" subtitle="Command center" /></div>
        <button type="button" onClick={onOpenPalette} className="mt-5 flex h-9 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm text-taupe hover:text-ink">
          <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          Search<kbd className="ml-auto rounded border border-line bg-canvas px-1 font-mono text-[10px]">⌘K</kbd>
        </button>
        <nav aria-label="Admin" className="mt-4 space-y-0.5">
          {adminSections.map((section) => (
            <Link key={section.id} href={hrefFor(section.id)} aria-current={active === section.id ? "page" : undefined}
              className={cx("flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors", active === section.id ? "bg-white text-ink ring-1 ring-line" : "text-taupe hover:bg-white/60 hover:text-ink")}>
              <Glyph name={section.icon} className={cx("h-[18px] w-[18px]", active === section.id && "text-clay")} />{section.label}
            </Link>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          {health ? (
            <div className="rounded-xl border border-line bg-white px-3 py-2.5">
              <p className="flex items-center gap-2 text-xs font-medium"><StatusDot tone={health.ok ? "moss" : "clay"} pulse={health.ok} />{health.ok ? "All systems normal" : "Attention needed"}</p>
              <p className="mt-1 font-mono text-[11px] text-taupe">{health.label}</p>
            </div>
          ) : null}
          <div className="flex items-center gap-2 px-1">
            <Initials name={adminName} size={30} />
            <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{adminName}</p><p className="text-[11px] text-taupe">Administrator</p></div>
            {onSignOut ? <button type="button" onClick={onSignOut} className="rounded-lg px-2 py-1 text-xs text-taupe hover:bg-white hover:text-ink">Sign out</button> : null}
          </div>
        </div>
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-line bg-canvas/90 px-4 backdrop-blur lg:hidden">
        <Wordmark compact href="/admin" />
        <div className="flex items-center gap-2">
          {health ? <span className="flex items-center gap-1.5 rounded-full border border-line bg-white px-2.5 py-1 font-mono text-[10px]"><StatusDot tone={health.ok ? "moss" : "clay"} pulse={health.ok} />{health.ok ? "ONLINE" : "CHECK"}</span> : null}
          <button type="button" onClick={onOpenPalette} aria-label="Search" className="grid h-9 w-9 place-items-center rounded-xl border border-line bg-white">
            <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
          </button>
        </div>
      </header>

      <div className="lg:pl-60">{children}</div>

      {/* Mobile bottom tabs */}
      <nav aria-label="Admin" className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white/95 backdrop-blur lg:hidden">
        <div className="mx-auto grid max-w-md grid-cols-5 px-2 pb-[max(env(safe-area-inset-bottom),6px)] pt-1.5">
          {mobileTabs.map((section) => (
            <Link key={section.id} href={hrefFor(section.id)} aria-current={active === section.id ? "page" : undefined} className={cx("flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium", active === section.id ? "text-ink" : "text-taupe")}>
              <Glyph name={section.icon} className={cx("h-5 w-5", active === section.id && "text-clay")} />{section.label.replace("Avatar ", "")}
            </Link>
          ))}
          <Link href={hrefFor("providers")} className={cx("flex flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-medium", active === "providers" || active === "catalogue" ? "text-ink" : "text-taupe")}>
            <Glyph name="chip" className="h-5 w-5" />More
          </Link>
        </div>
      </nav>
    </AtelierRoot>
  );
}
