"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { useAuth } from "@/contexts/AuthContext";
import { createInterview } from "@/lib/api";

export default function InterviewSetupPage() {
  return <RouteGuard><SetupContent /></RouteGuard>;
}

function SetupContent() {
  const router = useRouter();
  const { user, accessToken } = useAuth();
  const technologies = user?.technologies ?? [];
  const [selected, setSelected] = useState(technologies.slice(0, 1).map((item) => item.name));
  const [mode, setMode] = useState<"interview" | "mentor_class" | "mixed" | "communication">("interview");
  const [interviewer, setInterviewer] = useState<"panel" | "male" | "female">("panel");
  const [difficulty, setDifficulty] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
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

  async function submit() {
    if (!accessToken) return;
    if (selected.length === 0 && mode !== "communication") {
      setError("Choose at least one technology");
      return;
    }
    setError(null);
    setStatus("Creating your plan with Bharath…");
    try {
      const result = await createInterview(accessToken, { mode, difficulty, durationMin: duration, timeSplit: split, recordingConsent });
      setStatus("Interview ready. Opening interview room...");
      router.push(`/interview/${result.interview._id}?interviewer=${interviewer}`);
    } catch (submitError) {
      setStatus(null);
      setError(submitError instanceof Error ? submitError.message : "Could not create interview");
    }
  }

  return (
    <main className="min-h-screen p-6 text-[#EEF2FF] sm:p-8">
      <div className="mx-auto max-w-3xl">
        <Link href="/dashboard" className="text-sm text-[#8B5CF6] hover:text-[#22D3EE]">← Dashboard</Link>
        <div className="glass-card mt-5 p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#34D399]">AI-powered mentor studio</p>
          <h1 className="mt-2 text-3xl font-bold text-[#EEF2FF]">Configure Your Session</h1>
          <p className="mt-2 text-sm text-[#9AA6C8]">
            Choose your coaching mode, interviewer (Bharath, Bhargavi, or Panel), and topics.
          </p>

          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            <div>
              <label className="label">Mode</label>
              <select
                className="input-field mt-2 w-full"
                value={mode}
                onChange={(event) => setMode(event.target.value as typeof mode)}
              >
                <option value="interview">Interview</option>
                <option value="mentor_class">Mentor class</option>
                <option value="communication">Communication session</option>
                <option value="mixed">Mixed</option>
              </select>
            </div>
            <div>
              <label className="label">Difficulty</label>
              <select
                className="input-field mt-2 w-full"
                value={difficulty}
                onChange={(event) => setDifficulty(event.target.value as typeof difficulty)}
              >
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </select>
            </div>
          </div>

          <div className="mt-6">
            <label className="label">Interviewer</label>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {(
                [
                  { id: "panel", label: "Both (Panel)" },
                  { id: "male", label: "Male (Bharath)" },
                  { id: "female", label: "Female (Bhargavi)" },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setInterviewer(opt.id)}
                  className={`rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                    interviewer === opt.id
                      ? "border-[#8B5CF6] bg-[#8B5CF6] text-[#0B1020]"
                      : "border-[#8B5CF6]/30 bg-[#0E1428] text-[#C7D2FE] hover:border-[#22D3EE]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-8">
            <label className="label">
              Technologies {mode === "communication" ? "(optional for Communication session)" : ""}
            </label>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {technologies.map((technology) => (
                <label
                  key={technology.techId}
                  className={`cursor-pointer rounded-xl border p-3 text-sm transition ${
                    selected.includes(technology.name)
                      ? "border-[#34D399] bg-[#34D399]/15 text-[#ECFDF5]"
                      : "border-[#8B5CF6]/25 bg-[#0E1428] text-[#C7D2FE]"
                  }`}
                >
                  <input
                    type="checkbox"
                    className="mr-2 accent-[#34D399]"
                    checked={selected.includes(technology.name)}
                    onChange={(event) =>
                      setSelected((current) =>
                        event.target.checked
                          ? [...current, technology.name]
                          : current.filter((name) => name !== technology.name),
                      )
                    }
                  />
                  {technology.name}
                  <span className="ml-2 text-xs text-[#6B7699]">{technology.selfLevel}</span>
                </label>
              ))}
            </div>
            {technologies.length === 0 && mode !== "communication" && (
              <p className="mt-2 text-sm text-amber-300">Add technologies to your profile before starting.</p>
            )}
          </div>

          <div className="mt-6">
            <label className="label">Duration: {duration} minutes</label>
            <input
              className="mt-3 w-full accent-[#34D399]"
              type="range"
              min="10"
              max="120"
              step="5"
              value={duration}
              onChange={(event) => setDuration(Number(event.target.value))}
            />
            <div className="mt-3 rounded-xl border border-[#8B5CF6]/25 bg-[#0E1428] p-4 text-sm">
              <p className="mb-2 text-[#22D3EE]">Time split</p>
              {split.map((item) => (
                <div key={item.techName} className="flex justify-between">
                  <span>{item.techName}</span>
                  <span>{item.minutes} min</span>
                </div>
              ))}
            </div>
          </div>

          <label className="mt-6 flex gap-3 text-sm text-slate-300">
            <input
              type="checkbox"
              checked={recordingConsent}
              onChange={(event) => setRecordingConsent(event.target.checked)}
            />
            Allow this session to be recorded for playback and evaluation.
          </label>

          {error && <p className="mt-5 text-sm text-red-300">{error}</p>}
          {status && <p className="mt-5 text-sm text-emerald-300">{status}</p>}

          <button
            className="btn-primary mt-8 w-full"
            onClick={submit}
            disabled={!canSubmit}
          >
            {status?.startsWith("Creating") ? "Planning…" : "Start session"}
          </button>
        </div>
      </div>
    </main>
  );
}
