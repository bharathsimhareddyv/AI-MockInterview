"use client";

/**
 * Bharath / Bhargavi illustrated mentors (same artwork as the mobile app).
 * Animation: breathing, idle sway, natural blinking, eyebrow lifts and nods
 * while talking, listening tilt and a thinking glance. The mouth is driven by
 * `levelRef` (0..1, real audio loudness) when available, otherwise by a
 * speech-like jaw pattern.
 */
import { useEffect, useRef } from "react";

export type MentorPerson = "male" | "female";
export type MentorMood = "idle" | "speaking" | "listening" | "thinking";

const palette = {
  male: { skin: "#C8814F", shade: "#A9673E", hair: "#1B1412", suit: "#1E2A4A", suitDark: "#131C36", shirt: "#F1F5FF", accent: "#3B82F6", lip: "#7A3B2C", mouth: "#4A1518" },
  female: { skin: "#CC8A5C", shade: "#AF6F45", hair: "#2A1712", suit: "#2D2F5E", suitDark: "#1F2148", shirt: "#8E2F5A", accent: "#EC4899", lip: "#B4475E", mouth: "#5E1426" },
} as const;

const EYE = 110;
const MOUTH = 149;

export function MentorFigure({
  person,
  mood,
  levelRef,
  dimmed = false,
  className = "",
}: {
  person: MentorPerson;
  mood: MentorMood;
  /** Live audio loudness 0..1 (updated every frame by the parent). */
  levelRef?: React.MutableRefObject<number>;
  dimmed?: boolean;
  className?: string;
}) {
  const c = palette[person];
  const mouthRef = useRef<SVGGElement>(null);
  const eyesRef = useRef<SVGGElement>(null);
  const browsRef = useRef<SVGGElement>(null);
  const headRef = useRef<SVGGElement>(null);
  const moodRef = useRef(mood);
  moodRef.current = mood;

  // Blinking at irregular intervals.
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const blink = () => {
      const eyes = eyesRef.current;
      if (eyes) {
        eyes.style.transform = "scaleY(0.08)";
        setTimeout(() => { if (eyesRef.current) eyesRef.current.style.transform = ""; }, 110);
      }
      timer = setTimeout(blink, 1800 + Math.random() * 3400);
    };
    timer = setTimeout(blink, 1200 + Math.random() * 1500);
    return () => clearTimeout(timer);
  }, []);

  // Mouth, nods and brows, driven per frame.
  useEffect(() => {
    let raf = 0;
    let mouth = 0.1;
    let syllable = 0;
    let target = 0.1;
    let nextSyllable = 0;
    let nod = 0;
    let nextNod = 0;
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const speaking = moodRef.current === "speaking" && !dimmed;
      if (speaking) {
        const level = levelRef?.current ?? -1;
        if (level >= 0) {
          target = 0.1 + Math.min(1, level * 1.25) * 0.9;
        } else if (now > nextSyllable) {
          syllable += 1;
          const pause = syllable % (4 + Math.floor(Math.random() * 3)) === 0;
          target = pause ? 0.12 : 0.35 + Math.random() * 0.65;
          nextSyllable = now + (pause ? 220 : 80 + Math.random() * 80);
        }
        if (now > nextNod) {
          nod = 1;
          nextNod = now + 1300 + Math.random() * 1500;
          if (browsRef.current && Math.random() < 0.55) {
            browsRef.current.style.transform = "translateY(-3px)";
            setTimeout(() => { if (browsRef.current) browsRef.current.style.transform = ""; }, 520);
          }
        }
      } else {
        target = moodRef.current === "listening" ? 0.16 : 0.1;
      }
      mouth += (target - mouth) * 0.35;
      nod = Math.max(0, nod - 0.04);
      if (mouthRef.current) mouthRef.current.style.transform = `scaleY(${mouth.toFixed(3)}) scaleX(${(0.9 + mouth * 0.12).toFixed(3)})`;
      if (headRef.current) {
        const sway = Math.sin(now / 1300) * 1.6;
        const tilt = moodRef.current === "listening" ? (person === "male" ? 4 : -4) : moodRef.current === "thinking" ? -3 : 0;
        const nodY = Math.sin(nod * Math.PI) * 3;
        headRef.current.style.transform = `translateY(${nodY.toFixed(2)}px) rotate(${(sway + tilt).toFixed(2)}deg)`;
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [dimmed, levelRef, person]);

  const female = person === "female";
  const eye = (cx: number) => (
    <g key={cx}>
      <ellipse cx={cx} cy={EYE} rx={10} ry={female ? 6.5 : 6} fill="#fff" />
      <circle cx={cx} cy={EYE + 0.5} r={4.7} fill="#2B1A12" />
      <circle cx={cx + 1.6} cy={EYE - 1.2} r={1.4} fill="#fff" />
      {female ? <path d={`M${cx - 11} ${EYE - 1} Q${cx} ${EYE - 10} ${cx + 11} ${EYE - 2}`} stroke="#1A0E0A" strokeWidth={2.4} fill="none" strokeLinecap="round" /> : null}
    </g>
  );

  return (
    <svg viewBox="0 0 200 260" className={`${className} ${dimmed ? "opacity-70" : ""}`} aria-hidden="true">
      <style>{`.mf-anim{transform-box:view-box;transition:transform .12s ease-out}`}</style>
      <g className="mf-breathe" style={{ transformBox: "view-box", transformOrigin: "100px 260px", animation: "mf-breathe 3.8s ease-in-out infinite" }}>
        {female ? (
          <>
            <path d="M48 112 C44 150 40 190 44 222 Q70 230 84 212 L116 212 Q130 230 156 222 C160 190 156 150 152 112 Z" fill={c.hair} />
            <rect x={87} y={160} width={26} height={44} rx={10} fill={c.shade} />
            <path d="M18 262 C20 224 48 202 100 198 C152 202 180 224 182 262 Z" fill={c.suit} />
            <path d="M80 200 L100 252 L120 200 Z" fill={c.shirt} />
            <path d="M86 199 Q100 222 114 199 Z" fill={c.shade} />
            <path d="M80 200 L64 210 L90 258 L100 252 Z" fill={c.suitDark} />
            <path d="M120 200 L136 210 L110 258 L100 252 Z" fill={c.suitDark} />
            <circle cx={100} cy={214} r={3.4} fill="#F5C451" />
            <path d="M88 205 Q100 216 112 205" stroke="#F5C451" strokeWidth={1.6} fill="none" />
          </>
        ) : (
          <>
            <rect x={86} y={160} width={28} height={44} rx={10} fill={c.shade} />
            <path d="M14 262 C16 222 46 198 100 194 C154 198 184 222 186 262 Z" fill={c.suit} />
            <path d="M82 196 L100 240 L118 196 Z" fill={c.shirt} />
            <path d="M96 204 L104 204 L107 232 L100 242 L93 232 Z" fill={c.accent} />
            <path d="M82 196 L66 206 L92 252 L100 240 Z" fill={c.suitDark} />
            <path d="M118 196 L134 206 L108 252 L100 240 Z" fill={c.suitDark} />
            <path d="M84 194 L92 210 L100 200 L108 210 L116 194 L100 190 Z" fill={c.shirt} />
            <rect x={134} y={226} width={18} height={4} rx={2} fill={c.shirt} opacity={0.85} />
          </>
        )}
      </g>

      <g ref={headRef} className="mf-anim" style={{ transformOrigin: "100px 176px" }}>
        {female ? (
          <>
            <ellipse cx={63} cy={124} rx={7} ry={11} fill={c.shade} />
            <ellipse cx={137} cy={124} rx={7} ry={11} fill={c.shade} />
            <path d="M64 108 C64 72 82 54 100 54 C118 54 136 72 136 108 C136 146 122 170 100 172 C78 170 64 146 64 108 Z" fill={c.skin} />
            <ellipse cx={78} cy={134} rx={9} ry={5} fill="#E0857A" opacity={0.45} />
            <ellipse cx={122} cy={134} rx={9} ry={5} fill="#E0857A" opacity={0.45} />
            <path d="M59 118 C54 72 74 44 102 44 C130 44 150 70 144 118 C138 92 128 76 110 70 C98 84 80 92 66 96 C63 104 61 110 59 118 Z" fill={c.hair} />
            <circle cx={100} cy={93} r={2.3} fill="#C2185B" />
            <circle cx={63} cy={138} r={3.2} fill="#F5C451" />
            <circle cx={137} cy={138} r={3.2} fill="#F5C451" />
            <path d="M100 112 L95 132 Q100 136 105 132 Z" fill={c.shade} />
          </>
        ) : (
          <>
            <ellipse cx={59} cy={122} rx={9} ry={14} fill={c.shade} />
            <ellipse cx={141} cy={122} rx={9} ry={14} fill={c.shade} />
            <path d="M60 106 C60 68 80 50 100 50 C120 50 140 68 140 106 C140 146 124 172 100 174 C76 172 60 146 60 106 Z" fill={c.skin} />
            <path d="M72 156 C82 170 118 170 128 156 C122 168 112 174 100 174 C88 174 78 168 72 156 Z" fill={c.shade} opacity={0.55} />
            <path d="M57 108 C52 66 70 36 100 34 C130 34 150 60 145 108 C141 90 136 78 128 72 C112 82 86 82 70 74 C64 84 60 96 57 108 Z" fill={c.hair} />
            <circle cx={118} cy={36} r={13} fill={c.hair} />
            <path d="M100 112 L94 134 Q100 139 106 134 Z" fill={c.shade} />
          </>
        )}
        <g ref={eyesRef} className="mf-anim" style={{ transformOrigin: `100px ${EYE}px` }}>{eye(82)}{eye(118)}</g>
        <g ref={browsRef} className="mf-anim">
          <path d={female ? "M70 97 Q82 89 93 95" : "M69 98 Q82 89 94 96"} stroke={female ? "#24130E" : "#1B1412"} strokeWidth={female ? 3 : 5} strokeLinecap="round" fill="none" />
          <path d={female ? "M107 95 Q118 89 130 97" : "M106 96 Q118 89 131 98"} stroke={female ? "#24130E" : "#1B1412"} strokeWidth={female ? 3 : 5} strokeLinecap="round" fill="none" />
        </g>
        <g ref={mouthRef} style={{ transformBox: "view-box", transformOrigin: `100px ${MOUTH}px`, transform: "scaleY(0.1)" }}>
          <path d="M86 149 Q100 146 114 149 Q112 167 100 168 Q88 167 86 149 Z" fill={c.mouth} />
          <path d="M89 149.6 Q100 147.6 111 149.6 L110 153.4 Q100 152.4 90 153.4 Z" fill="#fff" />
          <ellipse cx={100} cy={163} rx={7.5} ry={3.2} fill="#C0505A" />
        </g>
        {female ? (
          <path d="M87 149 Q94 145 100 147.5 Q106 145 113 149" stroke={c.lip} strokeWidth={3} fill="none" strokeLinecap="round" />
        ) : (
          <>
            <path d="M86 149 Q100 146 114 149" stroke={c.lip} strokeWidth={2.4} fill="none" strokeLinecap="round" />
            <path d="M80 146 Q91 137 100 142 Q109 137 120 146 Q109 144 100 146.5 Q91 144 80 146 Z" fill={c.hair} />
          </>
        )}
      </g>
      <style>{`@keyframes mf-breathe{0%,100%{transform:scale(1,1)}50%{transform:scale(1.008,1.018)}}`}</style>
    </svg>
  );
}
