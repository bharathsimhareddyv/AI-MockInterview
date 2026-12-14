/**
 * @file frontend/src/components/illustrations/Keycap.tsx
 * 3D "keycap" icon tile: lit top face, darker extruded base, soft contact shadow.
 * Pure CSS, so it stays crisp at any size.
 */

import { Icon, type IconName } from "@/components/ui/Icon";

const tones = {
  ink:  { top: "linear-gradient(160deg,#4A4540 0%,#2E2B28 55%,#1E1C1A 100%)", base: "#0F0E0D", fg: "#FBFAF7" },
  clay: { top: "linear-gradient(160deg,#E89A7B 0%,#D9805F 50%,#C4623F 100%)", base: "#8F3F22", fg: "#FFF8F4" },
  moss: { top: "linear-gradient(160deg,#5FAE7E 0%,#3F8F5F 50%,#2F7D4F 100%)", base: "#1F5A37", fg: "#F3FBF6" },
  sand: { top: "linear-gradient(160deg,#FFFFFF 0%,#F4ECE1 55%,#E6D8C6 100%)", base: "#C9B49C", fg: "#2E2B28" },
} as const;

export type KeycapTone = keyof typeof tones;

export function Keycap({
  icon,
  tone = "ink",
  size = 56,
}: {
  icon: IconName;
  tone?: KeycapTone;
  size?: number;
}) {
  const t = tones[tone];
  const depth = Math.round(size * 0.11);
  return (
    <div className="relative shrink-0" style={{ width: size, height: size + depth }} aria-hidden="true">
      {/* contact shadow */}
      <div
        className="absolute left-1/2 -translate-x-1/2 rounded-[50%] bg-ink/25 blur-md"
        style={{ width: size * 0.9, height: size * 0.22, bottom: -size * 0.08 }}
      />
      {/* extruded base */}
      <div className="absolute inset-x-0 bottom-0 rounded-[28%]" style={{ top: depth, background: t.base }} />
      {/* top face */}
      <div
        className="absolute inset-x-0 top-0 grid place-items-center rounded-[28%]"
        style={{
          height: size,
          background: t.top,
          color: t.fg,
          boxShadow: "inset 0 1.5px 0 rgba(255,255,255,0.45), inset 0 -2px 0 rgba(0,0,0,0.12)",
        }}
      >
        <Icon name={icon} className="drop-shadow-sm" style={{ width: size * 0.42, height: size * 0.42 }} />
      </div>
    </div>
  );
}
