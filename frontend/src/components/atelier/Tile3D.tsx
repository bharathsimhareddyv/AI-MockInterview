/**
 * 3D "keycap" icon tile in Atelier colours: lit top face, extruded base and a
 * soft contact shadow. Pure CSS, so it stays sharp at any size and DPI.
 */
import { Glyph } from "./Shells";

type GlyphName = Parameters<typeof Glyph>[0]["name"];

const TONES = {
  ink: { top: "linear-gradient(160deg,#4A4744 0%,#323232 60%,#262626 100%)", base: "#141414", fg: "#F5F1EC" },
  clay: { top: "linear-gradient(160deg,#E39478 0%,#C86D51 60%,#B25C42 100%)", base: "#86412D", fg: "#FFF7F3" },
  moss: { top: "linear-gradient(160deg,#4F9463 0%,#2E6F40 60%,#265C35 100%)", base: "#1A4026", fg: "#F1F8F3" },
  stage: { top: "linear-gradient(160deg,#FFFFFF 0%,#EEE5DE 55%,#DDD0C8 100%)", base: "#BCA999", fg: "#323232" },
} as const;

export type Tile3DTone = keyof typeof TONES;

export function Tile3D({ icon, tone = "ink", size = 52 }: { icon: GlyphName; tone?: Tile3DTone; size?: number }) {
  const t = TONES[tone];
  const depth = Math.round(size * 0.11);
  return (
    <div aria-hidden className="relative shrink-0" style={{ width: size, height: size + depth }}>
      <div className="absolute left-1/2 -translate-x-1/2 rounded-[50%] bg-ink/25 blur-md" style={{ width: size * 0.9, height: size * 0.22, bottom: -size * 0.08 }} />
      <div className="absolute inset-x-0 bottom-0 rounded-[28%]" style={{ top: depth, background: t.base }} />
      <div
        className="absolute inset-x-0 top-0 grid place-items-center rounded-[28%]"
        style={{ height: size, background: t.top, color: t.fg, boxShadow: "inset 0 1.5px 0 rgba(255,255,255,0.45), inset 0 -2px 0 rgba(0,0,0,0.12)" }}
      >
        <span style={{ width: size * 0.44, height: size * 0.44 }} className="block">
          <Glyph name={icon} className="h-full w-full" />
        </span>
      </div>
    </div>
  );
}
