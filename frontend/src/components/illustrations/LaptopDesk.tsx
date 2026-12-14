/**
 * @file frontend/src/components/illustrations/LaptopDesk.tsx
 * Vector 3D scene: laptop on a wooden desk with plant, mug, books and floating
 * UI cards. Shaded with gradients + soft shadows, so it stays sharp at any size.
 *
 * `screen` swaps what the laptop shows: a live interview, a code round, or a report.
 * `id` prefixes gradient ids — give each instance on the same page a unique one.
 */

type Screen = "interview" | "code" | "report";

const WAVE = [6, 10, 16, 9, 20, 13, 24, 15, 11, 19, 8, 14, 22, 12, 7, 17, 10, 21, 9, 13, 6, 11];

export function LaptopDesk({
  screen = "interview",
  id = "ld",
  floating = true,
  className = "",
}: {
  screen?: Screen;
  id?: string;
  floating?: boolean;
  className?: string;
}) {
  const g = (n: string) => `${id}-${n}`;
  const u = (n: string) => `url(#${id}-${n})`;
  const waveStyle = (i: number) => ({
    transformBox: "fill-box" as const,
    transformOrigin: "center",
    animationDelay: `${(i % 7) * 0.12}s`,
  });
  const floatStyle = (delay: number) => ({ animationDelay: `${delay}s` });

  return (
    <svg
      viewBox="0 0 640 500"
      role="img"
      aria-label="Illustration: a laptop on a desk showing an AI interview"
      className={`h-auto w-full select-none ${className}`}
    >
      <defs>
        <radialGradient id={g("halo")} cx="50%" cy="45%" r="50%">
          <stop offset="0%" stopColor="#EAD9C6" stopOpacity="0.95" />
          <stop offset="70%" stopColor="#EAD9C6" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#EAD9C6" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={g("deskTop")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EEDFCB" />
          <stop offset="100%" stopColor="#DBC3A6" />
        </linearGradient>
        <linearGradient id={g("deskFront")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C6A684" />
          <stop offset="100%" stopColor="#A9876A" />
        </linearGradient>
        <linearGradient id={g("leg")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#A9876A" />
          <stop offset="100%" stopColor="#8E6E54" />
        </linearGradient>
        <linearGradient id={g("lid")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#46413C" />
          <stop offset="100%" stopColor="#1E1C1A" />
        </linearGradient>
        <linearGradient id={g("display")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="100%" stopColor="#F3EEE7" />
        </linearGradient>
        <linearGradient id={g("glare")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.55" />
          <stop offset="45%" stopColor="#FFFFFF" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={g("deck")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#EAE5DE" />
          <stop offset="100%" stopColor="#CDC5BA" />
        </linearGradient>
        <linearGradient id={g("tile")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#EFE2D2" />
          <stop offset="100%" stopColor="#D9C2A7" />
        </linearGradient>
        <linearGradient id={g("mug")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#D9805F" />
          <stop offset="55%" stopColor="#C4623F" />
          <stop offset="100%" stopColor="#9A4728" />
        </linearGradient>
        <linearGradient id={g("pot")} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor="#FBFAF7" />
          <stop offset="100%" stopColor="#D6CEC2" />
        </linearGradient>
        <linearGradient id={g("leaf")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#6DB88A" />
          <stop offset="100%" stopColor="#2F7D4F" />
        </linearGradient>
        <linearGradient id={g("leafDark")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#3F8F5F" />
          <stop offset="100%" stopColor="#1F5A37" />
        </linearGradient>
        <radialGradient id={g("shadow")} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#1E1C1A" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#1E1C1A" stopOpacity="0" />
        </radialGradient>
        <filter id={g("lift")} x="-30%" y="-30%" width="160%" height="180%">
          <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#1E1C1A" floodOpacity="0.14" />
        </filter>
        <clipPath id={g("screenClip")}>
          <rect x="217" y="206" width="206" height="138" rx="4" />
        </clipPath>
      </defs>

      {/* backdrop */}
      <circle cx="320" cy="250" r="235" fill={u("halo")} />

      {/* ── Desk ─────────────────────────────────────────── */}
      <rect x="92" y="400" width="12" height="62" fill="#8E6E54" opacity="0.55" />
      <rect x="536" y="400" width="12" height="62" fill="#8E6E54" opacity="0.55" />
      <rect x="48" y="408" width="18" height="78" rx="3" fill={u("leg")} />
      <rect x="574" y="408" width="18" height="78" rx="3" fill={u("leg")} />
      <ellipse cx="57" cy="488" rx="22" ry="4" fill={u("shadow")} />
      <ellipse cx="583" cy="488" rx="22" ry="4" fill={u("shadow")} />
      <polygon points="64,352 576,352 620,392 20,392" fill={u("deskTop")} />
      <line x1="64" y1="352.5" x2="576" y2="352.5" stroke="#FFFFFF" strokeOpacity="0.7" />
      <rect x="20" y="392" width="600" height="18" rx="3" fill={u("deskFront")} />
      <rect x="20" y="392" width="600" height="2" fill="#FFFFFF" opacity="0.25" />

      {/* ── Plant ────────────────────────────────────────── */}
      <ellipse cx="114" cy="372" rx="34" ry="6" fill={u("shadow")} />
      <g>
        <ellipse cx="92" cy="296" rx="7" ry="24" transform="rotate(-55 92 296)" fill={u("leafDark")} />
        <ellipse cx="138" cy="294" rx="7" ry="24" transform="rotate(55 138 294)" fill={u("leafDark")} />
        <ellipse cx="101" cy="278" rx="9" ry="32" transform="rotate(-24 101 278)" fill={u("leaf")} />
        <ellipse cx="129" cy="274" rx="9" ry="34" transform="rotate(22 129 274)" fill={u("leaf")} />
        <ellipse cx="115" cy="262" rx="8.5" ry="38" fill={u("leaf")} />
        <path d="M115 228 V310 M101 250 L110 308 M129 244 L120 308" stroke="#1F5A37" strokeOpacity="0.35" strokeWidth="1.2" fill="none" />
      </g>
      <path d="M95 320 L135 320 L129 370 L101 370 Z" fill={u("pot")} />
      <rect x="91" y="312" width="48" height="10" rx="3" fill="#FBFAF7" />
      <rect x="91" y="319" width="48" height="3" fill="#1E1C1A" opacity="0.06" />

      {/* ── Books + mug ──────────────────────────────────── */}
      <ellipse cx="524" cy="373" rx="48" ry="6" fill={u("shadow")} />
      <rect x="484" y="360" width="82" height="11" rx="2" fill="#2F7D4F" />
      <rect x="486" y="363" width="76" height="4" fill="#F7F4EF" />
      <rect x="490" y="349" width="70" height="11" rx="2" fill="#D6CEC2" />
      <rect x="492" y="352" width="64" height="4" fill="#FBFAF7" />
      <rect x="560" y="349" width="2" height="11" fill="#B9B2A8" />
      <path d="M538 322 q16 0 16 13 q0 13 -16 13" stroke="#B0542F" strokeWidth="5" fill="none" strokeLinecap="round" />
      <rect x="500" y="312" width="40" height="38" rx="7" fill={u("mug")} />
      <ellipse cx="520" cy="313" rx="20" ry="4.5" fill="#6E3016" />
      <ellipse cx="520" cy="313" rx="20" ry="4.5" fill="none" stroke="#E89A7B" strokeWidth="1.2" />
      <rect x="506" y="320" width="5" height="22" rx="2.5" fill="#FFFFFF" opacity="0.25" />
      <g stroke="#B9B2A8" strokeWidth="2.2" fill="none" strokeLinecap="round" opacity="0.8">
        <path className="animate-float" style={floatStyle(0)} d="M512 302 c-6 -8 6 -12 0 -22" />
        <path className="animate-float" style={floatStyle(0.8)} d="M526 300 c-6 -8 6 -12 0 -22" />
      </g>

      {/* ── Laptop ───────────────────────────────────────── */}
      <ellipse cx="320" cy="384" rx="160" ry="10" fill={u("shadow")} />
      {/* lid */}
      <rect x="205" y="194" width="230" height="164" rx="11" fill={u("lid")} />
      <rect x="205.5" y="194.5" width="229" height="163" rx="10.5" fill="none" stroke="#FFFFFF" strokeOpacity="0.12" />
      <circle cx="320" cy="200" r="1.6" fill="#6B655E" />
      <rect x="217" y="206" width="206" height="138" rx="4" fill={u("display")} />

      <g clipPath={u("screenClip")}>
        {screen === "interview" && (
          <>
            <rect x="226" y="214" width="34" height="12" rx="6" fill="#FBEDE7" />
            <circle cx="232.5" cy="220" r="2" fill="#C4623F" />
            <text x="237" y="222.6" fontSize="7" fontFamily="JetBrains Mono, monospace" fill="#8F3F22">LIVE</text>
            <text x="414" y="222.6" textAnchor="end" fontSize="7" fontFamily="JetBrains Mono, monospace" fill="#6B655E">12:48</text>
            {/* interviewer tile */}
            <rect x="226" y="232" width="122" height="80" rx="6" fill={u("tile")} />
            <path d="M262 312 c2-20 16-26 25-26 s23 6 25 26 Z" fill="#2E2B28" />
            <path d="M281 286 h12 v6 a6 6 0 0 1 -12 0 Z" fill="#B97A55" />
            <circle cx="287" cy="268" r="13" fill="#C68B63" />
            <path d="M274 266 c0-12 8-16 13-16 c8 0 14 5 13 15 c-3-5-8-7-13-7 c-6 0-10 3-13 8 Z" fill="#1E1C1A" />
            <rect x="231" y="302" width="44" height="7" rx="3.5" fill="#1E1C1A" opacity="0.7" />
            <text x="234" y="307.4" fontSize="5" fontFamily="Inter, sans-serif" fill="#FBFAF7">Bharath · AI</text>
            {/* score + transcript */}
            <rect x="354" y="232" width="60" height="80" rx="6" fill="#FFFFFF" stroke="#E6E0D7" />
            <circle cx="384" cy="256" r="13" fill="none" stroke="#EFEBE4" strokeWidth="4" />
            <circle
              cx="384" cy="256" r="13" fill="none" stroke="#2F7D4F" strokeWidth="4" strokeLinecap="round"
              strokeDasharray="70 82" transform="rotate(-90 384 256)"
            />
            <text x="384" y="258.6" textAnchor="middle" fontSize="7.5" fontWeight="600" fontFamily="JetBrains Mono, monospace" fill="#1E1C1A">86</text>
            <rect x="361" y="278" width="46" height="3.5" rx="1.75" fill="#E6E0D7" />
            <rect x="361" y="285" width="38" height="3.5" rx="1.75" fill="#E6E0D7" />
            <rect x="361" y="292" width="42" height="3.5" rx="1.75" fill="#E6E0D7" />
            <rect x="361" y="299" width="28" height="3.5" rx="1.75" fill="#D5EADB" />
            {/* voice waveform */}
            {WAVE.map((h, i) => (
              <rect
                key={i}
                className="animate-wave"
                style={waveStyle(i)}
                x={230 + i * 8.4}
                y={328 - h / 2}
                width="4"
                height={h}
                rx="2"
                fill={i % 5 === 2 ? "#C4623F" : "#2E2B28"}
              />
            ))}
          </>
        )}

        {screen === "code" && (
          <>
            <rect x="217" y="206" width="206" height="16" fill="#F7F4EF" />
            <circle cx="226" cy="214" r="2.5" fill="#D9805F" />
            <circle cx="234" cy="214" r="2.5" fill="#D6CEC2" />
            <circle cx="242" cy="214" r="2.5" fill="#9CCBA9" />
            <text x="320" y="216.5" textAnchor="middle" fontSize="6" fontFamily="JetBrains Mono, monospace" fill="#948D84">two_sum.ts</text>
            {[
              [0, 58, "#C4623F"], [1, 96, "#2E2B28"], [2, 72, "#2F7D4F"], [2, 40, "#948D84"],
              [1, 84, "#2E2B28"], [2, 110, "#C4623F"], [3, 64, "#2F7D4F"], [1, 30, "#2E2B28"], [0, 18, "#2E2B28"],
            ].map(([indent, w, c], i) => (
              <g key={i}>
                <text x="224" y={234 + i * 11} fontSize="5.5" fontFamily="JetBrains Mono, monospace" fill="#B9B2A8">{i + 1}</text>
                <rect x={236 + (indent as number) * 10} y={230 + i * 11} width={w as number} height="4" rx="2" fill={c as string} opacity="0.85" />
              </g>
            ))}
            <rect x="236" y="296" width="1.5" height="8" fill="#1E1C1A" className="animate-pulse" />
            <rect x="344" y="300" width="72" height="38" rx="8" fill="#FFFFFF" stroke="#E6E0D7" />
            <circle cx="358" cy="319" r="8" fill="#C68B63" />
            <path d="M350 317 c0-7 4-9 8-9 c5 0 8 3 8 8 c-2-3-5-4-8-4 c-4 0-6 2-8 5 Z" fill="#1E1C1A" />
            <rect x="370" y="312" width="38" height="3.5" rx="1.75" fill="#E6E0D7" />
            <rect x="370" y="320" width="28" height="3.5" rx="1.75" fill="#D5EADB" />
          </>
        )}

        {screen === "report" && (
          <>
            <text x="226" y="224" fontSize="8" fontWeight="600" fontFamily="Inter, sans-serif" fill="#1E1C1A">Performance report</text>
            {[["Score", "86"], ["Clarity", "9.1"], ["Depth", "7.8"]].map(([l, v], i) => (
              <g key={l}>
                <rect x={226 + i * 64} y="232" width="58" height="34" rx="5" fill="#FFFFFF" stroke="#E6E0D7" />
                <text x={232 + i * 64} y="243" fontSize="5.5" fontFamily="Inter, sans-serif" fill="#6B655E">{l}</text>
                <text x={232 + i * 64} y="259" fontSize="11" fontFamily="JetBrains Mono, monospace" fill="#1E1C1A">{v}</text>
              </g>
            ))}
            <rect x="226" y="272" width="186" height="64" rx="5" fill="#FFFFFF" stroke="#E6E0D7" />
            {[18, 26, 22, 34, 30, 40, 36, 46].map((h, i) => (
              <rect key={i} x={236 + i * 21} y={330 - h} width="12" height={h} rx="2" fill={i === 7 ? "#2F7D4F" : "#2E2B28"} opacity={i === 7 ? 1 : 0.85} />
            ))}
          </>
        )}
      </g>
      <rect x="217" y="206" width="206" height="138" rx="4" fill={u("glare")} pointerEvents="none" />

      {/* base / keyboard deck */}
      <rect x="205" y="352" width="230" height="6" fill="#2A2724" />
      <polygon points="200,358 440,358 466,380 174,380" fill={u("deck")} />
      <polygon points="214,361 426,361 436,368 204,368" fill="#C9C1B6" />
      <line x1="212" y1="364.5" x2="428" y2="364.5" stroke="#B3AA9E" strokeWidth="1.5" strokeDasharray="7 2" />
      <polygon points="292,370 348,370 352,377 288,377" fill="#DAD3C9" />
      <polygon points="174,380 466,380 463,386 177,386" fill="#B5ACA0" />
      <line x1="200" y1="358.5" x2="440" y2="358.5" stroke="#FFFFFF" strokeOpacity="0.8" />

      {/* ── Floating UI cards ────────────────────────────── */}
      {floating && (
        <>
          <g className="animate-float" style={floatStyle(0)} filter={u("lift")}>
            <rect x="452" y="112" width="156" height="70" rx="14" fill="#FFFFFF" stroke="#E6E0D7" />
            <circle cx="470" cy="134" r="3.5" fill="#C4623F" />
            <text x="480" y="137.5" fontSize="10" fontFamily="Inter, sans-serif" fill="#6B655E">Average score</text>
            <text x="466" y="166" fontSize="24" fontFamily="JetBrains Mono, monospace" fill="#1E1C1A">86</text>
            <text x="498" y="166" fontSize="10" fontFamily="JetBrains Mono, monospace" fill="#948D84">/100</text>
            <polyline points="540,166 552,160 562,163 574,152 586,155 594,144" fill="none" stroke="#2F7D4F" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
          </g>

          <g className="animate-float" style={floatStyle(1.4)} filter={u("lift")}>
            <rect x="30" y="140" width="176" height="64" rx="14" fill="#FFFFFF" stroke="#E6E0D7" />
            <rect x="44" y="153" width="58" height="16" rx="8" fill="#E9F3EC" stroke="#D5EADB" />
            <text x="52" y="164.5" fontSize="8.5" fontWeight="500" fontFamily="Inter, sans-serif" fill="#1F5A37">Feedback</text>
            <text x="44" y="189" fontSize="10" fontFamily="Inter, sans-serif" fill="#1E1C1A">Clear answer. Add a metric.</text>
          </g>

          <g className="animate-float" style={floatStyle(2.4)} filter={u("lift")}>
            <rect x="58" y="222" width="110" height="26" rx="13" fill="#FBEDE7" stroke="#F6DCD1" />
            <text x="113" y="239" textAnchor="middle" fontSize="10" fontWeight="500" fontFamily="Inter, sans-serif" fill="#8F3F22">System design</text>
          </g>
        </>
      )}
    </svg>
  );
}
