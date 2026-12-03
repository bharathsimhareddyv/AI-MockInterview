"use client";

import { useEffect, useRef } from "react";

export type InterviewerMode = "panel" | "male" | "female";

interface OfficeInterviewersProps {
  mode: InterviewerMode;
  activeSpeaker: 0 | 1;
  isSpeaking: boolean;
  isListening: boolean;
  isThinking: boolean;
  analyser?: AnalyserNode | null;
  onModeChange?: (mode: InterviewerMode) => void;
}

interface CharSpec {
  name: string;
  female: boolean;
  prefix: string;
  halfMouthWidth: number;
}

const CHARACTERS: [CharSpec, CharSpec] = [
  { name: "Bharath", female: false, prefix: "m_", halfMouthWidth: 34 },
  { name: "Bhargavi", female: true, prefix: "f_", halfMouthWidth: 31 },
];

function CharacterRig({ spec }: { spec: CharSpec }) {
  const p = spec.prefix;
  const f = spec.female;
  const skin = f ? "#c28458" : "#b97b4e";
  const shade = f ? "#ad6f48" : "#a96a40";
  const hair = f ? "#2a1710" : "#17100d";
  const coat = f ? "#5b2231" : "#1c2540";
  const lap = f ? "#43171f" : "#141b32";
  const shirt = f ? "#f3e9df" : "#f6f7fb";
  const lip = f ? "#b24a5a" : "#7a3b2e";
  const fx = f ? 75 : 79;

  return (
    <>
      <defs>
        <clipPath id={`${p}eyeL`}>
          <ellipse cx="165" cy="226" rx="17" ry="11" />
        </clipPath>
        <clipPath id={`${p}eyeR`}>
          <ellipse cx="235" cy="226" rx="17" ry="11" />
        </clipPath>
        <clipPath id={`${p}mclip`}>
          <path id={`${p}mc`} d="" />
        </clipPath>
      </defs>

      <rect x="92" y="318" width="216" height="230" rx="46" fill="#262420" />
      <g id={`${p}body`}>
        <path d="M30 520 C38 405 90 372 150 360 L250 360 C310 372 362 405 370 520Z" fill={coat} />
        <path d="M165 345 L235 345 L200 450Z" fill={shirt} />
        <path d="M150 360 L200 450 L168 480 L120 395Z" fill={lap} />
        <path d="M250 360 L200 450 L232 480 L280 395Z" fill={lap} />
        <path d="M168 336 L200 376 L172 388 L156 352Z" fill={shirt} />
        <path d="M232 336 L200 376 L228 388 L244 352Z" fill={shirt} />
      </g>

      <g id={`${p}head`}>
        {f ? (
          <path
            d="M112 205 C92 150 122 92 200 92 C278 92 310 150 288 205 C306 285 302 370 282 408 L118 408 C98 370 94 285 112 205Z"
            fill={hair}
          />
        ) : null}
        <rect x="172" y="318" width="56" height="48" rx="14" fill={shade} />
        <ellipse cx="121" cy="252" rx="12" ry="20" fill={shade} />
        <ellipse cx="279" cy="252" rx="12" ry="20" fill={shade} />
        <ellipse cx="200" cy="245" rx={fx} ry="98" fill={skin} />
        {!f ? (
          <path
            d="M130 290 C150 345 250 345 270 290 C262 322 238 338 200 340 C162 338 138 322 130 290Z"
            fill="#2a1a14"
            opacity=".55"
          />
        ) : null}
        <ellipse cx="150" cy="268" rx="20" ry="12" fill="#c46a50" opacity={f ? 0.35 : 0.25} />
        <ellipse cx="250" cy="268" rx="20" ry="12" fill="#c46a50" opacity={f ? 0.35 : 0.25} />
        <path
          d="M200 232 C196 252 192 262 188 270 C196 276 204 276 212 270 C208 262 204 252 200 232Z"
          fill={shade}
          opacity=".6"
        />
        <path d="M185 272 Q200 280 215 272" stroke="#7a4a30" strokeWidth="2.5" fill="none" strokeLinecap="round" />

        <g>
          <ellipse cx="165" cy="226" rx="17" ry="11" fill="#fbf7f2" />
          <g id={`${p}irL`}>
            <circle cx="165" cy="226" r="8" fill={f ? "#3a2216" : "#2b1a12"} />
            <circle cx="162" cy="223" r="2.5" fill="#fff" />
          </g>
          <rect id={`${p}lidL`} clipPath={`url(#${p}eyeL)`} x="140" y="212" width="50" height="0" fill={skin} />
        </g>

        <g>
          <ellipse cx="235" cy="226" rx="17" ry="11" fill="#fbf7f2" />
          <g id={`${p}irR`}>
            <circle cx="235" cy="226" r="8" fill={f ? "#3a2216" : "#2b1a12"} />
            <circle cx="232" cy="223" r="2.5" fill="#fff" />
          </g>
          <rect id={`${p}lidR`} clipPath={`url(#${p}eyeR)`} x="210" y="212" width="50" height="0" fill={skin} />
        </g>

        <path id={`${p}lashL`} d="M148 224 Q165 214 182 224" stroke="#1a0f0c" strokeWidth={f ? 4 : 3} fill="none" strokeLinecap="round" />
        <path id={`${p}lashR`} d="M218 224 Q235 214 252 224" stroke="#1a0f0c" strokeWidth={f ? 4 : 3} fill="none" strokeLinecap="round" />
        {f ? <path d="M146 222 l-6 -4 M254 222 l6 -4" stroke="#1a0f0c" strokeWidth="2.5" strokeLinecap="round" /> : null}

        <path
          id={`${p}bL`}
          d={f ? "M144 203 Q166 188 188 201" : "M143 205 Q165 192 188 202"}
          stroke={hair}
          strokeWidth={f ? 4.5 : 7}
          fill="none"
          strokeLinecap="round"
        />
        <path
          id={`${p}bR`}
          d={f ? "M212 201 Q234 188 256 203" : "M212 202 Q235 192 257 205"}
          stroke={hair}
          strokeWidth={f ? 4.5 : 7}
          fill="none"
          strokeLinecap="round"
        />

        <path id={`${p}mf`} d="" fill="#3a1013" />
        <g clipPath={`url(#${p}mclip)`}>
          <rect id={`${p}teeth`} x="150" y="280" width="100" height="12" fill="#f7f3ec" />
          <ellipse id={`${p}tongue`} cx="200" cy="312" rx="17" ry="8" fill="#b4505a" />
        </g>
        <path id={`${p}ml`} d="" fill="none" stroke={lip} strokeWidth={f ? 3.4 : 2.5} strokeLinejoin="round" />

        {!f ? (
          <path
            d="M160 286 C175 274 190 280 200 282 C210 280 225 274 240 286 C226 284 212 288 200 288 C188 288 174 284 160 286Z"
            fill="#1d120d"
          />
        ) : null}

        {f ? (
          <>
            <path
              d="M116 222 C98 150 140 98 205 98 C268 98 304 150 284 222 C274 188 256 166 226 160 C190 170 150 178 116 222Z"
              fill={hair}
            />
            <path d="M120 225 C110 270 110 300 120 332 L136 322 C128 290 128 250 136 216Z" fill={hair} />
            <path d="M280 225 C290 270 290 300 280 332 L264 322 C272 290 272 250 264 216Z" fill={hair} />
            <circle cx="121" cy="276" r="4" fill="#ABA673" />
            <circle cx="279" cy="276" r="4" fill="#ABA673" />
          </>
        ) : (
          <>
            <path
              d="M118 228 C96 150 138 94 200 96 C266 94 306 150 282 228 C276 198 262 176 240 166 C215 180 182 178 160 162 C140 174 124 198 118 228Z"
              fill={hair}
            />
            <path
              d="M150 112 C165 86 200 84 215 100 C230 84 262 96 262 118"
              stroke={hair}
              strokeWidth="16"
              fill="none"
              strokeLinecap="round"
            />
          </>
        )}
      </g>
    </>
  );
}

