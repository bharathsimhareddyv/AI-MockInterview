import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import * as Print from "expo-print";
import { router, useLocalSearchParams } from "expo-router";
import * as SecureStore from "expo-secure-store";
import * as Sharing from "expo-sharing";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  type ScrollViewInstance,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { InterviewerAvatar, VoiceWave, mentorName, type AvatarActivity, type Interviewer } from "@/components/InterviewerAvatar";
import { PERSONA, type MentorPerson } from "@/avatars/models";
import { Button, Card, Notice, tap } from "@/components/ui";
import { VoiceSettingsSheet } from "@/components/VoiceSettingsSheet";
import { useAuth } from "@/contexts/AuthContext";
import { API_BASE_URL, apiFetch, type InterviewMode } from "@/lib/api";
import { cleanForSpeech, speakSequence, splitIntoSegments, stopSpeaking, type SpeechSegment } from "@/lib/speech";
import { APP_NAME, colors, page, fonts } from "@/theme";

type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  /** Who opens this reply in panel mode, and which mentor(s) were active. */
  startWith?: MentorPerson;
  mode?: Interviewer;
};
type LivePayload = { type: string; [key: string]: unknown };
type SessionInfo = {
  interview: {
    mode?: InterviewMode;
    durationMin?: number;
    timeSplit?: Array<{ techName: string; minutes: number }>;
  };
};

const MIC_PREF_KEY = "mic-on-v1";
const QUICK_REPLIES = ["Give me a hint", "Explain with an example", "Next question", "Can you repeat that?"];

function assistantName(interviewer: Interviewer) {
  return interviewer === "female" ? "Arvi" : interviewer === "male" ? "Avik" : "Avik & Arvi";
}

function escapeHtml(text: string) {
  return text.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&#39;",
  })[character] ?? character);
}

const normalize = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * True when a microphone transcript is (mostly) the mentor's own spoken words
 * picked up from the phone speaker, so it is not sent as the student's answer.
 */
function isEchoOf(transcript: string, spoken: string[]): boolean {
  const heard = normalize(transcript);
  if (!heard) return false;
  const said = normalize(spoken.join(" "));
  if (!said) return false;
  if (heard.length >= 8 && said.includes(heard)) return true;
  const words = heard.split(" ");
  if (words.length < 3) return false;
  const vocabulary = new Set(said.split(" "));
  const overlap = words.filter((word) => vocabulary.has(word)).length / words.length;
  return overlap >= 0.75;
}

function segmentsFor(message: ChatMessage, fallbackMode: Interviewer): SpeechSegment[] {
  return splitIntoSegments(message.text, message.mode ?? fallbackMode, message.startWith ?? "male");
}

/** Initial monogram next to chat bubbles (the live 3D model is on the stage / header). */
function MentorFace({ person, size = 30 }: { person: MentorPerson; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, alignItems: "center", justifyContent: "center", backgroundColor: PERSONA[person].tint }}>
      <Text style={{ color: colors.onInk, fontFamily: fonts.heading, fontSize: size * 0.42 }}>{PERSONA[person].name[0]}</Text>
    </View>
  );
}

function TypingDots() {
  const dots = useRef([0, 1, 2].map(() => new Animated.Value(0.3))).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.stagger(150, dots.map((dot) => Animated.sequence([
      Animated.timing(dot, { toValue: 1, duration: 260, useNativeDriver: true }),
      Animated.timing(dot, { toValue: 0.3, duration: 260, useNativeDriver: true }),
    ]))));
    loop.start();
    return () => loop.stop();
  }, [dots]);
  return (
    <View style={{ flexDirection: "row", gap: 5, paddingVertical: 4 }}>
      {dots.map((dot, index) => (
        <Animated.View key={index} style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: colors.copper, opacity: dot, transform: [{ translateY: dot.interpolate({ inputRange: [0.3, 1], outputRange: [0, -3] }) }] }} />
      ))}
    </View>
  );
}

function MicButton({ micOn, listening, paused, onPress }: { micOn: boolean; listening: boolean; paused: boolean; onPress: () => void }) {
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!listening) {
      pulse.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1300, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [listening, pulse]);
  const tint = !micOn ? colors.faint : paused ? colors.warning : colors.success;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={micOn ? "Mute microphone" : "Unmute microphone"}
      accessibilityState={{ checked: micOn }}
      onPress={() => { tap(); onPress(); }}
      style={{ width: 54, height: 54, alignItems: "center", justifyContent: "center" }}
    >
      {listening ? (
        <Animated.View style={{ position: "absolute", width: 54, height: 54, borderRadius: 27, backgroundColor: colors.success, opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }), transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.6] }) }] }} />
      ) : null}
      {micOn ? (
        <View style={{ width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", backgroundColor: paused ? colors.warning : colors.success }}>
          <Text style={{ fontSize: 22 }}>🎙</Text>
        </View>
      ) : (
        <View style={{ width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: tint }}>
          <Text style={{ fontSize: 20, opacity: 0.55 }}>🎙</Text>
          <View style={{ position: "absolute", width: 30, height: 2.5, borderRadius: 2, backgroundColor: colors.danger, transform: [{ rotate: "-45deg" }] }} />
        </View>
      )}
    </Pressable>
  );
}

