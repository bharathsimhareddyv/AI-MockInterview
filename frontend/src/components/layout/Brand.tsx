/**
 * @file frontend/src/components/layout/Brand.tsx
 * Logo mark + wordmark used in every header and sidebar.
 */

import Link from "next/link";

export function Brand({ subtitle, href = "/" }: { subtitle?: string; href?: string }) {
  return (
    <Link href={href} className="flex min-w-0 items-center gap-3">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-ink text-sm font-semibold text-paper-50 shadow-[inset_0_1px_0_rgba(255,255,255,0.15),0_2px_0_#000]">
        AI
      </span>
      <span className="min-w-0 leading-tight">
        <span className="block truncate font-semibold tracking-tight text-ink">AI Interview with Bharath</span>
        {subtitle && <span className="block truncate text-sm text-ink-500">{subtitle}</span>}
      </span>
    </Link>
  );
}
