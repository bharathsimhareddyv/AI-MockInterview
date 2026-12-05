import * as SecureStore from "expo-secure-store";
import * as Speech from "expo-speech";
import type { Voice } from "expo-speech";

export type InterviewerGender = "male" | "female";
export type SpeechSegment = { gender: InterviewerGender; text: string };

export interface VoicePrefs {
  maleVoiceId?: string;
  femaleVoiceId?: string;
  rate: number;
}

export interface InterviewerSpeechCallbacks {
  isActive?: () => boolean;
  onStart?: () => void;
  onDone?: () => void;
  onError?: (error: Error) => void;
  onVoiceLookupError?: (error: unknown) => void;
}

export interface SequenceCallbacks {
  isActive?: () => boolean;
  onSegmentStart?: (segment: SpeechSegment, index: number) => void;
  onDone?: () => void;
  onError?: (error: Error) => void;
}

const PREFS_KEY = "voice-prefs-v1";
const DEFAULT_PREFS: VoicePrefs = { rate: 0.98 };

/**
 * Android voice ids rarely say "male"/"female". Google TTS uses codes such as
 * en-in-x-ena-network, Samsung uses SMTf00/SMTm00. These lists map the common
 * codes to a gender; anything unknown falls back to name keywords.
 */
const FEMALE_PATTERN =
  /female|SMTf\d|-x-(ena|enc|ahp|tpf|sfg|iob|iog|tpc|gba|gbc|gbg|afh|aua|cxx)\b|heera|neerja|zira|aria|jenny|samantha|karen|veena|susan|\bava\b|sara|kajal|aditi|raveena|tessa|moira|fiona|victoria|serena|kate|swara|lekha/i;
const MALE_PATTERN =
  /(^|[^e])male|SMTm\d|-x-(end|ene|ahm|iol|iom|tpd|gbb|gbd|rjs|aud|auc|cxm)\b|ravi|prabhat|david|mark|daniel|\bguy\b|aarav|rishi|alex|fred|oliver|arthur|aaron|madhur/i;

let prefsCache: VoicePrefs | null = null;
let voicesCache: Voice[] | null = null;

export function englishVoices(voices: Voice[]) {
  return voices.filter((voice) => /^en([_-]|$)/i.test(voice.language));
}

export function guessVoiceGender(voice: Voice): InterviewerGender | null {
  const label = `${voice.name} ${voice.identifier}`;
  if (FEMALE_PATTERN.test(label)) return "female";
  if (MALE_PATTERN.test(label)) return "male";
  return null;
}

function voiceScore(voice: Voice) {
  let score = 0;
  if (/en[-_]IN/i.test(voice.language)) score += 40;
  else if (/en[-_](US|GB)/i.test(voice.language)) score += 20;
  if (String(voice.quality).toLowerCase() === "enhanced") score += 10;
  if (/local/i.test(voice.identifier)) score += 3;
  return score;
}

export function findInterviewerVoice(voices: Voice[], gender: InterviewerGender, prefs: VoicePrefs = prefsCache ?? DEFAULT_PREFS) {
  const preferredId = gender === "female" ? prefs.femaleVoiceId : prefs.maleVoiceId;
  if (preferredId) {
    const preferred = voices.find((voice) => voice.identifier === preferredId);
    if (preferred) return preferred;
  }
  return englishVoices(voices)
    .filter((voice) => guessVoiceGender(voice) === gender)
    .sort((a, b) => voiceScore(b) - voiceScore(a))[0];
}

export async function getVoices(force = false): Promise<Voice[]> {
  if (voicesCache && voicesCache.length && !force) return voicesCache;
  try {
    voicesCache = await Speech.getAvailableVoicesAsync();
  } catch {
    voicesCache = voicesCache ?? [];
  }
  return voicesCache;
}

export async function loadVoicePrefs(): Promise<VoicePrefs> {
  if (prefsCache) return prefsCache;
  try {
    const raw = await SecureStore.getItemAsync(PREFS_KEY);
    prefsCache = raw ? { ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<VoicePrefs>) } : { ...DEFAULT_PREFS };
  } catch {
    prefsCache = { ...DEFAULT_PREFS };
  }
  return prefsCache;
}

export async function saveVoicePrefs(next: VoicePrefs) {
  prefsCache = next;
  try {
    await SecureStore.setItemAsync(PREFS_KEY, JSON.stringify(next));
  } catch {
    /* preferences stay in memory for this run */
  }
}

/**
 * Resolves the voice + pitch for a mentor. When the phone only has one voice
 * (or both mentors resolve to the same one) the pitch gap is widened so
 * Avik and Arvi still sound clearly different.
 */
export async function resolveVoice(gender: InterviewerGender) {
  const [voices, prefs] = await Promise.all([getVoices(), loadVoicePrefs()]);
  const voice = findInterviewerVoice(voices, gender, prefs);
  const other = findInterviewerVoice(voices, gender === "female" ? "male" : "female", prefs);
  const sharedVoice = !voice || !other || voice.identifier === other.identifier;
  const pitch = gender === "female" ? (sharedVoice ? 1.28 : 1.04) : (sharedVoice ? 0.78 : 0.94);
  return { voice, pitch, rate: prefs.rate };
}

// ───────────── speech events (drive the 3D avatars' lip-sync) ─────────────
export type SpeechEvent =
  | { type: "start"; gender: InterviewerGender; text: string; rate: number }
  | { type: "end"; gender: InterviewerGender }
  | { type: "stop" };

