"use client";

/**
 * Interview stage with Bharath and/or Bhargavi.
 * - Uses the real-time 3D avatars (TalkingHead engine in an iframe) when
 *   /avatar/bharath.glb and /avatar/bhargavi.glb exist, otherwise the
 *   illustrated mentors.
 * - Lip movement follows the live interviewer audio via the AnalyserNode.
 * Drop-in replacement for the old OfficeInterviewers component.
 */
import { useEffect, useRef, useState } from "react";
import { MentorFigure, type MentorMood, type MentorPerson } from "./MentorFigure";

export type InterviewerMode = "panel" | "male" | "female";

interface MentorStageProps {
  mode: InterviewerMode;
  /** 0 = Bharath, 1 = Bhargavi (who is talking in panel mode). */
  activeSpeaker: 0 | 1;
  isSpeaking: boolean;
  isListening: boolean;
  isThinking: boolean;
  analyser?: AnalyserNode | null;
  onModeChange?: (mode: InterviewerMode) => void;
  compact?: boolean;
}

const names: Record<MentorPerson, string> = { male: "Bharath", female: "Bhargavi" };
const modelUrls: Record<MentorPerson, string> = { male: "/avatar/bharath.glb", female: "/avatar/bhargavi.glb" };

/** Checks once per page load whether the 3D avatar files are deployed. */
const modelAvailability: Partial<Record<MentorPerson, Promise<boolean>>> = {};
function has3DModel(person: MentorPerson) {
  modelAvailability[person] ??= fetch(modelUrls[person], { method: "HEAD" }).then((res) => res.ok && !/text\/html/.test(res.headers.get("content-type") ?? "")).catch(() => false);
  return modelAvailability[person]!;
}

function Mentor3DFrame({ person, mood, levelRef, onFail }: { person: MentorPerson; mood: MentorMood; levelRef: React.MutableRefObject<number>; onFail: () => void }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  const send = (message: Record<string, unknown>) => frameRef.current?.contentWindow?.postMessage({ source: "mentor-avatar-host", ...message }, "*");

  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow || event.data?.source !== "mentor-avatar") return;
      if (event.data.type === "ready") send({ type: "load", url: new URL(modelUrls[person], window.location.origin).href, body: person === "female" ? "F" : "M", view: "upper" });
      if (event.data.type === "loaded") setLoaded(true);
      if (event.data.type === "error") onFail();
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [person, onFail]);

  // Stream the live voice level to the 3D mouth (~20 updates per second).
  useEffect(() => {
    if (!loaded) return;
    let last = -1;
    const timer = setInterval(() => {
      const raw = levelRef.current;
      // No audio signal (e.g. browser text-to-speech): use a speech-like rhythm.
      const level = mood !== "speaking" ? 0 : raw >= 0 ? raw : 0.3 + 0.35 * Math.abs(Math.sin(Date.now() / 95)) * (Math.sin(Date.now() / 610) > -0.6 ? 1 : 0.2);
      if (Math.abs(level - last) > 0.03 || (level === 0 && last !== 0)) {
        send({ type: "level", value: level });
        last = level;
      }
    }, 50);
    return () => clearInterval(timer);
  }, [loaded, mood, levelRef]);

  useEffect(() => {
    if (!loaded) return;
    if (mood === "listening") send({ type: "listen" });
    send({ type: "mood", mood: mood === "thinking" ? "neutral" : "happy" });
  }, [loaded, mood]);

  return (
    <div className="relative h-full w-full">
      {!loaded ? <MentorFigure person={person} mood="idle" className="absolute inset-0 h-full w-full opacity-60" /> : null}
      <iframe ref={frameRef} src="/avatar/engine.html" title={`${names[person]} 3D avatar`} className={`absolute inset-0 h-full w-full border-0 bg-transparent transition-opacity duration-500 ${loaded ? "opacity-100" : "opacity-0"}`} allow="autoplay" />
    </div>
  );
}

