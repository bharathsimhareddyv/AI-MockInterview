import type { MentorPerson } from "@/avatars/models";
import type { SpeechSegment } from "@/lib/speech";

/** "Good morning" / "Good afternoon" / "Good evening" for the phone's local time. */
export function timeGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return "Good morning";
  if (hour >= 12 && hour < 17) return "Good afternoon";
  return "Good evening";
}

const firstName = (name?: string | null) => name?.trim().split(/\s+/)[0] ?? "";

/** What Avik / Arvi say when greeted (tap or "hello Avik"). */
export function helloFrom(person: MentorPerson, studentName?: string | null): SpeechSegment {
  const who = firstName(studentName);
  const greeting = `${timeGreeting()}${who ? `, ${who}` : ""}!`;
  return person === "male"
    ? { gender: "male", text: `${greeting} I'm Avik. How are you doing today?` }
    : { gender: "female", text: `${greeting} I'm Arvi. Lovely to see you. How is your day going?` };
}

/** Both mentors greet in turn. */
export function helloFromBoth(studentName?: string | null): SpeechSegment[] {
  const who = firstName(studentName);
  return [
    { gender: "male", text: `${timeGreeting()}${who ? `, ${who}` : ""}! I'm Avik.` },
    { gender: "female", text: "And I'm Arvi. How are you doing today? Ready to practise together?" },
  ];
}

/**
 * Which mentor a spoken phrase addresses. Phone speech recognition often
 * mishears the names, so common near-misses are accepted.
 */
export function addressedMentor(phrase: string): MentorPerson | "both" | null {
  const text = ` ${phrase.toLowerCase().replace(/[^a-z ]+/g, " ")} `;
  const female = /\b(arvi|arvee|arvy|aarvi|harvey|arvind|ravi|rv|our v|r v)\b/.test(text);
  const male = /\b(avik|avick|a vik|a week|aweek|abhik|aveek|avi|a vic)\b/.test(text);
  if (female && !male) return "female";
  if (male && !female) return "male";
  if (male && female) return "both";
  return /\b(hello|hi|hey|hai|namaste|good morning|good afternoon|good evening)\b/.test(text) ? "both" : null;
}
