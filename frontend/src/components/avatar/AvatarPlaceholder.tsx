/**
 * @file frontend/src/components/avatar/AvatarPlaceholder.tsx
 * Animated placeholder for the Bharath avatar.
 * This component will be replaced with the real lip-sync engine in Module 4.
 * Always labelled as "AI-powered mentor" for accessibility.
 */

import { clsx } from "clsx";

interface AvatarPlaceholderProps {
  /** Visual size variant */
  size?: "sm" | "md" | "lg";
  /** Accessible label – defaults to "Bharath – AI-powered mentor" */
  label?: string;
  /** Whether the avatar should show a "talking" animation */
  isTalking?: boolean;
}

const sizeClasses = {
  sm: "h-16 w-16",
  md: "h-32 w-32",
  lg: "h-48 w-48",
};

const ringClasses = {
  sm: "h-20 w-20",
  md: "h-40 w-40",
  lg: "h-60 w-60",
};

export function AvatarPlaceholder({
  size = "md",
  label = "Bharath – AI-powered mentor",
  isTalking = false,
}: AvatarPlaceholderProps) {
  return (
    <div className="flex flex-col items-center gap-4" role="img" aria-label={label}>
      {/* Outer glow ring */}
      <div
        className={clsx(
          "relative flex items-center justify-center rounded-full",
          ringClasses[size],
          isTalking ? "animate-pulse-glow" : ""
        )}
        style={{
          background:
            "radial-gradient(circle, rgba(139,92,246,0.15) 0%, transparent 70%)",
        }}
      >
        {/* Avatar circle */}
        <div
          className={clsx(
            "flex items-center justify-center rounded-full border-2 border-violet-500/40",
            "bg-gradient-to-br from-violet-600 to-cyan-500",
            sizeClasses[size]
          )}
        >
          {/* Initials / icon */}
          <span
            className={clsx(
              "font-bold text-white select-none",
              size === "lg" ? "text-4xl" : size === "md" ? "text-2xl" : "text-lg"
            )}
          >
            B
          </span>
        </div>

        {/* Live indicator dot */}
        {isTalking && (
          <span className="absolute bottom-1 right-1 h-3 w-3 rounded-full bg-green-400 ring-2 ring-navy-900 animate-pulse" />
        )}
      </div>

      {/* Label */}
      <div className="text-center">
        <p className="text-sm font-medium text-slate-300">Bharath</p>
        <p className="text-xs text-violet-400">AI-powered mentor</p>
      </div>
    </div>
  );
}
