import * as Speech from "expo-speech";
import type { Voice } from "expo-speech";

export type InterviewerGender = "male" | "female";

export interface InterviewerSpeechCallbacks {
  isActive?: () => boolean;
  onStart?: () => void;
  onDone?: () => void;
  onError?: (error: Error) => void;
  onVoiceLookupError?: (error: unknown) => void;
}

export function findInterviewerVoice(voices: Voice[], gender: InterviewerGender) {
  const englishVoices = voices.filter((voice) => /^en([_-]|$)/i.test(voice.language));
  const genderPattern = gender === "female"
    ? /(?:^|[\s_#-])female(?:$|[\s_#-])|heera|neerja|zira|aria|jenny|samantha|karen|veena|susan|ava|sara/i
    : /(?:^|[\s_#-])male(?:$|[\s_#-])|ravi|prabhat|david|mark|daniel|guy|aarav/i;
  return englishVoices.find((voice) =>
    /en[-_]IN/i.test(voice.language) && genderPattern.test(`${voice.name} ${voice.identifier}`),
  ) ?? englishVoices.find((voice) => genderPattern.test(`${voice.name} ${voice.identifier}`));
}

export async function speakAsInterviewer(
  text: string,
  gender: InterviewerGender,
  callbacks: InterviewerSpeechCallbacks = {},
): Promise<void> {
  if (!text.trim() || (callbacks.isActive && !callbacks.isActive())) return;

  let voices: Voice[] = [];
  try {
    voices = await Speech.getAvailableVoicesAsync();
  } catch (error) {
    callbacks.onVoiceLookupError?.(error);
  }
  if (callbacks.isActive && !callbacks.isActive()) return;

  const voice = findInterviewerVoice(voices, gender);
  await new Promise<void>((resolve) => {
    let completed = false;
    let timeout: ReturnType<typeof setTimeout>;
    const finish = () => {
      if (completed) return;
      completed = true;
      clearTimeout(timeout);
      callbacks.onDone?.();
      resolve();
    };
    timeout = setTimeout(finish, Math.min(30_000, Math.max(8_000, text.length * 110)));

    try {
      Speech.stop();
      Speech.speak(text, {
        language: "en-IN",
        rate: 0.96,
        pitch: gender === "female" ? 1.08 : 0.86,
        ...(voice ? { voice: voice.identifier } : {}),
        onStart: callbacks.onStart,
        onDone: finish,
        onStopped: finish,
        onError: (error) => {
          callbacks.onError?.(error);
          finish();
        },
      });
    } catch (error) {
      callbacks.onError?.(error instanceof Error ? error : new Error("Text-to-speech could not start."));
      finish();
    }
  });
}