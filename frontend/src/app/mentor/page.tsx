"use client";

/**
 * @file frontend/src/app/mentor/page.tsx
 * Mentor class and Communication session launcher, with Avik & Arvi at their
 * desks on the live 3D stage.
 */

import { RouteGuard } from "@/components/auth/RouteGuard";
import { StudentShell } from "@/components/atelier/Shells";
import { StageSlot } from "@/components/atelier/StageSlot";
import { Tile3D } from "@/components/atelier/Tile3D";
import { ButtonLink, Card, Chip, Eyebrow, StatusDot } from "@/components/atelier/ui";
import { useAuth } from "@/contexts/AuthContext";

const tracks = [
  {
    href: "/interview/setup?mode=mentor_class",
    icon: "book" as const,
    tone: "clay" as const,
    title: "Mentor class",
    text: "Learn technical concepts step by step. Short spoken explanations, real-world examples and live notes you can export as a PDF.",
    points: ["Concepts explained simply", "Coding tasks when it fits", "Exportable class notes"],
    cta: "Start mentor class",
  },
  {
    href: "/interview/setup?mode=communication",
    icon: "users" as const,
    tone: "moss" as const,
    title: "Communication studio",
    text: "Practise spoken English, fluency and structured storytelling with Avik and Arvi, then get coaching on how you came across.",
    points: ["Self-introductions", "STAR answers", "Clear, confident phrasing"],
    cta: "Start communication session",
  },
];

const steps = [
  { n: "01", title: "Explain & guide", text: "Short, spoken explanations grounded in real-world examples." },
  { n: "02", title: "Speak & polish", text: "Practise introductions, STAR answers and crisp English phrasing." },
  { n: "03", title: "Practise live", text: "Try scenarios or coding tasks and save live coaching notes." },
];

export default function MentorPage() {
  return <RouteGuard nav={false}><MentorContent /></RouteGuard>;
}

function MentorContent() {
  const { user, logout } = useAuth();
  const signOut = async () => { await logout(); window.location.assign("/auth/login"); };

  return (
    <StudentShell active="/mentor" userName={user?.name || "Student"} onSignOut={() => void signOut()}>
      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
        {/* Hero */}
        <section className="grid items-center gap-8 lg:grid-cols-[1fr_1.15fr]">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-moss/15 bg-moss-soft px-3 py-1 text-xs font-medium text-moss">
              <StatusDot tone="moss" pulse /> Mentors available now
            </span>
            <h1 className="mt-5 text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl">
              Learn with your <span className="text-clay">mentors</span>, not just test.
            </h1>
            <p className="mt-4 max-w-lg text-lg leading-relaxed text-taupe">
              Learn technical concepts in Mentor Class, or sharpen how you speak in a Communication Session with Avik &amp; Arvi.
            </p>
            <div className="mt-7 flex flex-wrap gap-2">
              <ButtonLink href="/interview/setup?mode=mentor_class" size="lg">Start mentor class</ButtonLink>
              <ButtonLink href="/interview/setup?mode=communication" size="lg" variant="secondary">Communication session</ButtonLink>
            </div>
          </div>
          <Card className="p-2.5">
            <StageSlot persona="panel" label="Avik & Arvi · mentor desk" className="aspect-[4/3] w-full" rounded="rounded-[14px]" />
          </Card>
        </section>

        {/* Tracks */}
        <section className="mt-14 grid gap-5 md:grid-cols-2">
          {tracks.map((track) => (
            <Card key={track.title} className="flex flex-col p-6 sm:p-7">
              <Tile3D icon={track.icon} tone={track.tone} size={52} />
              <h2 className="mt-6 text-2xl font-bold">{track.title}</h2>
              <p className="mt-2 leading-relaxed text-taupe">{track.text}</p>
              <div className="mt-5 flex flex-wrap gap-2">{track.points.map((point) => <Chip key={point}>{point}</Chip>)}</div>
              <div className="mt-auto pt-7"><ButtonLink href={track.href} variant="secondary">{track.cta} →</ButtonLink></div>
            </Card>
          ))}
        </section>

        {/* How it works */}
        <section className="mt-14">
          <Eyebrow>How a class works</Eyebrow>
          <h2 className="text-2xl font-bold">Three parts, at your pace</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {steps.map((step) => (
              <Card key={step.n} className="p-6">
                <span className="font-mono text-sm text-clay">{step.n}</span>
                <h3 className="mt-3 text-lg font-semibold">{step.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-taupe">{step.text}</p>
              </Card>
            ))}
          </div>
        </section>
      </main>
    </StudentShell>
  );
}
