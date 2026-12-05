"use client";

/**
 * Interview stage with Avik and/or Arvi as real-time 3D models
 * (TalkingHead engine in an iframe, models in /avatar/avik.glb and
 * /avatar/arvi.glb, built from the Tripo models in /gbl).
 * - Lip movement and talking hand gestures follow the live interviewer
 *   audio via the AnalyserNode (or a speech-like rhythm for browser TTS).
 * - The beige 3D stage (#DDD0C8) shows through the transparent canvas.
 */
import { useEffect, useRef, useState } from "react";

export type InterviewerMode = "panel" | "male" | "female";
export type AvatarState = "idle" | "listening" | "thinking" | "speaking";
type MentorPerson = "male" | "female";
type MentorMood = "idle" | "listening" | "thinking" | "speaking";

interface MentorStageProps {
  mode: InterviewerMode;
  /** 0 = Avik, 1 = Arvi (who is talking in panel mode). */
  activeSpeaker: 0 | 1;
  isSpeaking: boolean;
  isListening: boolean;
  isThinking: boolean;
  analyser?: AnalyserNode | null;
  onModeChange?: (mode: InterviewerMode) => void;
  compact?: boolean;
  /** Wave and smile once the models have loaded. */
  greet?: boolean;
}

const names: Record<MentorPerson, string> = { male: "Avik", female: "Arvi" };
const modelUrls: Record<MentorPerson, string> = { male: "/avatar/avik.glb", female: "/avatar/arvi.glb" };

function Mentor3DFrame({ person, mood, levelRef, greet }: { person: MentorPerson; mood: MentorMood; levelRef: React.MutableRefObject<number>; greet: boolean }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const send = (message: Record<string, unknown>) => frameRef.current?.contentWindow?.postMessage({ source: "mentor-avatar-host", ...message }, "*");

  useEffect(() => {
    setState("loading");
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow || event.data?.source !== "mentor-avatar") return;
      if (event.data.type === "ready" && !requested) { requested = true; send({ type: "load", url: new URL(modelUrls[person], window.location.origin).href, body: person === "female" ? "F" : "M", view: "upper", scene: "desk" }); }
      if (event.data.type === "loaded") { setState("ready"); if (greet) setTimeout(() => send({ type: "greet" }), 500); }
      if (event.data.type === "error") setState("error");
    };
    let requested = false;
    window.addEventListener("message", onMessage);
    // The iframe may have announced "ready" before this listener existed (server-rendered HTML).
    send({ type: "ping" });
    return () => window.removeEventListener("message", onMessage);
  }, [person, greet, attempt]);

  // Stream the live voice level to the 3D mouth (~20 updates per second).
  useEffect(() => {
    if (state !== "ready") return;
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
  }, [state, mood, levelRef]);

  useEffect(() => {
    if (state !== "ready") return;
    if (mood === "listening") send({ type: "listen" });
    send({ type: "mood", mood: mood === "thinking" ? "neutral" : "happy" });
  }, [state, mood]);

  return (
    <div className="relative h-full w-full">
      {state === "loading" ? (
        <div className="absolute inset-0 grid place-items-center">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-[#323232]/20 border-t-[#323232]" aria-label="Loading 3D model" />
        </div>
      ) : null}
      {state === "error" ? (
        <button type="button" onClick={() => setAttempt((value) => value + 1)} className="absolute inset-0 grid place-items-center text-center text-xs font-medium text-[#323232]">
          3D unavailable<br /><span className="text-[#6E6A66]">Tap to retry</span>
        </button>
      ) : (
        <iframe key={attempt} ref={frameRef} src="/avatar/engine.html" title={`${names[person]}, live 3D interviewer`} allow="autoplay"
          className={`absolute inset-0 h-full w-full border-0 bg-transparent transition-opacity duration-500 ${state === "ready" ? "opacity-100" : "opacity-0"}`} />
      )}
    </div>
  );
}

function Seat({ person, mood, dimmed, levelRef, compact, greet }: { person: MentorPerson; mood: MentorMood; dimmed: boolean; levelRef: React.MutableRefObject<number>; compact: boolean; greet: boolean }) {
  const talking = mood === "speaking";
  return (
    <div className={`flex flex-col items-center gap-2 ${dimmed ? "opacity-60" : ""}`}>
      <div className={`relative overflow-hidden rounded-2xl border bg-[#DDD0C8] ${talking ? "border-[#C86D51]" : "border-[#323232]/10"} ${compact ? "h-28 w-24" : "h-56 w-44 sm:h-72 sm:w-56"}`}>
        <div aria-hidden className="absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-t from-[#CFC0B6] to-transparent" />
        <Mentor3DFrame person={person} mood={mood} levelRef={levelRef} greet={greet} />
      </div>
      <span className={`inline-flex items-center gap-1.5 rounded-full border bg-white px-2.5 py-1 text-xs font-medium text-[#323232] ${talking ? "border-[#C86D51]/50" : "border-[#323232]/10"}`}>
        {talking
          ? <span className="flex h-3 items-end gap-0.5">{[0, 1, 2, 3].map((i) => <span key={i} className="w-0.5 animate-pulse rounded-full bg-[#C86D51]" style={{ height: `${6 + ((i * 5) % 7)}px`, animationDelay: `${i * 120}ms` }} />)}</span>
          : <span className="h-1.5 w-1.5 rounded-full bg-[#2E6F40]" />}
        {names[person]}
      </span>
    </div>
  );
}

export function MentorStage({ mode, activeSpeaker, isSpeaking, isListening, isThinking, analyser, onModeChange, compact = false, greet = false }: MentorStageProps) {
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
    <div className="relative overflow-hidden rounded-3xl border border-[#323232]/10 bg-[#F5F1EC] p-4">
      <div className="relative flex items-end justify-center gap-3 pt-1 sm:gap-5">
        {people.map((person, index) => {
          const { mood, dimmed } = moodFor(person);
          return <Seat key={person} person={person} mood={mood} dimmed={dimmed} levelRef={levelRef} compact={compact} greet={greet && index === 0} />;
        })}
      </div>
      <p className={`relative mt-3 text-center font-mono text-[11px] uppercase tracking-[0.14em] ${isSpeaking ? "text-[#C86D51]" : "text-[#6E6A66]"}`}>{status}</p>
      {onModeChange ? (
        <div className="relative mt-3 flex justify-center gap-1.5">
          {(["panel", "male", "female"] as InterviewerMode[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => onModeChange(item)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${mode === item ? "border-[#323232] bg-[#323232] text-[#F5F1EC]" : "border-[#323232]/10 bg-white text-[#323232] hover:border-[#323232]/30"}`}
            >
              {item === "panel" ? "Both" : names[item]}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
