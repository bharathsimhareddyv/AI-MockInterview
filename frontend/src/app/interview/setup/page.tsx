"use client";

/**
 * @file frontend/src/app/interview/setup/page.tsx
 * Session setup — choose mode, interviewer, level, topics and length, with a
 * live 3D preview of the chosen interviewer and a sticky session summary.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { StudentShell } from "@/components/atelier/Shells";
import { PERSONAS, StageSlot } from "@/components/atelier/StageSlot";
import { Tile3D, type Tile3DTone } from "@/components/atelier/Tile3D";
import { Alert, Button, Card, Chip, Eyebrow, Segmented, cx } from "@/components/atelier/ui";
import { useAuth } from "@/contexts/AuthContext";
import { createInterview } from "@/lib/api";

type Mode = "interview" | "mentor_class" | "mixed" | "communication";
type Interviewer = "panel" | "male" | "female";
type Difficulty = "beginner" | "intermediate" | "advanced";

const MODES: Array<{ id: Mode; title: string; text: string; icon: "play" | "book" | "users" | "grid"; tone: Tile3DTone }> = [
  { id: "interview", title: "Interview", text: "Realistic questions, follow-ups and a scored report.", icon: "play", tone: "ink" },
  { id: "mentor_class", title: "Mentor class", text: "Learn a topic step by step with live notes.", icon: "book", tone: "clay" },
  { id: "communication", title: "Communication", text: "Introductions, STAR stories and fluent English.", icon: "users", tone: "moss" },
  { id: "mixed", title: "Mixed", text: "A bit of teaching, a bit of interviewing.", icon: "grid", tone: "stage" },
];

const DURATIONS = [15, 30, 45, 60, 90];

export default function InterviewSetupPage() {
  return <RouteGuard nav={false}><SetupContent /></RouteGuard>;
}

function SetupContent() {
  const router = useRouter();
  const { user, accessToken, logout } = useAuth();
  const technologies = user?.technologies ?? [];
  const [selected, setSelected] = useState(technologies.slice(0, 1).map((item) => item.name));
  const [mode, setMode] = useState<Mode>("interview");
  const [interviewer, setInterviewer] = useState<Interviewer>(user?.preferredInterviewer ?? "panel");
  const [difficulty, setDifficulty] = useState<Difficulty>("intermediate");
  const [duration, setDuration] = useState(30);
  const [recordingConsent, setRecordingConsent] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const param = new URLSearchParams(window.location.search).get("mode");
    if (param === "communication" || param === "mentor_class" || param === "mixed" || param === "interview") {
      setMode(param);
    }
  }, []);

  const split = useMemo(() => {
    const topics =
      selected.length > 0
        ? selected
        : [mode === "communication" ? "Communication" : "Mixed"];
    const base = Math.floor(duration / topics.length);
    const remainder = duration - base * topics.length;
    return topics.map((techName, index) => ({ techName, minutes: base + (index < remainder ? 1 : 0) }));
  }, [duration, mode, selected]);

  const canSubmit = Boolean(accessToken) && (selected.length > 0 || mode === "communication");
  const planning = Boolean(status?.startsWith("Creating"));

  async function submit() {
    if (!accessToken) return;
    if (selected.length === 0 && mode !== "communication") {
      setError("Choose at least one technology");
      return;
    }
    setError(null);
    setStatus("Creating your plan with Avik…");
    try {
      const result = await createInterview(accessToken, { mode, difficulty, durationMin: duration, timeSplit: split, recordingConsent });
      setStatus("Interview ready. Opening interview room...");
      router.push(`/interview/${result.interview._id}?interviewer=${interviewer}`);
    } catch (submitError) {
      setStatus(null);
      setError(submitError instanceof Error ? submitError.message : "Could not create interview");
    }
  }

  const toggleTech = (name: string) =>
    setSelected((current) => (current.includes(name) ? current.filter((item) => item !== name) : [...current, name]));

  const signOut = async () => { await logout(); window.location.assign("/auth/login"); };

  return (
    <StudentShell active="/interview/setup" userName={user?.name || "Student"} onSignOut={() => void signOut()}>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        <Link href="/dashboard" className="text-sm text-taupe hover:text-ink">← Home</Link>
        <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <Eyebrow tone="clay">New session</Eyebrow>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Set up your session</h1>
            <p className="mt-2 max-w-xl text-taupe">Pick what you want to practise. Avik and Arvi build the plan around your topics and level.</p>
          </div>
        </div>

        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-6">
            {/* 1 · Mode */}
            <Card className="p-5 sm:p-6">
              <StepTitle n="01" title="What kind of session?" />
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {MODES.map((item) => (
                  <button key={item.id} type="button" onClick={() => setMode(item.id)} aria-pressed={mode === item.id}
                    className={cx("flex items-start gap-4 rounded-2xl border p-4 text-left transition-colors", mode === item.id ? "border-ink bg-canvas ring-1 ring-ink" : "border-line bg-white hover:border-ink/30")}>
                    <Tile3D icon={item.icon} tone={item.tone} size={42} />
                    <span className="min-w-0">
                      <span className="block font-jakarta font-semibold text-ink">{item.title}</span>
                      <span className="mt-0.5 block text-sm leading-snug text-taupe">{item.text}</span>
                    </span>
                  </button>
                ))}
              </div>
            </Card>

            {/* 2 · Interviewer */}
            <Card className="p-5 sm:p-6">
              <StepTitle n="02" title="Who interviews you?" />
              <div className="mt-5 grid gap-3 sm:grid-cols-3">
                {(["panel", "male", "female"] as const).map((id) => {
                  const persona = PERSONAS[id];
                  const active = interviewer === id;
                  return (
                    <button key={id} type="button" onClick={() => setInterviewer(id)} aria-pressed={active}
                      className={cx("rounded-2xl border p-4 text-left transition-colors", active ? "border-ink bg-canvas ring-1 ring-ink" : "border-line bg-white hover:border-ink/30")}>
                      <span className="flex items-center justify-between">
                        <span className="font-jakarta font-semibold text-ink">{persona.name}</span>
                        <span className={cx("grid h-5 w-5 place-items-center rounded-full border text-[10px]", active ? "border-ink bg-ink text-canvas" : "border-ink/20")}>{active ? "✓" : ""}</span>
                      </span>
                      <span className="mt-0.5 block text-xs font-medium text-clay">{persona.role}</span>
                      <span className="mt-2 block text-sm leading-snug text-taupe">{persona.blurb}</span>
                    </button>
                  );
                })}
              </div>
            </Card>

            {/* 3 · Topics + level */}
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <StepTitle n="03" title="Topics and level" />
                <Segmented label="Difficulty" value={difficulty} onChange={setDifficulty} size="sm"
                  options={[{ value: "beginner", label: "Beginner" }, { value: "intermediate", label: "Intermediate" }, { value: "advanced", label: "Advanced" }]} />
              </div>
              <p className="mt-2 text-sm text-taupe">
                {mode === "communication" ? "Optional for communication sessions." : "Choose one or more technologies from your profile."}
              </p>
              {technologies.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {technologies.map((technology) => {
                    const on = selected.includes(technology.name);
                    return (
                      <button key={technology.techId} type="button" onClick={() => toggleTech(technology.name)} aria-pressed={on}
                        className={cx("inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm font-medium transition-colors", on ? "border-ink bg-ink text-canvas" : "border-line bg-white text-ink hover:border-ink/30")}>
                        {on ? "✓" : "+"} {technology.name}
                        <span className={cx("font-mono text-[11px] capitalize", on ? "text-canvas/70" : "text-taupe")}>{technology.selfLevel}</span>
                      </button>
                    );
                  })}
                </div>
              ) : null}
              {technologies.length === 0 && mode !== "communication" ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#A66A12]/25 bg-[#FBF3E4] px-4 py-3 text-sm text-[#7A4E0D]">
                  Add technologies to your profile before starting.
                  <Link href="/profile" className="font-medium underline underline-offset-4">Go to profile</Link>
                </div>
              ) : null}
            </Card>

            {/* 4 · Length */}
            <Card className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <StepTitle n="04" title="How long?" />
                <span className="font-mono text-2xl text-ink">{duration}<span className="ml-1 text-sm text-taupe">min</span></span>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                {DURATIONS.map((value) => (
                  <button key={value} type="button" onClick={() => setDuration(value)}
                    className={cx("rounded-xl border px-3.5 py-1.5 font-mono text-sm transition-colors", duration === value ? "border-ink bg-ink text-canvas" : "border-line bg-white text-ink hover:border-ink/30")}>
                    {value}m
                  </button>
                ))}
              </div>
              <input aria-label="Duration in minutes" className="mt-5 w-full accent-[#323232]" type="range" min="10" max="120" step="5"
                value={duration} onChange={(event) => setDuration(Number(event.target.value))} />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-taupe"><span>10m</span><span>120m</span></div>
            </Card>
          </div>

          {/* Summary */}
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <Card className="overflow-hidden">
              <StageSlot persona={interviewer} key={interviewer} className="aspect-[4/3] w-full" rounded="rounded-none"
                label={<span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-clay" />{PERSONAS[interviewer].name} · {PERSONAS[interviewer].role}</span>} />
              <div className="p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-taupe">Your session</p>
                <dl className="mt-3 divide-y divide-line text-sm">
                  <Row label="Mode" value={MODES.find((item) => item.id === mode)?.title} />
                  <Row label="Interviewer" value={PERSONAS[interviewer].name} />
                  <Row label="Level" value={<span className="capitalize">{difficulty}</span>} />
                  <Row label="Length" value={<span className="font-mono">{duration} min</span>} />
                </dl>
                <div className="mt-4 rounded-xl border border-line bg-canvas p-3.5">
                  <p className="text-xs font-medium text-taupe">Time split</p>
                  <div className="mt-2 space-y-1.5">
                    {split.map((item) => (
                      <div key={item.techName}>
                        <div className="flex justify-between text-sm"><span className="truncate">{item.techName}</span><span className="font-mono text-taupe">{item.minutes}m</span></div>
                        <div className="mt-1 h-1 overflow-hidden rounded-full bg-ink/[0.07]"><div className="h-full rounded-full bg-ink" style={{ width: `${(item.minutes / duration) * 100}%` }} /></div>
                      </div>
                    ))}
                  </div>
                </div>

                <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm text-ink">
                  <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#323232]" checked={recordingConsent} onChange={(event) => setRecordingConsent(event.target.checked)} />
                  <span>Allow this session to be recorded for playback and evaluation.</span>
                </label>

                <div className="mt-4 space-y-2">
                  {error ? <Alert onClose={() => setError(null)}>{error}</Alert> : null}
                  {status ? <Alert tone="success">{status}</Alert> : null}
                </div>

                <Button size="lg" className="mt-4 w-full" onClick={() => void submit()} disabled={!canSubmit} loading={planning}>
                  {planning ? "Planning…" : "Start session →"}
                </Button>
                {selected.length > 0 ? <div className="mt-3 flex flex-wrap gap-1.5">{selected.map((name) => <Chip key={name}>{name}</Chip>)}</div> : null}
              </div>
            </Card>
          </aside>
        </div>
      </main>
    </StudentShell>
  );
}

function StepTitle({ n, title }: { n: string; title: string }) {
  return (
    <h2 className="flex items-center gap-3 text-lg font-semibold text-ink">
      <span className="font-mono text-sm text-clay">{n}</span>{title}
    </h2>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="flex items-center justify-between py-2"><dt className="text-taupe">{label}</dt><dd className="font-medium text-ink">{value}</dd></div>;
}
