/**
 * @file frontend/src/components/layout/AuthShell.tsx
 * Split auth layout: form on the left, 3D desk scene on the right.
 */

import { Brand } from "./Brand";
import { LaptopDesk } from "@/components/illustrations/LaptopDesk";

export function AuthShell({
  title,
  subtitle,
  children,
  screen = "interview",
}: {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  screen?: "interview" | "code" | "report";
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)]">
      <div className="flex flex-col px-6 py-6 sm:px-12">
        <Brand />
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md animate-fade-in-up">
            <h1 className="text-3xl font-semibold">{title}</h1>
            {subtitle && <p className="mt-2 text-ink-500">{subtitle}</p>}
            <div className="mt-8">{children}</div>
          </div>
        </div>
        <p className="text-xs text-ink-400">© {new Date().getFullYear()} AI Interview with Bharath</p>
      </div>

      <div className="relative hidden overflow-hidden border-l border-paper-300 bg-paper-100 lg:flex lg:flex-col lg:justify-center lg:px-12">
        <div
          aria-hidden="true"
          className="absolute inset-0 opacity-60"
          style={{ backgroundImage: "radial-gradient(circle at 1px 1px, #D6CEC2 1px, transparent 0)", backgroundSize: "28px 28px" }}
        />
        <div className="relative mx-auto w-full max-w-xl">
          <LaptopDesk id="auth" screen={screen} />
          <blockquote className="mx-auto mt-6 max-w-md text-center">
            <p className="text-lg font-medium tracking-tight text-ink">
              &ldquo;Practise the real thing — out loud, under time, with feedback you can act on.&rdquo;
            </p>
            <footer className="mt-2 text-sm text-ink-500">Bharath · your AI-powered mentor</footer>
          </blockquote>
        </div>
      </div>
    </div>
  );
}
