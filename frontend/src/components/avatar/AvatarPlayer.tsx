"use client";

import { useEffect, useState } from "react";

export type AvatarState = "idle" | "listening" | "thinking" | "speaking";

interface AvatarPlayerProps {
  state: AvatarState;
  photoUrl?: string;
  analyser?: AnalyserNode | null;
}

export function AvatarPlayer({ state, photoUrl, analyser }: AvatarPlayerProps) {
  const [blink, setBlink] = useState(false);
  const [mouthOpen, setMouthOpen] = useState(0);
  const [gaze, setGaze] = useState({ x: 0, y: 0 });

  useEffect(() => {
    const timer = window.setTimeout(() => setBlink(true), 2600 + Math.random() * 2200);
    const reset = window.setTimeout(() => setBlink(false), 2720 + Math.random() * 2200);
    return () => { window.clearTimeout(timer); window.clearTimeout(reset); };
  }, [blink]);

  useEffect(() => {
    const moveGaze = () => setGaze({ x: Math.round((Math.random() - 0.5) * 5), y: Math.round((Math.random() - 0.5) * 3) });
    moveGaze();
    const timer = window.setInterval(moveGaze, 1800 + Math.random() * 1600);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!analyser || state !== "speaking") { setMouthOpen(0); return; }
    const values = new Uint8Array(analyser.frequencyBinCount);
    let frame = 0;
    const tick = () => {
      analyser.getByteTimeDomainData(values);
      const average = values.reduce((sum, value) => sum + Math.abs(value - 128), 0) / values.length;
      setMouthOpen(Math.min(1, average / 22));
      frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [analyser, state]);

  const speaking = state === "speaking";
  const stateLabel = speaking ? "Speaking" : state === "thinking" ? "Thinking" : state === "listening" ? "Listening" : "Ready";
  const avatarStyle = { "--mouth-open": mouthOpen, "--gaze-x": `${gaze.x}px`, "--gaze-y": `${gaze.y}px` } as React.CSSProperties;

  return (
    <div className={`bharath-avatar flex flex-col items-center gap-4 ${speaking ? "is-speaking" : ""} ${state === "thinking" ? "is-thinking" : ""}`} style={avatarStyle}>
      <div className="relative">
        <div className="bharath-aura" aria-hidden="true" />
        <div className="bharath-ring relative rounded-full p-1">
          <span className="bharath-ring__inner" aria-hidden="true" />
          <div className="bharath-portrait relative h-52 w-52 overflow-hidden rounded-full border-4 border-slate-950 bg-slate-800">
            {photoUrl ? <img src={photoUrl} alt="Bharath, AI interviewer" className={`h-full w-full object-cover ${blink ? "is-blinking" : ""}`} onError={(event) => { event.currentTarget.style.display = "none"; }} /> : <div className="flex h-full w-full items-center justify-center text-6xl" aria-hidden="true">🧑🏽‍💻</div>}
            <span className="bharath-scanline" aria-hidden="true" />
            <span className="bharath-mouth" aria-hidden="true" />
            {speaking ? <div className="bharath-waveform" aria-label="Bharath is speaking">{[0, 1, 2, 3, 4].map((bar) => <span key={bar} style={{ animationDelay: `${bar * 80}ms` }} />)}</div> : null}
          </div>
          <span className="absolute bottom-2 right-2 h-4 w-4 rounded-full border-2 border-slate-950 bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,.9)]" />
        </div>
      </div>
      <div className="text-center">
        <p className="text-lg font-semibold text-white">Bharath</p>
        <p className="text-xs uppercase tracking-[.22em] text-cyan-300">AI interviewer</p>
        <p className="mt-2 text-sm text-slate-400">{stateLabel}</p>
      </div>
    </div>
  );
}
