"use client";

/**
 * View switcher: every Atelier screen at desktop / tablet / mobile widths.
 * Screens render in an iframe at the true device width and scale down to fit.
 * Dev and preview builds only (NEXT_PUBLIC_ENABLE_PREVIEW=true in production).
 */
import { useEffect, useRef, useState } from "react";
import { PREVIEW_ENABLED } from "@/components/atelier/AuthFrame";
import { AtelierRoot, EmptyState, Segmented, cx } from "@/components/atelier/ui";

const SCREENS = [
  { id: "login", label: "Login", src: "/auth/login" },
  { id: "register", label: "Register", src: "/auth/register" },
  { id: "onboarding", label: "Onboarding", src: "/auth/register?preview=onboarding" },
  { id: "dashboard", label: "Dashboard", src: "/preview/dashboard" },
  { id: "admin", label: "Admin", src: "/preview/admin" },
  { id: "students", label: "Students", src: "/preview/admin?tab=students" },
  { id: "student", label: "Student analytics", src: "/preview/student" },
  { id: "fleet", label: "Avatar fleet", src: "/preview/admin?tab=fleet" },
  { id: "recovery", label: "Admin recovery", src: "/admin/api/resetpassword" },
] as const;

const DEVICES = { desktop: { width: 1440, label: "Desktop" }, tablet: { width: 820, label: "Tablet" }, mobile: { width: 390, label: "Mobile" } } as const;
type Device = keyof typeof DEVICES;

export default function PreviewSwitcher() {
  const [screen, setScreen] = useState<(typeof SCREENS)[number]["id"]>("dashboard");
  const [device, setDevice] = useState<Device>("desktop");
  const stageRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const url = new URL(window.location.href);
    const s = url.searchParams.get("screen"); const d = url.searchParams.get("device");
    if (s && SCREENS.some((item) => item.id === s)) setScreen(s as typeof screen);
    if (d && d in DEVICES) setDevice(d as Device);
  }, []);
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("screen", screen); url.searchParams.set("device", device);
    window.history.replaceState(null, "", url);
  }, [screen, device]);
  useEffect(() => {
    if (!stageRef.current) return;
    const observer = new ResizeObserver(([entry]) => setBox({ width: entry.contentRect.width, height: entry.contentRect.height }));
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, []);

  if (!PREVIEW_ENABLED) return <AtelierRoot className="grid place-items-center"><EmptyState title="Preview is disabled">Set NEXT_PUBLIC_ENABLE_PREVIEW=true to enable it.</EmptyState></AtelierRoot>;

  const width = DEVICES[device].width;
  const scale = box.width ? Math.min(1, (box.width - 32) / width) : 1;
  const frameHeight = box.height ? (box.height - 32) / scale : 900;
  const src = SCREENS.find((item) => item.id === screen)!.src;

  return (
    <AtelierRoot className="flex h-screen flex-col">
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-white px-3 py-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-taupe">Preview</span>
        <div className="flex max-w-full gap-1 overflow-x-auto" role="tablist" aria-label="Screens">
          {SCREENS.map((item) => (
            <button key={item.id} role="tab" aria-selected={screen === item.id} onClick={() => setScreen(item.id)}
              className={cx("shrink-0 rounded-lg px-2.5 py-1 text-xs font-medium", screen === item.id ? "bg-ink text-canvas" : "text-taupe hover:bg-canvas hover:text-ink")}>{item.label}</button>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Segmented size="sm" label="Device width" value={device} onChange={setDevice} options={(Object.keys(DEVICES) as Device[]).map((key) => ({ value: key, label: DEVICES[key].label }))} />
          <span className="hidden font-mono text-[11px] text-taupe sm:inline">{width}px · {Math.round(scale * 100)}%</span>
          <a href={src} target="_blank" rel="noreferrer" className="rounded-lg px-2 py-1 text-xs text-taupe hover:bg-canvas hover:text-ink">Open ↗</a>
        </div>
      </div>
      <div ref={stageRef} className="relative flex-1 overflow-hidden bg-[#EAE4DD]">
        <div className="absolute left-1/2 top-4 origin-top overflow-hidden rounded-2xl border border-line bg-canvas" style={{ width, height: frameHeight, transform: `translateX(-50%) scale(${scale})` }}>
          <iframe key={`${screen}-${device}`} src={src} title={`${screen} at ${width}px`} className="h-full w-full border-0" />
        </div>
      </div>
    </AtelierRoot>
  );
}