export function OfficeInterviewers({
  mode,
  activeSpeaker,
  isSpeaking,
  isListening,
  isThinking,
  analyser,
  onModeChange,
}: OfficeInterviewersProps) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const stateRef = useRef({
    mode,
    activeSpeaker,
    isSpeaking,
    isListening,
    isThinking,
    analyser,
  });
  stateRef.current = { mode, activeSpeaker, isSpeaking, isListening, isThinking, analyser };

  const animStateRef = useRef(
    CHARACTERS.map(() => ({
      mouth: 0,
      w: 1,
      blink: 0,
      closing: false,
      nextBlink: 2 + Math.random() * 2,
      gx: 0,
      gy: 0,
      nextGaze: 1,
    })),
  );

  const visibleIndices: Array<0 | 1> = mode === "panel" ? [0, 1] : [mode === "male" ? 0 : 1];

  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;

    let rafId = 0;
    let timeDomainData: Uint8Array<ArrayBuffer> | null = null;

    const getEl = (prefix: string, id: string) => svg.querySelector<SVGElement>(`#${prefix}${id}`);

    const setMouthShape = (charIdx: 0 | 1, open: number, width: number, smile: number) => {
      const char = CHARACTERS[charIdx];
      const cx = 200;
      const cy = 298;
      const hw = char.halfMouthWidth * width;
      const cY = cy - smile * 8;
      const uy = cy - 4 - open * 3;
      const g = open * 40 + (open > 0.04 ? smile * 6 : 0);
      const ly = uy + 0.5 + g;
      const d = `M${cx - hw} ${cY} Q${cx} ${uy} ${cx + hw} ${cY} Q${cx} ${ly} ${cx - hw} ${cY}Z`;

      getEl(char.prefix, "mf")?.setAttribute("d", d);
      getEl(char.prefix, "mc")?.setAttribute("d", d);
      getEl(char.prefix, "ml")?.setAttribute("d", d);

      const up = (2 * cY + 2 * uy) / 4;
      const low = (2 * cY + 2 * ly) / 4;
      getEl(char.prefix, "teeth")?.setAttribute("y", String(up - 2));
      getEl(char.prefix, "tongue")?.setAttribute("cy", String(low - 4));
      getEl(char.prefix, "tongue")?.setAttribute("ry", String(Math.max(0, Math.min(9, (low - up) * 0.35))));
    };

    const tick = (ms: number) => {
      rafId = requestAnimationFrame(tick);
      const t = ms / 1000;
      const { mode: curMode, activeSpeaker: curSpeaker, isSpeaking: speakingNow, isListening: listeningNow, isThinking: thinkingNow, analyser: curAnalyser } = stateRef.current;
      const visible: Array<0 | 1> = curMode === "panel" ? [0, 1] : [curMode === "male" ? 0 : 1];

      let audioLevel = 0;
      if (speakingNow && curAnalyser) {
        if (!timeDomainData || timeDomainData.length !== curAnalyser.frequencyBinCount) {
          timeDomainData = new Uint8Array(new ArrayBuffer(curAnalyser.frequencyBinCount));
        }
        curAnalyser.getByteTimeDomainData(timeDomainData);
        let sum = 0;
        for (let i = 0; i < timeDomainData.length; i += 1) {
          sum += Math.abs(timeDomainData[i] - 128);
        }
        audioLevel = Math.min(1, sum / timeDomainData.length / 18);
      }

      for (const idx of visible) {
        const char = CHARACTERS[idx];
        const s = animStateRef.current[idx];
        const p = char.prefix;
        const effectiveSpeaker = curMode === "panel" ? curSpeaker : idx;
        const isCharSpeaking = speakingNow && effectiveSpeaker === idx;
        const isCharListening = (speakingNow && !isCharSpeaking) || listeningNow;
        const ph = t + idx * 1.7;

        if (t > s.nextBlink && s.blink === 0 && !s.closing) {
          s.closing = true;
          s.blink = 0.01;
          s.nextBlink = t + 2 + Math.random() * 3.5;
        }
        if (s.closing) {
          s.blink += 0.4;
          if (s.blink >= 1) {
            s.blink = 1;
            s.closing = false;
          }
        } else if (s.blink > 0) {
          s.blink -= 0.3;
          if (s.blink < 0) s.blink = 0;
        }

        const lidH = 24 * s.blink;
        getEl(p, "lidL")?.setAttribute("height", String(lidH));
        getEl(p, "lidR")?.setAttribute("height", String(lidH));
        getEl(p, "lashL")?.setAttribute("d", `M148 224 Q165 ${214 + lidH * 0.9} 182 224`);
        getEl(p, "lashR")?.setAttribute("d", `M218 224 Q235 ${214 + lidH * 0.9} 252 224`);

        if (t > s.nextGaze) {
          s.gx = (Math.random() - 0.5) * 6;
          s.gy = (Math.random() - 0.5) * 3;
          s.nextGaze = t + 1 + Math.random() * 2.5;
        }
        getEl(p, "irL")?.setAttribute("transform", `translate(${s.gx} ${s.gy})`);
        getEl(p, "irR")?.setAttribute("transform", `translate(${s.gx} ${s.gy})`);

        let targetOpen = 0.08;
        let targetWidth = 1;
        let smile = 0.8;

        if (isCharSpeaking) {
          const wave = audioLevel > 0.03 ? audioLevel : 0.16 + 0.48 * Math.abs(Math.sin(t * 10.5));
          targetOpen = Math.min(0.95, wave * 0.95);
          targetWidth = 0.92 + 0.2 * Math.sin(t * 7.2);
          smile = 0.58;
        } else if (thinkingNow) {
          targetOpen = 0.04;
          smile = 0.4;
        }

        s.mouth += (targetOpen - s.mouth) * 0.45;
        s.w += (targetWidth - s.w) * 0.35;
        setMouthShape(idx, s.mouth, s.w, smile);

        const browLift = (isCharSpeaking ? -2.5 * Math.abs(Math.sin(ph * 2.4)) : 0) + (isCharListening ? -2.5 : 0) + (thinkingNow ? 2 : 0);
        getEl(p, "bL")?.setAttribute("transform", `translate(0 ${browLift})`);
        getEl(p, "bR")?.setAttribute("transform", `translate(0 ${browLift})`);

        const sway = Math.sin(ph * 0.6) + (isCharSpeaking ? Math.sin(ph * 2.2) * 0.8 : 0) + (thinkingNow ? 1.5 : 0);
        const bob = Math.sin(ph * 1.3) * 1.5 + (isCharListening ? Math.sin(ph * 3) * 2.4 : 0) + (isCharSpeaking ? Math.sin(ph * 5) : 0);
        getEl(p, "head")?.setAttribute("transform", `translate(0 ${bob}) rotate(${sway} 200 360)`);
        getEl(p, "body")?.setAttribute("transform", `translate(0 ${Math.sin(ph * 1.3) * 1.2})`);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [mode]);

  const activeName = mode === "panel" ? (activeSpeaker === 0 ? "Bharath" : "Bhargavi") : mode === "male" ? "Bharath" : "Bhargavi";
  const statusText = isSpeaking ? `${activeName} speaking` : isThinking ? "Thinking..." : isListening ? "Listening" : "Ready";

  return (
    <div className="flex w-full flex-col gap-3">
      <div className="relative overflow-hidden rounded-2xl border border-[#AB8A73]/30 bg-[#1a1714] shadow-lg">
        <svg ref={svgRef} viewBox="0 0 640 480" role="img" aria-label="Animated AI interviewers in an office" className="block h-auto w-full">
          <defs>
            <linearGradient id="officeWall" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#dfd8cf" />
              <stop offset="1" stopColor="#c7beb2" />
            </linearGradient>
            <linearGradient id="officeSky" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#b7c6b4" />
              <stop offset="1" stopColor="#ebe7df" />
            </linearGradient>
            <linearGradient id="officeDesk" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#AB8A73" />
              <stop offset="1" stopColor="#695140" />
            </linearGradient>
          </defs>

          <rect width="640" height="480" fill="url(#officeWall)" />

          {/* Window */}
          <rect x="30" y="40" width="190" height="230" fill="url(#officeSky)" stroke="#9a9387" strokeWidth="6" />
          <g fill="#94AB73" opacity=".55">
            <rect x="40" y="170" width="30" height="100" />
            <rect x="75" y="140" width="38" height="130" />
            <rect x="118" y="185" width="26" height="85" />
            <rect x="150" y="120" width="34" height="150" />
            <rect x="188" y="165" width="26" height="105" />
          </g>
          <g stroke="#ffffff" strokeOpacity=".5" strokeWidth="3">
            <path d="M30 70H220M30 95H220M30 120H220M30 145H220M30 170H220M30 195H220M30 220H220M30 245H220" />
          </g>

          {/* Bookshelf */}
          <rect x="486" y="50" width="130" height="220" fill="#644e3d" />
          <rect x="492" y="56" width="118" height="100" fill="#3f3126" />
          <rect x="492" y="162" width="118" height="102" fill="#3f3126" />
          <g>
            <rect x="498" y="80" width="10" height="76" fill="#AB8A73" />
            <rect x="510" y="70" width="12" height="86" fill="#94AB73" />
            <rect x="524" y="86" width="9" height="70" fill="#ABA673" />
            <rect x="535" y="74" width="14" height="82" fill="#6f8756" />
            <rect x="552" y="84" width="10" height="72" fill="#e6dfd5" />
            <rect x="565" y="68" width="13" height="88" fill="#8b6b56" />
            <rect x="580" y="82" width="22" height="74" fill="#AB8A73" />
          </g>
          <rect x="500" y="232" width="34" height="32" rx="3" fill="#e6dfd5" />
          <circle cx="517" cy="222" r="14" fill="#94AB73" />
          <circle cx="570" cy="226" r="22" fill="#f3f1ec" stroke="#444" strokeWidth="3" />
          <path d="M570 226V210M570 226L582 232" stroke="#222" strokeWidth="3" strokeLinecap="round" />

          {/* Wall clock */}
          <circle cx="320" cy="42" r="20" fill="#f6f4ee" stroke="#3f362d" strokeWidth="3" />
          <path d="M320 42V30M320 42L330 47" stroke="#222" strokeWidth="2.5" strokeLinecap="round" />

          {/* Floor plant */}
          <path d="M50 395 L58 340 H100 L108 395Z" fill="#AB8A73" />
          <g fill="#94AB73">
            <ellipse cx="62" cy="318" rx="10" ry="28" transform="rotate(-25 62 318)" />
            <ellipse cx="80" cy="305" rx="10" ry="32" />
            <ellipse cx="98" cy="318" rx="10" ry="28" transform="rotate(25 98 318)" />
          </g>

          {/* Animated Interviewers */}
          <g>
            {visibleIndices.map((charIdx, k) => (
              <g
                key={CHARACTERS[charIdx].prefix}
                transform={
                  mode === "panel"
                    ? `translate(${k ? 318 : 58} 121) scale(.66)`
                    : "translate(120 -20)"
                }
              >
                <CharacterRig spec={CHARACTERS[charIdx]} />
              </g>
            ))}
          </g>

          {/* Desk & Props */}
          <rect x="0" y="395" width="640" height="85" fill="url(#officeDesk)" />
          <rect x="0" y="395" width="640" height="5" fill="#c7a992" />
          <rect x="0" y="400" width="640" height="14" fill="#000" opacity=".18" />
          <rect x="478" y="316" width="132" height="84" rx="6" fill="#d5cfc6" />
          <rect x="478" y="316" width="132" height="84" rx="6" fill="none" stroke="#9e968b" strokeWidth="2" />
          <circle cx="544" cy="358" r="7" fill="#ebe7e0" />
          <path d="M60 396 v-26 h26 v26 z" fill="#f4f4f1" />
          <path d="M86 378 q12 0 12 9 q0 9 -12 9" fill="none" stroke="#f4f4f1" strokeWidth="4" />
          <path d="M205 424 L290 420 L300 456 L212 462Z" fill="#f2ecd8" />
          <path d="M300 430 L360 426" stroke="#2f2a24" strokeWidth="3" strokeLinecap="round" />

          {/* Nameplates */}
          <g>
            {visibleIndices.map((charIdx, k) => {
              const x = mode === "panel" ? (k ? 450 : 190) : 320;
              const speakingThis = isSpeaking && (mode !== "panel" || activeSpeaker === charIdx);
              return (
                <g key={CHARACTERS[charIdx].name}>
                  <rect
                    x={x - 46}
                    y="436"
                    width="92"
                    height="24"
                    rx="4"
                    fill="#1d1a16"
                    stroke={speakingThis ? "#94AB73" : "#AB8A73"}
                    strokeWidth={speakingThis ? 2 : 1}
                  />
                  <text x={x} y="452" textAnchor="middle" fontSize="12" fill="#f5efea" fontFamily="system-ui,sans-serif">
                    {CHARACTERS[charIdx].name}
                  </text>
                </g>
              );
            })}
          </g>
        </svg>

        <div className="absolute left-3 top-3 flex items-center gap-2 rounded-full border border-[#AB8A73]/30 bg-[#141210]/85 px-3 py-1 text-[11px] font-medium text-[#f5efea] backdrop-blur">
          <span
            className={`h-2 w-2 rounded-full ${
              isSpeaking ? "bg-[#94AB73] animate-pulse" : isThinking ? "bg-[#ABA673]" : "bg-[#AB8A73]"
            }`}
          />
          <span>AI-powered mentor · {statusText}</span>
        </div>
      </div>

      {onModeChange ? (
        <div className="grid grid-cols-3 gap-1.5 rounded-xl border border-[#AB8A73]/25 bg-[#191612] p-1" role="group" aria-label="Select interviewer">
          {(
            [
              { id: "panel", label: "Both (Panel)" },
              { id: "male", label: "Male · Bharath" },
              { id: "female", label: "Female · Bhargavi" },
            ] as const
          ).map((opt) => {
            const active = mode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                aria-pressed={active}
                onClick={() => onModeChange(opt.id)}
                className={`rounded-lg px-2 py-1.5 text-xs font-medium transition ${
                  active
                    ? "bg-[#AB8A73] text-[#17130f] shadow-sm"
                    : "text-[#cfc4b8] hover:bg-[#AB8A73]/15 hover:text-[#f5efea]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
