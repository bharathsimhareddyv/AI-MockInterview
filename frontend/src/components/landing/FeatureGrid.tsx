/**
 * @file frontend/src/components/landing/FeatureGrid.tsx
 * Grid of feature cards displayed on the landing page.
 */

const features = [
  {
    icon: "🎙️",
    title: "Live Voice Interviews",
    description:
      "Speak naturally. Bharath listens, responds in real-time and adapts questions to your answers.",
  },
  {
    icon: "🧠",
    title: "Smart Difficulty Scaling",
    description:
      "Choose Easy, Medium or Hard. Topics from DSA to system design to behavioural rounds.",
  },
  {
    icon: "💻",
    title: "Live Code Editor",
    description:
      "Write and run code during the interview, just like a real technical round.",
  },
  {
    icon: "🖼️",
    title: "Shared Whiteboard",
    description:
      "Draw system diagrams and architecture sketches in real-time alongside your mentor.",
  },
  {
    icon: "📝",
    title: "Full Transcript",
    description:
      "Every word is transcribed live. Review your exact responses after the session.",
  },
  {
    icon: "📊",
    title: "Performance Report",
    description:
      "Get a scored report with strengths, areas to improve, and actionable feedback.",
  },
] as const;

export function FeatureGrid() {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {features.map(({ icon, title, description }) => (
        <div
          key={title}
          className="glass-card p-6 transition-all duration-300 hover:-translate-y-1 hover:border-violet-500/30"
        >
          <div className="mb-4 text-3xl">{icon}</div>
          <h3 className="mb-2 text-base font-semibold text-slate-100">{title}</h3>
          <p className="text-sm leading-relaxed text-slate-400">{description}</p>
        </div>
      ))}
    </div>
  );
}