function Seat({ person, mood, dimmed, levelRef, compact }: { person: MentorPerson; mood: MentorMood; dimmed: boolean; levelRef: React.MutableRefObject<number>; compact: boolean }) {
  const [use3D, setUse3D] = useState(false);
  useEffect(() => {
    let alive = true;
    if (!compact) void has3DModel(person).then((ok) => alive && setUse3D(ok));
    return () => { alive = false; };
  }, [person, compact]);

  const talking = mood === "speaking";
  const ring = person === "female" ? "from-pink-500 to-fuchsia-500" : "from-blue-500 to-cyan-400";
  return (
    <div className="flex flex-col items-center gap-2">
      <div className={`relative ${compact ? "h-24 w-20" : "h-44 w-32 sm:h-60 sm:w-48"}`}>
        <div className={`absolute bottom-0 left-1/2 aspect-square w-[104%] -translate-x-1/2 rounded-full bg-gradient-to-br ${ring} transition-all duration-500 ${talking ? "scale-105 opacity-60 blur-md" : "scale-95 opacity-0"}`} />
        <div className={`absolute bottom-0 left-1/2 aspect-square w-full -translate-x-1/2 overflow-hidden rounded-full border-2 ${talking ? (person === "female" ? "border-pink-400" : "border-blue-400") : "border-white/10"} ${person === "female" ? "bg-gradient-to-b from-[#3B1D4A] to-[#1A1533]" : "bg-gradient-to-b from-[#16264A] to-[#101A33]"}`} />
        <div className="absolute inset-x-0 bottom-0 h-[130%] overflow-hidden rounded-b-full">
          {use3D
            ? <Mentor3DFrame person={person} mood={mood} levelRef={levelRef} onFail={() => setUse3D(false)} />
            : <MentorFigure person={person} mood={mood} levelRef={levelRef} dimmed={dimmed} className="absolute bottom-0 left-0 h-full w-full" />}
        </div>
      </div>
      <span className={`chip ${talking ? (person === "female" ? "border-pink-400/50 bg-pink-500/15 text-pink-100" : "border-blue-400/50 bg-blue-500/15 text-blue-100") : dimmed ? "opacity-60" : ""}`}>
        {talking ? <span className="flex h-3 items-end gap-0.5">{[0, 1, 2, 3].map((i) => <span key={i} className={`w-0.5 rounded-full ${person === "female" ? "bg-pink-300" : "bg-blue-300"} animate-pulse`} style={{ height: `${6 + ((i * 5) % 7)}px`, animationDelay: `${i * 120}ms` }} />)}</span> : <span className={`h-1.5 w-1.5 rounded-full ${person === "female" ? "bg-pink-400" : "bg-blue-400"}`} />}
        {names[person]}
      </span>
    </div>
  );
}

export function MentorStage({ mode, activeSpeaker, isSpeaking, isListening, isThinking, analyser, onModeChange, compact = false }: MentorStageProps) {
  const levelRef = useRef(0);
  const people: MentorPerson[] = mode === "panel" ? ["male", "female"] : [mode];
  const speaker: MentorPerson = mode === "panel" ? (activeSpeaker === 1 ? "female" : "male") : mode;

  // Real audio loudness from the interviewer's voice stream.
  useEffect(() => {
    if (!analyser || !isSpeaking) {
      levelRef.current = isSpeaking ? -1 : 0;
      return;
    }
    const data = new Uint8Array(new ArrayBuffer(analyser.fftSize));
    let raf = 0;
    const tick = () => {
      raf = requestAnimationFrame(tick);
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i += 1) sum += Math.abs(data[i] - 128);
      levelRef.current = Math.min(1, sum / data.length / 18);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [analyser, isSpeaking]);

  const moodFor = (person: MentorPerson): { mood: MentorMood; dimmed: boolean } => {
    if (isSpeaking) return { mood: person === speaker ? "speaking" : "listening", dimmed: false };
    if (isListening) return { mood: "listening", dimmed: false };
    if (isThinking) return { mood: "thinking", dimmed: false };
    return { mood: "idle", dimmed: false };
  };

  const status = isSpeaking ? `${names[speaker]} is speaking` : isListening ? "Listening to you" : isThinking ? "Thinking…" : "Ready when you are";

  return (
    <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-b from-[#1A1F45] via-[#0F1430] to-[#0B1020] p-4">
      <div aria-hidden className="pointer-events-none absolute -top-24 left-1/2 h-56 w-56 -translate-x-1/2 rounded-full bg-violet-500/20 blur-3xl" />
      <div className="relative flex items-end justify-center gap-3 pt-2 sm:gap-6">
        {people.map((person) => {
          const { mood, dimmed } = moodFor(person);
          return <Seat key={person} person={person} mood={mood} dimmed={dimmed} levelRef={levelRef} compact={compact} />;
        })}
      </div>
      <p className={`relative mt-3 text-center text-xs font-semibold uppercase tracking-[0.18em] ${isSpeaking ? "text-cyan-300" : "text-slate-400"}`}>{status}</p>
      {onModeChange ? (
        <div className="relative mt-3 flex justify-center gap-1.5">
          {(["panel", "male", "female"] as InterviewerMode[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onModeChange(item)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${mode === item ? "border-violet-400/70 bg-violet-500/20 text-white" : "border-white/10 bg-white/[0.03] text-slate-400 hover:text-white"}`}
            >
              {item === "panel" ? "Both" : names[item]}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