function ToolChip({ label, onPress, active, tint = colors.primary }: { label: string; onPress: () => void; active?: boolean; tint?: string }) {
  return (
    <Pressable
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({
        borderRadius: 999,
        paddingHorizontal: 13,
        paddingVertical: 8,
        borderWidth: 1,
        borderColor: active ? tint : colors.border,
        backgroundColor: active ? `${tint}2E` : colors.surfaceGlass,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text style={{ color: active ? colors.text : colors.muted, fontSize: 12, fontFamily: fonts.heading }}>{label}</Text>
    </Pressable>
  );
}

export default function SessionScreen() {
  const { id, interviewer: interviewerParam } = useLocalSearchParams<{ id: string; interviewer?: string }>();
  const { token, user } = useAuth();
  const { height: screenHeight } = useWindowDimensions();
  const interviewerStart: Interviewer = interviewerParam === "male" || interviewerParam === "female" ? interviewerParam : "panel";
  const [interviewer, setInterviewer] = useState<Interviewer>(interviewerStart);
  const [status, setStatus] = useState("connecting");
  const [notice, setNotice] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [view, setView] = useState<"stage" | "chat">("stage");
  const [input, setInput] = useState("");
  const [micOn, setMicOn] = useState(false);
  const [listening, setListening] = useState(false);
  const [liveCaption, setLiveCaption] = useState("");
  const [ttsSpeaking, setTtsSpeaking] = useState(false);
  const [currentSpeaker, setCurrentSpeaker] = useState<MentorPerson | null>(null);
  const [currentLine, setCurrentLine] = useState("");
  const [voiceSheetOpen, setVoiceSheetOpen] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [sessionMode, setSessionMode] = useState<InterviewMode>("interview");
  const [durationMin, setDurationMin] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [retryNonce, setRetryNonce] = useState(0);
  const [topics, setTopics] = useState<string[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [notesOpen, setNotesOpen] = useState(false);
  const [noteDraft, setNoteDraft] = useState("");
  const [exportingNotes, setExportingNotes] = useState(false);
  const [notesError, setNotesError] = useState("");
  const [codeTask, setCodeTask] = useState<{ title: string; description: string; language: string; starterCode: string } | null>(null);
  const [code, setCode] = useState("");
  const [sending, setSending] = useState(false);

  const socketRef = useRef<WebSocket | null>(null);
  const scrollRef = useRef<ScrollViewInstance | null>(null);
  const tokenRef = useRef(token);
  const interviewerRef = useRef(interviewer);
  const statusRef = useRef(status);
  const providerModeRef = useRef<"live_audio" | "chat_tts">("live_audio");
  const intentionalCloseRef = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const endTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sendRef = useRef<(type: string, value: string) => void>(() => {});
  const mountedRef = useRef(true);

  // Assistant streaming state.
  const streamingIdRef = useRef<string | null>(null);
  const streamTextRef = useRef("");
  const streamFinalizeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const assistantTurnsRef = useRef(0);
  const lastAssistantRef = useRef<ChatMessage | null>(null);

  // Microphone state. The mic stays on until the student mutes it; it only
  // pauses while a mentor is talking so it never transcribes their voice.
  const micOnRef = useRef(false);
  const recognizingRef = useRef(false);
  const ttsSpeakingRef = useRef(false);
  const listenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sentThisRoundRef = useRef(false);
  const lastSentRef = useRef({ text: "", at: 0 });
  const micErrorStreakRef = useRef(0);
  /** What the mentors said recently (echo filter) and when they stopped talking. */
  const spokenRecentlyRef = useRef<string[]>([]);
  const ttsEndedAtRef = useRef(0);

  tokenRef.current = token;
  interviewerRef.current = interviewer;
  statusRef.current = status;

  const modeTitle = useMemo(() => ({
    interview: "Live interview",
    mentor_class: "Mentor class",
    communication: "Communication studio",
    mixed: "Mixed practice",
  }[sessionMode]), [sessionMode]);

  const avatarActivity: AvatarActivity = ttsSpeaking
    ? "speaking"
    : listening
      ? "listening"
      : sending || status !== "connected"
        ? "thinking"
        : "ready";

  // ───────────────────────── microphone ─────────────────────────
  const startListening = useCallback(() => {
    if (listenTimerRef.current) clearTimeout(listenTimerRef.current);
    listenTimerRef.current = null;
    if (!mountedRef.current || !micOnRef.current || ttsSpeakingRef.current || recognizingRef.current) return;
    if (statusRef.current !== "connected") return;
    recognizingRef.current = true;
    sentThisRoundRef.current = false;
    try {
      ExpoSpeechRecognitionModule.start({ lang: "en-IN", interimResults: true, continuous: false, addsPunctuation: true });
      setListening(true);
    } catch (error) {
      recognizingRef.current = false;
      setListening(false);
      setNotice(error instanceof Error ? error.message : "Could not start the microphone.");
    }
  }, []);

  const scheduleListening = useCallback((delay = 350) => {
    if (listenTimerRef.current) clearTimeout(listenTimerRef.current);
    listenTimerRef.current = setTimeout(startListening, delay);
  }, [startListening]);

  const pauseListening = useCallback(() => {
    if (listenTimerRef.current) clearTimeout(listenTimerRef.current);
    listenTimerRef.current = null;
    if (recognizingRef.current) {
      try {
        ExpoSpeechRecognitionModule.abort();
      } catch {
        /* already stopped */
      }
    }
    recognizingRef.current = false;
    setListening(false);
    setLiveCaption("");
  }, []);

  const setMic = useCallback(async (on: boolean) => {
    if (!on) {
      micOnRef.current = false;
      setMicOn(false);
      pauseListening();
      void SecureStore.setItemAsync(MIC_PREF_KEY, "off").catch(() => undefined);
      return;
    }
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        setNotice("Microphone permission is needed for voice answers. You can still type.");
        return;
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Could not access the microphone.");
      return;
    }
    micOnRef.current = true;
    micErrorStreakRef.current = 0;
    setMicOn(true);
    setNotice("");
    void SecureStore.setItemAsync(MIC_PREF_KEY, "on").catch(() => undefined);
    scheduleListening(120);
  }, [pauseListening, scheduleListening]);

  useSpeechRecognitionEvent("start", () => {
    recognizingRef.current = true;
    setListening(true);
  });
  useSpeechRecognitionEvent("end", () => {
    recognizingRef.current = false;
    setListening(false);
    if (micOnRef.current && !ttsSpeakingRef.current) scheduleListening(400);
  });
  useSpeechRecognitionEvent("result", (event) => {
    const transcript = event.results?.[0]?.transcript?.trim() ?? "";
    if (!transcript) return;
    // Never treat audio heard while (or right after) a mentor speaks as the student's answer.
    if (ttsSpeakingRef.current || Date.now() - ttsEndedAtRef.current < 700 || isEchoOf(transcript, spokenRecentlyRef.current)) {
      setLiveCaption("");
      return;
    }
    if (!event.isFinal) {
      setLiveCaption(transcript);
      return;
    }
    // Android can report the same final result twice; send each utterance once.
    if (sentThisRoundRef.current) return;
    const now = Date.now();
    if (normalize(transcript) === normalize(lastSentRef.current.text) && now - lastSentRef.current.at < 6000) return;
    sentThisRoundRef.current = true;
    lastSentRef.current = { text: transcript, at: now };
    micErrorStreakRef.current = 0;
    setLiveCaption("");
    sendRef.current("TEXT_TURN", transcript);
  });
  useSpeechRecognitionEvent("error", (event) => {
    recognizingRef.current = false;
    setListening(false);
    const code = String(event.error ?? "");
    if (code === "aborted" || code === "no-speech" || code === "speech-timeout" || code === "nomatch" || code === "busy") {
      if (micOnRef.current && !ttsSpeakingRef.current) scheduleListening(code === "busy" ? 900 : 400);
      return;
    }
    if (code === "not-allowed" || code === "service-not-allowed") {
      void setMic(false);
      setNotice("Microphone permission was denied. Enable it in Android settings to answer by voice.");
      return;
    }
    micErrorStreakRef.current += 1;
    if (micErrorStreakRef.current >= 5) {
      void setMic(false);
      setNotice(event.message || "The microphone keeps failing, so it was muted. Tap the mic to try again.");
      return;
    }
    if (micOnRef.current && !ttsSpeakingRef.current) scheduleListening(900);
  });

  // ───────────────────────── speech output ─────────────────────────
  const finishSpeaking = useCallback(() => {
    ttsSpeakingRef.current = false;
    ttsEndedAtRef.current = Date.now();
    setTtsSpeaking(false);
    setCurrentSpeaker(null);
    // Android reports "done" slightly before the speaker goes quiet; wait so the mic
    // doesn't catch the end of the mentor's sentence.
    if (micOnRef.current) scheduleListening(950);
  }, [scheduleListening]);

  const speakMessage = useCallback((message: ChatMessage) => {
    const segments = segmentsFor(message, interviewerRef.current)
      .map((segment) => ({ ...segment, text: cleanForSpeech(segment.text) }))
      .filter((segment) => segment.text);
    if (!segments.length) return;
    pauseListening();
    spokenRecentlyRef.current = [...spokenRecentlyRef.current, ...segments.map((segment) => segment.text)].slice(-6);
    ttsSpeakingRef.current = true;
    setTtsSpeaking(true);
    void speakSequence(segments, {
      isActive: () => mountedRef.current,
      onSegmentStart: (segment) => {
        setCurrentSpeaker(segment.gender);
        setCurrentLine(segment.text);
      },
      onDone: finishSpeaking,
      onError: (error) => setNotice(error.message || "Text-to-speech failed. Check Android's installed speech voices."),
    });
  }, [finishSpeaking, pauseListening]);

  const interruptMentor = useCallback(() => {
    if (!ttsSpeakingRef.current) return;
    stopSpeaking();
    finishSpeaking();
  }, [finishSpeaking]);

  // ───────────────────────── messaging ─────────────────────────
  const send = useCallback((type: string, value: string) => {
    const clean = value.trim();
    const socket = socketRef.current;
    if (!clean || !socket || socket.readyState !== WebSocket.OPEN) {
      setNotice("The session is still connecting. Try again in a moment.");
      return;
    }
    if (type === "TEXT_TURN") {
      if (ttsSpeakingRef.current) {
        stopSpeaking();
        finishSpeaking();
      }
      setMessages((current) => [...current, { id: `user-${Date.now()}-${current.length}`, role: "user", text: clean }]);
      setSending(true);
    }
    socket.send(JSON.stringify({ type, ...(type === "TEXT_TURN" ? { text: clean } : { audioBase64: clean }) }));
    setNotice("");
  }, [finishSpeaking]);
  sendRef.current = send;

  const finalizeAssistant = useCallback(() => {
    if (streamFinalizeTimerRef.current) clearTimeout(streamFinalizeTimerRef.current);
    streamFinalizeTimerRef.current = null;
    const text = streamTextRef.current.trim();
    const message = lastAssistantRef.current;
    streamingIdRef.current = null;
    streamTextRef.current = "";
    setSending(false);
    if (text && message && providerModeRef.current === "live_audio") speakMessage({ ...message, text });
  }, [speakMessage]);

  const appendAssistant = useCallback((chunk: string, isFinal: boolean) => {
    if (!streamingIdRef.current) {
      const startWith: MentorPerson = assistantTurnsRef.current % 2 === 0 ? "male" : "female";
      assistantTurnsRef.current += 1;
      const message: ChatMessage = { id: `bot-${Date.now()}-${assistantTurnsRef.current}`, role: "assistant", text: "", startWith, mode: interviewerRef.current };
      streamingIdRef.current = message.id;
      lastAssistantRef.current = message;
      setMessages((current) => [...current, message]);
    }
    const id = streamingIdRef.current;
    streamTextRef.current += chunk;
    const fullText = streamTextRef.current;
    if (lastAssistantRef.current) lastAssistantRef.current = { ...lastAssistantRef.current, text: fullText };
    setMessages((current) => current.map((message) => (message.id === id ? { ...message, text: fullText } : message)));
    if (isFinal) {
      finalizeAssistant();
    } else {
      // Some live turns never send a "finished" flag; settle after a quiet gap.
      if (streamFinalizeTimerRef.current) clearTimeout(streamFinalizeTimerRef.current);
      streamFinalizeTimerRef.current = setTimeout(finalizeAssistant, 1800);
    }
  }, [finalizeAssistant]);

  const handleMessage = useCallback((message: LivePayload) => {
    if (message.type === "SESSION_READY" || message.type === "SESSION_RESUMED") {
      setStatus("connected");
      statusRef.current = "connected";
      setNotice("");
      if (micOnRef.current) scheduleListening(600);
      return;
    }
    if (message.type === "RECONNECTING") {
      setStatus("reconnecting");
      setNotice(typeof message.reason === "string" ? message.reason : "Reconnecting to your session…");
      return;
    }
    if (message.type === "TIME_WARNING") {
      setNotice(`About ${String(message.minutesRemaining ?? 1)} minute(s) left. Wrap up your answer when you're ready.`);
      return;
    }
    if (message.type === "PROVIDER_STATUS") {
      providerModeRef.current = message.mode === "chat_tts" ? "chat_tts" : "live_audio";
      return;
    }
    if (message.type === "TRANSCRIPT_CHUNK" && typeof message.text === "string") {
      if (message.role === "user") {
        // Our own text turns are already on screen; ignore echoes of them.
        const text = message.text.trim();
        if (!text) return;
        setMessages((current) => {
          const recentUser = current.filter((item) => item.role === "user").slice(-3);
          if (recentUser.some((item) => normalize(item.text) === normalize(text) || normalize(item.text).startsWith(normalize(text)))) return current;
          return [...current, { id: `user-${Date.now()}`, role: "user", text }];
        });
        return;
      }
      if (!message.text) return;
      appendAssistant(message.text, message.isFinal === true);
      return;
    }
    if (message.type === "SPEAK_TEXT" && typeof message.text === "string") {
      if (providerModeRef.current === "chat_tts") {
        const base = lastAssistantRef.current;
        speakMessage({ ...(base ?? { id: "speak", role: "assistant" as const, startWith: "male" as const, mode: interviewerRef.current }), text: message.text });
      }
      return;
    }
    if (message.type === "UI_EVENT") {
      const args = (message.args ?? {}) as Record<string, unknown>;
      if (message.name === "add_class_note") {
        const note = args.note ?? args.text ?? args.content ?? args.message;
        if (note) setNotes((current) => [...current, String(note)]);
      } else if (message.name === "show_code_problem") {
        const task = {
          title: String(args.title ?? args.name ?? "Coding task"),
          description: String(args.description ?? args.prompt ?? args.problem ?? ""),
          language: String(args.language ?? args.lang ?? "text"),
          starterCode: String(args.starter_code ?? args.starterCode ?? args.code ?? ""),
        };
        setCodeTask(task);
        setCode(task.starterCode);
        setView("chat");
      }
      return;
    }
    if (message.type === "ERROR") {
      setSending(false);
      setNotice(String(message.message ?? "The session encountered an error."));
      if (["FORBIDDEN", "QUOTA_EXCEEDED", "SESSION_ALREADY_ACTIVE", "ORIGIN_DENIED"].includes(String(message.code))) {
        setStatus("error");
      }
      return;
    }
    if (message.type === "SESSION_ENDED") {
      setStatus("ended");
      intentionalCloseRef.current = true;
      stopSpeaking();
      pauseListening();
      setTtsSpeaking(false);
      if (endTimerRef.current) clearTimeout(endTimerRef.current);
      endTimerRef.current = setTimeout(() => router.replace(`/report/${id}`), 900);
    }
  }, [appendAssistant, id, pauseListening, scheduleListening, speakMessage]);

  // ───────────────────────── lifecycle ─────────────────────────
  useEffect(() => {
    mountedRef.current = true;
    void SecureStore.getItemAsync(MIC_PREF_KEY).then((saved) => {
      if (saved === "on" && mountedRef.current) void setMic(true);
    }).catch(() => undefined);
    return () => {
      mountedRef.current = false;
      micOnRef.current = false;
      if (listenTimerRef.current) clearTimeout(listenTimerRef.current);
      if (streamFinalizeTimerRef.current) clearTimeout(streamFinalizeTimerRef.current);
      try { ExpoSpeechRecognitionModule.abort(); } catch { /* not running */ }
      stopSpeaking();
    };
  }, [setMic]);

  useEffect(() => {
    if (!token || !id) return;
    let active = true;
    void apiFetch<SessionInfo>(`/api/interviews/${encodeURIComponent(id)}`, { token })
      .then(({ interview }) => {
        if (!active) return;
        setSessionMode(interview.mode ?? "interview");
        setDurationMin(interview.durationMin ?? 0);
        const interviewTopics = (interview.timeSplit ?? []).map((item) => item.techName);
        setTopics(interviewTopics.length ? interviewTopics : (user?.technologies ?? []).map((item) => item.name));
      })
      .catch((loadError: unknown) => setNotice(loadError instanceof Error ? loadError.message : "Could not load session details."));
    return () => { active = false; };
  }, [id, token, user?.technologies]);

  useEffect(() => {
    if (!token || !id) return;
    let active = true;
    let attempts = 0;

    const connect = () => {
      if (!active || intentionalCloseRef.current || !tokenRef.current) return;
      setStatus(attempts ? "reconnecting" : "connecting");
      const wsBase = API_BASE_URL.replace(/^http/, "ws");
      const socket = new WebSocket(`${wsBase}/ws/interview?interviewId=${encodeURIComponent(id)}`);
      socketRef.current = socket;
      socket.onopen = () => {
        if (!active || intentionalCloseRef.current) {
          socket.close();
          return;
        }
        attempts = 0;
        socket.send(JSON.stringify({ type: "START_SESSION", sessionId: id, token: tokenRef.current, interviewer: interviewerRef.current }));
      };
      socket.onmessage = (event) => {
        if (socketRef.current !== socket) return;
        try {
          handleMessage(JSON.parse(String(event.data)) as LivePayload);
        } catch {
          setNotice("Received an unreadable response from the session.");
        }
      };
      socket.onerror = () => setNotice("Connection issue. Trying to reconnect…");
      socket.onclose = () => {
        if (!active || intentionalCloseRef.current) return;
        socketRef.current = null;
        attempts += 1;
        if (attempts > 8) {
          setStatus("error");
          setNotice("Connection lost. Please return to your sessions and try again.");
          return;
        }
        setStatus("reconnecting");
        reconnectTimerRef.current = setTimeout(connect, Math.min(1000 * 2 ** (attempts - 1), 15000));
      };
    };

    intentionalCloseRef.current = false;
    connect();
    return () => {
      active = false;
      intentionalCloseRef.current = true;
      if (reconnectTimerRef.current) clearTimeout(reconnectTimerRef.current);
      if (endTimerRef.current) clearTimeout(endTimerRef.current);
      const socket = socketRef.current;
      socketRef.current = null;
      if (socket && socket.readyState !== WebSocket.CLOSED) socket.close(1000, "Session screen closed");
    };
  }, [handleMessage, id, retryNonce, token]);

  useEffect(() => {
    if (status !== "connected") return;
    const timer = setInterval(() => setElapsedSeconds((current) => current + 1), 1000);
    return () => clearInterval(timer);
  }, [status]);

  // ───────────────────────── actions ─────────────────────────
  const sendMessage = () => {
    const text = input.trim();
    if (!text) return;
    setInput("");
    send("TEXT_TURN", text);
  };

  function switchInterviewer(next: Interviewer) {
    if (next === interviewer) return;
    stopSpeaking();
    finishSpeaking();
    setInterviewer(next);
    interviewerRef.current = next;
    if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: "SET_INTERVIEWER", interviewer: next }));
    const greeting: SpeechSegment[] = next === "panel"
      ? [{ gender: "male", text: "We're both here now." }, { gender: "female", text: "Yes, let's continue together." }]
      : [{ gender: next, text: next === "female" ? "Hi, Arvi here. Let's continue." : "Hi, Avik here. Let's continue." }];
    spokenRecentlyRef.current = [...spokenRecentlyRef.current, ...greeting.map((segment) => segment.text)].slice(-6);
    ttsSpeakingRef.current = true;
    setTtsSpeaking(true);
    pauseListening();
    void speakSequence(greeting, {
      isActive: () => mountedRef.current,
      onSegmentStart: (segment) => { setCurrentSpeaker(segment.gender); setCurrentLine(segment.text); },
      onDone: finishSpeaking,
    });
  }

  function sendFocus() {
    if (topics.length === 0) return;
    const instruction = sessionMode === "communication"
      ? `Please coach my communication skills on these focus areas: ${topics.join(", ")}. Give me a speaking prompt, listen to my answer, and suggest clearer phrasing.`
      : `Please guide me step by step on these concepts: ${topics.join(", ")}. Explain clearly with a practical example and ask one check question at a time.`;
    send("TEXT_TURN", instruction);
  }

  function submitCode() {
    if (!code.trim()) return;
    send("TEXT_TURN", `Code submission in ${codeTask?.language ?? "text"}:\n${code}`);
    setCodeTask(null);
  }

  function endSession() {
    setConfirmEnd(false);
    intentionalCloseRef.current = true;
    micOnRef.current = false;
    pauseListening();
    stopSpeaking();
    setTtsSpeaking(false);
    setStatus("ending");
    const socket = socketRef.current;
    if (socket?.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: "END_SESSION", sessionId: id }));
      endTimerRef.current = setTimeout(() => router.replace(`/report/${id}`), 3500);
    } else {
      router.replace(`/report/${id}`);
    }
  }

  function addNote() {
    const clean = noteDraft.trim();
    if (!clean) return;
    setNotes((current) => [...current, clean]);
    setNoteDraft("");
    setNotesError("");
  }

  async function exportNotesPdf() {
    if (!notes.length) {
      setNotesError("Add a note before exporting the session notes.");
      return;
    }
    setExportingNotes(true);
    setNotesError("");
    try {
      const noteItems = notes.map((note) => `<li>${escapeHtml(note)}</li>`).join("");
      const html = `<!doctype html><html><head><meta charset="utf-8"><style>
        body{font-family:Arial,sans-serif;color:#323232;padding:28px}
        h1{color:#323232;margin-bottom:4px}p{color:#6E6A66}
        li{margin:0 0 12px;line-height:1.55}
        .meta{border-bottom:2px solid #C86D51;padding-bottom:14px;margin-bottom:20px}
      </style></head><body>
        <h1>${escapeHtml(APP_NAME)}</h1>
        <div class="meta"><p>Session notes · ${escapeHtml(modeTitle)}</p>
        <p>Mentor: ${escapeHtml(assistantName(interviewer))}</p>
        <p>Date: ${escapeHtml(new Date().toLocaleString())}</p>
        ${topics.length ? `<p>Topics: ${escapeHtml(topics.join(", "))}</p>` : ""}</div>
        <ol>${noteItems}</ol>
      </body></html>`;
      const pdf = await Print.printToFileAsync({ html });
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error(`PDF created at ${pdf.uri}, but sharing is not available on this device.`);
      }
      await Sharing.shareAsync(pdf.uri, { mimeType: "application/pdf", dialogTitle: "Save session notes as PDF", UTI: "com.adobe.pdf" });
    } catch (exportError) {
      setNotesError(exportError instanceof Error ? exportError.message : "Could not export session notes.");
    } finally {
      setExportingNotes(false);
    }
  }

  // ───────────────────────── render ─────────────────────────
  const lastAssistant = [...messages].reverse().find((message) => message.role === "assistant");
  const minutes = String(Math.floor(elapsedSeconds / 60)).padStart(2, "0");
  const seconds = String(elapsedSeconds % 60).padStart(2, "0");
  const progress = durationMin ? Math.min(100, (elapsedSeconds / (durationMin * 60)) * 100) : 0;
  const speakerTint = currentSpeaker === "female" ? colors.arvi : colors.avik;
  const micPaused = micOn && !listening;
  const stageCaption = ttsSpeaking && currentLine
    ? currentLine
    : lastAssistant?.text
      ? cleanForSpeech(lastAssistant.text)
      : status === "connected" ? "Say hello or type a message to begin." : "Connecting you to your mentors…";

  const micHint = !micOn
    ? "Mic is muted · tap 🎙 to talk hands-free"
    : ttsSpeaking
      ? "Mic paused while your mentor speaks · tap the stage to interrupt"
      : listening
        ? liveCaption ? `“${liveCaption}”` : "Listening… speak your answer"
        : sending ? "Mentor is thinking…" : "Mic on · getting ready";

  return (
    <SafeAreaView style={page} edges={["top", "bottom"]}>

      {/* Header */}
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 8 }}>
        <Pressable onPress={() => router.replace("/(tabs)/dashboard")} style={{ width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border }}>
          <Text style={{ color: colors.text, fontSize: 18, fontFamily: fonts.heading }}>‹</Text>
        </Pressable>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={{ color: colors.text, fontFamily: fonts.headingHeavy, fontSize: 15 }} numberOfLines={1}>{modeTitle}</Text>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            <View style={{ width: 7, height: 7, borderRadius: 4, backgroundColor: status === "connected" ? colors.success : colors.warning }} />
            <Text style={{ color: status === "connected" ? colors.success : colors.warning, fontSize: 11, fontFamily: fonts.bodySemibold }}>
              {status === "connected" ? `${minutes}:${seconds}${durationMin ? ` / ${durationMin}:00` : ""}` : status === "reconnecting" ? "Reconnecting" : status.charAt(0).toUpperCase() + status.slice(1)}
            </Text>
            {durationMin ? (
              <View style={{ flex: 1, height: 3, borderRadius: 2, backgroundColor: colors.primarySoft, overflow: "hidden", maxWidth: 90 }}>
                <View style={{ width: `${progress}%`, height: 3, backgroundColor: progress > 85 ? colors.warning : colors.accent }} />
              </View>
            ) : null}
          </View>
        </View>
        <Pressable onPress={() => { tap(); setConfirmEnd(true); }} style={{ paddingHorizontal: 14, paddingVertical: 9, borderRadius: 12, backgroundColor: colors.surface, borderWidth: 1, borderColor: `${colors.danger}55` }}>
          <Text style={{ color: colors.danger, fontFamily: fonts.headingHeavy, fontSize: 12 }}>End</Text>
        </Pressable>
      </View>

      {/* Stage / Chat switch */}
      <View style={{ flexDirection: "row", marginHorizontal: 14, padding: 4, borderRadius: 14, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
        {(["stage", "chat"] as const).map((item) => (
          <Pressable key={item} onPress={() => { tap(); setView(item); }} style={{ flex: 1, borderRadius: 10, overflow: "hidden" }}>
            {view === item ? (
              <View style={{ paddingVertical: 8, alignItems: "center", backgroundColor: colors.primary }}>
                <Text style={{ color: colors.onInk, fontFamily: fonts.bodySemibold, fontSize: 12 }}>{item === "stage" ? "🎭  Stage" : `💬  Chat${messages.length ? ` · ${messages.length}` : ""}`}</Text>
              </View>
            ) : (
              <View style={{ paddingVertical: 8, alignItems: "center" }}>
                <Text style={{ color: colors.muted, fontFamily: fonts.heading, fontSize: 12 }}>{item === "stage" ? "🎭  Stage" : `💬  Chat${messages.length ? ` · ${messages.length}` : ""}`}</Text>
              </View>
            )}
          </Pressable>
        ))}
      </View>

      {/* Tools */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 7, paddingHorizontal: 14, paddingVertical: 10 }}>
        {(["panel", "male", "female"] as Interviewer[]).map((item) => (
          <ToolChip
            key={item}
            label={item === "panel" ? "👥 Both" : item === "male" ? "Avik" : "Arvi"}
            active={interviewer === item}
            tint={item === "female" ? colors.arvi : item === "male" ? colors.avik : colors.primary}
            onPress={() => switchInterviewer(item)}
          />
        ))}
        <ToolChip label="🎯 Focus" onPress={sendFocus} />
        <ToolChip label="✋ Raise hand" onPress={() => send("TEXT_TURN", "I have raised my hand and would like to ask a doubt.")} />
        <ToolChip label={`📝 Notes${notes.length ? ` ${notes.length}` : ""}`} onPress={() => setNotesOpen(true)} />
        <ToolChip label="🔊 Voices" onPress={() => setVoiceSheetOpen(true)} />
        {lastAssistant ? <ToolChip label="⟳ Repeat" onPress={() => speakMessage(lastAssistant)} /> : null}
      </ScrollView>

      {notice ? <View style={{ paddingHorizontal: 14, marginBottom: 6 }}><Notice tone={status === "error" ? "error" : "info"}>{notice}</Notice></View> : null}
      {status === "error" ? (
        <View style={{ paddingHorizontal: 14, marginBottom: 6 }}>
          <Button title="Reconnect" variant="secondary" onPress={() => { intentionalCloseRef.current = false; setNotice(""); setRetryNonce((current) => current + 1); }} />
        </View>
      ) : null}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={12}>
        {view === "stage" ? (
          <Pressable onPress={interruptMentor} style={{ flex: 1, marginHorizontal: 14, borderRadius: 26, overflow: "hidden", borderWidth: 1, borderColor: ttsSpeaking ? `${speakerTint}66` : colors.border }}>
            <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: colors.stage }} />
            <View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 16, paddingVertical: 12, gap: 14 }}>
              <InterviewerAvatar interviewer={interviewer} activity={avatarActivity} speaker={currentSpeaker} maxHeight={screenHeight * 0.33} scene="desk" greet />
              <View style={{ width: "100%", borderRadius: 18, backgroundColor: colors.surfaceGlass, borderWidth: 1, borderColor: colors.border, padding: 14, gap: 6 }}>
                {ttsSpeaking && currentSpeaker ? (
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                    <VoiceWave active color={speakerTint} bars={5} height={12} />
                    <Text style={{ color: speakerTint, fontSize: 11, fontFamily: fonts.headingHeavy, letterSpacing: 1 }}>{mentorName(currentSpeaker).toUpperCase()}</Text>
                  </View>
                ) : sending ? <TypingDots /> : null}
                <Text style={{ color: colors.text, fontSize: 15, lineHeight: 22, fontFamily: fonts.bodyMedium }} numberOfLines={5}>{stageCaption}</Text>
              </View>
            </View>
          </Pressable>
        ) : (
          <View style={{ flex: 1 }}>
            <Pressable onPress={() => { tap(); setView("stage"); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: 14, paddingHorizontal: 12, paddingTop: 6, paddingBottom: 8, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: ttsSpeaking ? `${speakerTint}66` : colors.border }}>
              <InterviewerAvatar interviewer={interviewer} activity={avatarActivity} speaker={currentSpeaker} compact />
              <View style={{ flex: 1, gap: 3 }}>
                <Text style={{ color: ttsSpeaking ? speakerTint : colors.muted, fontSize: 11, fontFamily: fonts.headingHeavy, letterSpacing: 0.6 }}>
                  {ttsSpeaking && currentSpeaker ? `${mentorName(currentSpeaker).toUpperCase()} IS SPEAKING` : avatarActivity.toUpperCase()}
                </Text>
                <Text style={{ color: colors.text, fontSize: 12, lineHeight: 17 }} numberOfLines={2}>{ttsSpeaking ? currentLine : "Tap to open the stage"}</Text>
              </View>
              {ttsSpeaking ? (
                <Pressable onPress={interruptMentor} style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: 10, backgroundColor: colors.surfaceRaised }}>
                  <Text style={{ color: colors.text, fontSize: 11, fontFamily: fonts.heading }}>■ Stop</Text>
                </Pressable>
              ) : null}
            </Pressable>
            <ScrollView
              ref={scrollRef}
              style={{ flex: 1 }}
              contentContainerStyle={{ gap: 12, paddingHorizontal: 14, paddingVertical: 14 }}
              onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
              keyboardShouldPersistTaps="handled"
            >
              {!messages.length ? (
                <Card style={{ marginTop: 18, alignItems: "center", paddingVertical: 26 }}>
                  <Text style={{ fontSize: 30 }}>💬</Text>
                  <Text style={{ color: colors.text, fontSize: 17, fontFamily: fonts.heading, textAlign: "center" }}>Your conversation starts here</Text>
                  <Text style={{ color: colors.muted, fontSize: 13, textAlign: "center" }}>Turn on the mic to talk hands-free, or type below.</Text>
                </Card>
              ) : null}
              {messages.map((message) => {
                if (message.role === "user") {
                  return (
                    <View key={message.id} style={{ alignSelf: "flex-end", maxWidth: "84%" }}>
                      <View style={{ paddingHorizontal: 14, paddingVertical: 11, borderRadius: 20, borderBottomRightRadius: 6, backgroundColor: colors.primary }}>
                        <Text style={{ color: colors.onInk, fontSize: 14.5, lineHeight: 21, fontFamily: fonts.body }}>{message.text}</Text>
                      </View>
                    </View>
                  );
                }
                if (!message.text.trim()) return null;
                return (
                  <View key={message.id} style={{ gap: 8 }}>
                    {segmentsFor(message, interviewer).map((segment, index, all) => {
                      const tint = segment.gender === "female" ? colors.arvi : colors.avik;
                      const isLast = index === all.length - 1;
                      return (
                        <View key={`${message.id}-${index}`} style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, maxWidth: "92%" }}>
                          <MentorFace person={segment.gender} />
                          <View style={{ flexShrink: 1, gap: 4 }}>
                            <Text style={{ color: tint, fontSize: 10.5, fontFamily: fonts.headingHeavy, letterSpacing: 0.8, marginLeft: 4 }}>{mentorName(segment.gender).toUpperCase()}</Text>
                            <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: `${tint}44`, paddingHorizontal: 14, paddingVertical: 11, borderRadius: 20, borderBottomLeftRadius: 6 }}>
                              <Text style={{ color: colors.text, fontSize: 14.5, lineHeight: 21.5 }}>{segment.text}</Text>
                            </View>
                            {isLast && message.id !== streamingIdRef.current ? (
                              <Pressable onPress={() => { tap(); speakMessage(message); }} style={{ alignSelf: "flex-start", marginLeft: 6, paddingVertical: 2 }}>
                                <Text style={{ color: colors.faint, fontSize: 11, fontFamily: fonts.bodySemibold }}>🔊 Play again</Text>
                              </Pressable>
                            ) : null}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                );
              })}
              {sending ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <MentorFace person={interviewer === "female" ? "female" : "male"} />
                  <View style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, paddingVertical: 8, borderRadius: 18 }}>
                    <TypingDots />
                  </View>
                </View>
              ) : null}
              {codeTask ? (
                <Card glow>
                  <Text style={{ color: colors.accent, fontSize: 10, fontFamily: fonts.headingHeavy, letterSpacing: 1 }}>CODING TASK · {codeTask.language.toUpperCase()}</Text>
                  <Text style={{ color: colors.text, fontSize: 17, fontFamily: fonts.heading }}>{codeTask.title}</Text>
                  <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>{codeTask.description}</Text>
                  <TextInput value={code} onChangeText={setCode} multiline autoCapitalize="none" autoCorrect={false} style={{ minHeight: 140, backgroundColor: colors.backgroundDeep, borderRadius: 14, borderWidth: 1, borderColor: colors.border, color: colors.text, padding: 12, fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 13, textAlignVertical: "top" }} />
                  <Button title="Submit solution" onPress={submitCode} />
                </Card>
              ) : null}
            </ScrollView>
            {messages.length && !sending ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 7, paddingHorizontal: 14, paddingBottom: 6 }}>
                {QUICK_REPLIES.map((reply) => <ToolChip key={reply} label={reply} onPress={() => send("TEXT_TURN", reply)} />)}
              </ScrollView>
            ) : null}
          </View>
        )}

        {/* Mic status + composer */}
        <View style={{ paddingHorizontal: 14, paddingTop: 8, paddingBottom: 6, gap: 6 }}>
          <Text style={{ color: !micOn ? colors.faint : micPaused ? colors.warning : colors.success, fontSize: 11.5, fontFamily: fonts.bodySemibold, textAlign: "center" }} numberOfLines={2}>
            {micHint}
          </Text>
          <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8 }}>
            <MicButton micOn={micOn} listening={listening} paused={micPaused} onPress={() => void setMic(!micOn)} />
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Type a message…"
              placeholderTextColor={colors.faint}
              multiline
              maxLength={4000}
              style={{ flex: 1, minHeight: 54, maxHeight: 120, paddingHorizontal: 16, paddingTop: 16, paddingBottom: 14, color: colors.text, backgroundColor: colors.surface, borderRadius: 22, borderWidth: 1, borderColor: colors.border, fontSize: 14.5 }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Send message"
              onPress={() => { tap(); sendMessage(); }}
              disabled={!input.trim() || status !== "connected"}
              style={{ opacity: input.trim() && status === "connected" ? 1 : 0.45 }}
            >
              <View style={{ width: 54, height: 54, borderRadius: 27, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}>
                <Text style={{ color: colors.onInk, fontFamily: fonts.heading, fontSize: 20 }}>↑</Text>
              </View>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      {status === "connecting" && !messages.length ? (
        <View pointerEvents="none" style={{ position: "absolute", top: 120, alignSelf: "center" }}>
          <ActivityIndicator color={colors.copper} />
        </View>
      ) : null}

      <VoiceSettingsSheet visible={voiceSheetOpen} onClose={() => setVoiceSheetOpen(false)} />

      {/* End confirmation */}
      <Modal visible={confirmEnd} transparent animationType="fade" onRequestClose={() => setConfirmEnd(false)}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: "#32323266", padding: 24 }}>
          <Card style={{ width: "100%", maxWidth: 360, alignItems: "center", backgroundColor: colors.surfaceRaised }}>
            <Text style={{ fontSize: 30 }}>🏁</Text>
            <Text style={{ color: colors.text, fontSize: 19, fontFamily: fonts.headingHeavy }}>End this session?</Text>
            <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center" }}>Avik and Arvi will prepare your feedback report.</Text>
            <View style={{ flexDirection: "row", gap: 10, alignSelf: "stretch" }}>
              <Button title="Keep going" variant="secondary" onPress={() => setConfirmEnd(false)} style={{ flex: 1 }} />
              <Button title="End & report" variant="danger" onPress={endSession} style={{ flex: 1 }} />
            </View>
          </Card>
        </View>
      </Modal>

      {/* Notes */}
      <Modal visible={notesOpen} transparent animationType="slide" onRequestClose={() => setNotesOpen(false)}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "#32323266" }}>
          <View style={{ maxHeight: "88%", borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 24 }}>
            <View style={{ alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: colors.borderStrong, marginBottom: 12 }} />
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
              <View>
                <Text style={{ color: colors.text, fontSize: 19, fontFamily: fonts.headingHeavy }}>Session notes</Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>{notes.length} note{notes.length === 1 ? "" : "s"} · export as PDF anytime</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => setNotesOpen(false)} style={{ padding: 8 }}>
                <Text style={{ color: colors.copper, fontFamily: fonts.heading }}>Close</Text>
              </Pressable>
            </View>
            {notesError ? <Text style={{ color: colors.red, fontSize: 12, marginBottom: 8 }}>{notesError}</Text> : null}
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1, marginBottom: 12 }} contentContainerStyle={{ gap: 8 }}>
              {notes.length ? notes.map((note, index) => (
                <View key={`note-${index}`} style={{ borderRadius: 16, padding: 14, backgroundColor: colors.surface, borderLeftWidth: 3, borderLeftColor: colors.accent, gap: 6 }}>
                  <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                    <Text style={{ color: colors.accent, fontFamily: fonts.headingHeavy, fontSize: 10, letterSpacing: 1 }}>NOTE {index + 1}</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={`Delete note ${index + 1}`} onPress={() => setNotes((current) => current.filter((_, noteIndex) => noteIndex !== index))}>
                      <Text style={{ color: colors.red, fontFamily: fonts.heading, fontSize: 12 }}>Remove</Text>
                    </Pressable>
                  </View>
                  <Text style={{ color: colors.text, fontSize: 14, lineHeight: 21 }}>{note}</Text>
                </View>
              )) : (
                <Text style={{ color: colors.muted, paddingVertical: 18, textAlign: "center" }}>Coaching tips and your own study notes will appear here.</Text>
              )}
            </ScrollView>
            <TextInput
              value={noteDraft}
              onChangeText={setNoteDraft}
              placeholder="Write a note for later…"
              placeholderTextColor={colors.faint}
              multiline
              maxLength={2000}
              style={{ minHeight: 78, maxHeight: 130, color: colors.text, backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, padding: 12, textAlignVertical: "top", marginBottom: 10 }}
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button title="Add note" onPress={addNote} disabled={!noteDraft.trim()} style={{ flex: 1 }} />
              <Button title="Export PDF" variant="secondary" onPress={() => void exportNotesPdf()} disabled={!notes.length || exportingNotes} loading={exportingNotes} style={{ flex: 1 }} />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