const speechListeners = new Set<(event: SpeechEvent) => void>();

export function subscribeSpeech(listener: (event: SpeechEvent) => void) {
  speechListeners.add(listener);
  return () => { speechListeners.delete(listener); };
}

function emitSpeech(event: SpeechEvent) {
  speechListeners.forEach((listener) => {
    try { listener(event); } catch { /* a broken listener must not stop speech */ }
  });
}

let speakGeneration = 0;

export function stopSpeaking() {
  speakGeneration += 1;
  Speech.stop();
  emitSpeech({ type: "stop" });
}

function speakOne(text: string, gender: InterviewerGender, generation: number, callbacks: InterviewerSpeechCallbacks) {
  return new Promise<void>((resolve) => {
    void resolveVoice(gender).then(({ voice, pitch, rate }) => {
      if (generation !== speakGeneration || (callbacks.isActive && !callbacks.isActive())) {
        resolve();
        return;
      }
      let completed = false;
      const finish = () => {
        if (completed) return;
        completed = true;
        clearTimeout(timeout);
        emitSpeech({ type: "end", gender });
        resolve();
      };
      const timeout = setTimeout(finish, Math.min(60_000, Math.max(6_000, text.length * 120)));
      try {
        Speech.speak(text, {
          language: voice?.language ?? "en-IN",
          rate,
          pitch,
          ...(voice ? { voice: voice.identifier } : {}),
          onStart: () => {
            emitSpeech({ type: "start", gender, text, rate });
            callbacks.onStart?.();
          },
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
  });
}

/** Speaks one line as Avik (male) or Arvi (female). */
export async function speakAsInterviewer(
  text: string,
  gender: InterviewerGender,
  callbacks: InterviewerSpeechCallbacks = {},
): Promise<void> {
  const clean = text.trim();
  if (!clean || (callbacks.isActive && !callbacks.isActive())) return;
  stopSpeaking();
  const generation = speakGeneration;
  await speakOne(clean, gender, generation, callbacks);
  if (generation === speakGeneration) callbacks.onDone?.();
}

/** Speaks a list of segments back to back, switching voices between them. */
export async function speakSequence(segments: SpeechSegment[], callbacks: SequenceCallbacks = {}) {
  stopSpeaking();
  const generation = speakGeneration;
  for (let index = 0; index < segments.length; index += 1) {
    const segment = segments[index];
    if (generation !== speakGeneration || (callbacks.isActive && !callbacks.isActive())) return;
    if (!segment.text.trim()) continue;
    callbacks.onSegmentStart?.(segment, index);
    await speakOne(segment.text, segment.gender, generation, { isActive: callbacks.isActive, onError: callbacks.onError });
  }
  if (generation === speakGeneration) callbacks.onDone?.();
}

// Older transcripts used the previous names, so accept them too.
const SPEAKER_LABEL = /^\s*\**\s*(Avik|Arvi|Bharath|Bhargavi)\s*\**\s*[:：-]\s*/i;

/** Removes markdown symbols that sound odd when read aloud. */
export function cleanForSpeech(text: string) {
  return text
    .replace(/```[\s\S]*?```/g, " I have shared the code on your screen. ")
    .replace(/[*_#`>|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Splits a reply into Avik / Arvi segments.
 * - Lines labelled "Avik:" / "Arvi:" keep their speaker.
 * - Unlabelled panel replies alternate speakers paragraph by paragraph, or
 *   every two sentences for a single long paragraph, so both mentors talk.
 * - Single-mentor sessions always use that mentor.
 */
export function splitIntoSegments(text: string, mode: "panel" | InterviewerGender, startWith: InterviewerGender = "male"): SpeechSegment[] {
  const clean = text.trim();
  if (!clean) return [];
  if (mode !== "panel") {
    return [{ gender: mode, text: clean.replace(new RegExp(SPEAKER_LABEL.source, "gim"), "") }];
  }

  const lines = clean.split(/\n+/).map((line) => line.trim()).filter(Boolean);
  const hasLabels = lines.some((line) => SPEAKER_LABEL.test(line));
  const segments: SpeechSegment[] = [];
  const push = (gender: InterviewerGender, part: string) => {
    const value = part.trim();
    if (!value) return;
    const last = segments[segments.length - 1];
    if (last && last.gender === gender) last.text = `${last.text}\n${value}`;
    else segments.push({ gender, text: value });
  };

  if (hasLabels) {
    let current: InterviewerGender = startWith;
    for (const line of lines) {
      const match = line.match(SPEAKER_LABEL);
      if (match) current = /^(arvi|bhargavi)$/i.test(match[1]) ? "female" : "male";
      push(current, line.replace(SPEAKER_LABEL, ""));
    }
    return segments;
  }

  let speaker = startWith;
  const flip = () => { speaker = speaker === "male" ? "female" : "male"; };
  if (lines.length > 1) {
    for (const line of lines) {
      push(speaker, line);
      flip();
    }
    return segments;
  }

  const sentences = clean.match(/[^.!?]+[.!?]+["')\]]*\s*|[^.!?]+$/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [clean];
  if (sentences.length < 3) return [{ gender: speaker, text: clean }];
  for (let index = 0; index < sentences.length; index += 2) {
    push(speaker, sentences.slice(index, index + 2).join(" "));
    flip();
  }
  return segments;
}
