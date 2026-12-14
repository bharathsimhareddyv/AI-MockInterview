/**
 * @file frontend/src/components/layout/AppShell.tsx
 * Signed-in layout: paper sidebar (brand, search, nav, user) + content column.
 */

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Icon, type IconName } from "@/components/ui/Icon";
import { cn } from "@/lib/utils";
import { Brand } from "./Brand";

const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/dashboard", label: "Overview", icon: "grid" },
  { href: "/interview/setup", label: "Start interview", icon: "mic" },
  { href: "/mentor", label: "Mentor class", icon: "users" },
];

export function initials(name?: string) {
  if (!name) return "··";
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();

  async function handleLogout() {
    await logout();
    router.push("/auth/login");
  }

  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 flex-col border-r border-paper-300 bg-paper-100 px-4 py-5 lg:flex">
        <div className="px-2">
          <Brand href="/dashboard" subtitle={user?.role === "admin" ? "Command center" : "Practice studio"} />
        </div>

        <div className="mt-6 flex items-center gap-2 rounded-xl border border-paper-300 bg-white px-3 py-2.5 text-ink-500">
          <Icon name="search" className="h-4 w-4" />
          <span className="flex-1 text-sm">Search</span>
          <kbd className="rounded-md border border-paper-300 bg-paper-100 px-1.5 font-mono text-[11px]">⌘K</kbd>
        </div>

        <nav className="mt-5 space-y-1">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(item.href + "/");
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-xl border px-3 py-2.5 text-[15px] transition-colors",
                  active
                    ? "border-paper-300 bg-white font-medium text-ink shadow-card"
                    : "border-transparent text-ink-600 hover:bg-paper-200 hover:text-ink",
                )}
              >
                <Icon name={item.icon} className={cn("h-[18px] w-[18px]", active ? "text-clay-500" : "text-ink-400")} />
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto rounded-2xl border border-paper-300 bg-white p-3">
          {user ? (
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 place-items-center rounded-full bg-sand-200 text-xs font-semibold text-ink-700">
                {initials(user.name)}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{user.name}</p>
                <p className="truncate text-xs text-ink-500">{user.email}</p>
              </div>
              <button onClick={handleLogout} className="rounded-lg p-1.5 text-ink-400 hover:bg-paper-100 hover:text-ink" aria-label="Sign out">
                <Icon name="logout" className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link href="/auth/login" className="btn-primary w-full">Sign in</Link>
          )}
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* mobile top bar */}
        <header className="sticky top-0 z-40 flex items-center justify-between border-b border-paper-300 bg-paper/90 px-4 py-3 backdrop-blur lg:hidden">
          <Brand href="/dashboard" />
          <nav className="flex gap-1">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                className={cn("rounded-lg p-2", pathname.startsWith(item.href) ? "bg-white text-ink shadow-card" : "text-ink-500")}
              >
                <Icon name={item.icon} className="h-5 w-5" />
              </Link>
            ))}
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-5 py-8 sm:px-10 sm:py-10">{children}</main>
      </div>
    </div>
  );
}
