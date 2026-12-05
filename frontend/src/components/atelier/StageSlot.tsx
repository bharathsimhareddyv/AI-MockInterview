"use client";

/**
 * 3D stage container (#DDD0C8) with a `data-slot="3d-stage"` mount point.
 * - `children` replaces the default content (mount your own canvas there).
 * - The real-time TalkingHead engine (/avatar/engine.html) renders the 3D
 *   models (Avik: /avatar/avik.glb, Arvi: /avatar/arvi.glb, built from /gbl).
 *   `live={false}` only defers mounting (e.g. static previews); no 2D fallback.
 * The engine canvas is transparent, so the beige stage shows through.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cx, StatusDot } from "./ui";

export type Persona = "male" | "female" | "panel";
type Person = "male" | "female";

export const PERSONAS: Record<Persona, { name: string; role: string; blurb: string }> = {
  male: { name: "Avik", role: "Technical lead", blurb: "Direct, structured, digs into fundamentals and follow-ups." },
  female: { name: "Arvi", role: "HR & communication", blurb: "Warm, probing, focuses on clarity and behavioural answers." },
  panel: { name: "Panel", role: "Avik + Arvi", blurb: "Both interviewers take turns, like a real two-person panel." },
};

const MODEL: Record<Person, string> = { male: "/avatar/avik.glb", female: "/avatar/arvi.glb" };

function LiveAvatar({ person, greet, onState }: { person: Person; greet?: boolean; onState?: (state: "loading" | "ready" | "error") => void }) {
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  useEffect(() => {
    const send = (message: Record<string, unknown>) => frameRef.current?.contentWindow?.postMessage({ source: "mentor-avatar-host", ...message }, "*");
    const onMessage = (event: MessageEvent) => {
      if (event.source !== frameRef.current?.contentWindow || event.data?.source !== "mentor-avatar") return;
      if (event.data.type === "ready" && !requested) { requested = true; send({ type: "load", url: new URL(MODEL[person], window.location.origin).href, body: person === "female" ? "F" : "M", view: "upper", mood: "happy", scene: "laptop" }); }
      if (event.data.type === "loaded") { setState("ready"); if (greet) setTimeout(() => send({ type: "greet" }), 600); }
      if (event.data.type === "error") setState("error");
    };
    let requested = false;
    window.addEventListener("message", onMessage);
    // The iframe may have announced "ready" before this listener existed (server-rendered HTML).
    send({ type: "ping" });
    return () => window.removeEventListener("message", onMessage);
  }, [person, greet]);

  const onStateRef = useRef(onState);
  onStateRef.current = onState;
  useEffect(() => { onStateRef.current?.(state); }, [state]);

  return (
    <div className="relative h-full w-full">
      {state === "loading" ? <Loading3D /> : null}
      {state === "error" ? <p className="absolute inset-0 grid place-items-center text-center text-xs font-medium text-ink">3D unavailable</p> : null}
      {state !== "error" ? (
        <iframe ref={frameRef} src="/avatar/engine.html" title={`${PERSONAS[person].name}, live 3D interviewer`} allow="autoplay"
          className={cx("absolute inset-0 h-full w-full border-0 bg-transparent transition-opacity duration-700", state === "ready" ? "opacity-100" : "opacity-0")} />
      ) : null}
    </div>
  );
}

function Loading3D() {
  return (
    <div className="absolute inset-0 grid place-items-center" aria-label="Loading 3D model">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-ink/20 border-t-ink" />
    </div>
  );
}

export function StageSlot({ persona = "panel", live = true, greet = false, label, status, className, children, rounded = "rounded-3xl" }: {
  persona?: Persona;
  live?: boolean;
  greet?: boolean;
  /** Small caption in the top-left corner. */
  label?: ReactNode;
  /** Status pill in the top-right corner. Defaults to an "online" indicator when live. */
  status?: ReactNode;
  className?: string;
  children?: ReactNode;
  rounded?: string;
}) {
  const people: Person[] = persona === "panel" ? ["male", "female"] : [persona];
  const [ready, setReady] = useState(false);
  return (
    <div className={cx("relative isolate overflow-hidden bg-stage", rounded, className)}>
      {/* Architectural floor line + soft vignette, no shadows. */}
      <div aria-hidden className="absolute inset-x-0 bottom-0 h-[22%] bg-gradient-to-t from-[#CFC0B6] to-transparent" />
      <div aria-hidden className="absolute inset-0 opacity-[0.35]" style={{ backgroundImage: "radial-gradient(circle at 1px 1px, rgba(50,50,50,0.09) 1px, transparent 0)", backgroundSize: "22px 22px" }} />
      <div data-slot="3d-stage" data-persona={persona} className="absolute inset-0 flex items-end justify-center">
        {children ?? (
          <div className={cx("flex h-full w-full items-end justify-center", people.length > 1 && "gap-0")}>
            {people.map((person) => (
              <div key={person} className={cx("relative h-[94%] max-h-[640px]", people.length > 1 ? "w-1/2 max-w-[340px]" : live ? "w-full" : "w-full max-w-[520px]")}>
                {live ? <LiveAvatar person={person} greet={greet && person === people[0]} onState={person === people[0] ? (state) => setReady(state === "ready") : undefined} /> : <Loading3D />}
              </div>
            ))}
          </div>
        )}
      </div>
      {label ? <div className="absolute left-3 top-3 z-10 rounded-full bg-white/80 px-2.5 py-1 text-xs font-medium text-ink backdrop-blur">{label}</div> : null}
      <div className="absolute right-3 top-3 z-10">
        {status ?? (live ? (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/80 px-2.5 py-1 text-xs font-medium text-ink backdrop-blur">
            <StatusDot tone={ready ? "moss" : "taupe"} pulse={ready} />
            <span className="font-mono text-[11px]">{ready ? "LIVE 3D" : "LOADING"}</span>
          </span>
        ) : null)}
      </div>
    </div>
  );
}
