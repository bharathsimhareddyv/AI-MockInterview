"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { type AvatarState } from "@/components/avatar/MentorStage";
import { MentorStage, type InterviewerMode } from "@/components/avatar/MentorStage";
import { Logo } from "@/components/brand/Brand";
import { useAuth } from "@/contexts/AuthContext";
import { useGeminiLive, type LiveServerPayload } from "@/hooks/useGeminiLive";
import { usePcmAudioPlayer } from "@/hooks/usePcmAudioPlayer";
import { getInterview, uploadInterviewRecording } from "@/lib/api";

type TranscriptLine = { role: "user" | "assistant"; speakerName?: string; text: string; at: number };

interface BrowserSpeechResult {
  isFinal: boolean;
  0: { transcript: string };
}

interface BrowserSpeechEvent {
  resultIndex: number;
  results: ArrayLike<BrowserSpeechResult>;
}

interface BrowserSpeechRecognition {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: BrowserSpeechEvent) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function MicIcon({ muted }: { muted: boolean }) {
  return muted ? (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="1" y1="1" x2="23" y2="23" />
      <path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" />
      <path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  ) : (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="23" />
      <line x1="8" y1="23" x2="16" y2="23" />
    </svg>
  );
}

function VideoIcon({ enabled }: { enabled: boolean }) {
  return enabled ? (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="23 7 16 12 23 17 23 7" />
      <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
    </svg>
  ) : (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  );
}

function pickTtsVoice(female: boolean): SpeechSynthesisVoice | undefined {
  const en = window.speechSynthesis.getVoices().filter((v) => /^en/i.test(v.lang));
  const re = female
    ? /female|heera|neerja|zira|aria|jenny|samantha|karen|veena|susan/i
    : /\bmale\b|ravi|prabhat|david|mark|daniel|guy/i;
  return (
    en.find((v) => /en[-_]IN/i.test(v.lang) && re.test(v.name)) ??
    en.find((v) => re.test(v.name)) ??
    en.find((v) => /en[-_]IN/i.test(v.lang)) ??
    en[0]
  );
}

function readInitialInterviewer(): InterviewerMode {
  if (typeof window === "undefined") return "panel";
  const p = new URLSearchParams(window.location.search).get("interviewer");
  if (p === "male" || p === "female" || p === "panel") return p;
  return "panel";
}

function LiveInterview() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const { user, accessToken } = useAuth();

  const initialInterviewer = useMemo(() => readInitialInterviewer(), []);
  const [avatarState, setAvatarState] = useState<AvatarState>("thinking");
  const [interviewerMode, setInterviewerMode] = useState<InterviewerMode>(initialInterviewer);
  const [activeSpeaker, setActiveSpeaker] = useState<0 | 1>(initialInterviewer === "female" ? 1 : 0);
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [interimSpeech, setInterimSpeech] = useState("");
  const [notes, setNotes] = useState<string[]>([]);
  const [codeProblem, setCodeProblem] = useState<{
    title: string;
    description: string;
    language: string;
    starterCode: string;
  } | null>(null);
  const [code, setCode] = useState("");
  const [rightTab, setRightTab] = useState<"chat" | "code" | "notes">("chat");
  const [muted, setMuted] = useState(true);
  const [videoOn, setVideoOn] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [plannedMinutes, setPlannedMinutes] = useState<number | null>(null);
  const [notice, setNotice] = useState("");
  const [recordingConsent, setRecordingConsent] = useState(false);
  const [sessionMode, setSessionMode] = useState<"interview" | "mentor_class" | "mixed" | "communication">("interview");

  const [sessionTopics, setSessionTopics] = useState<string[]>([]);
  const [customConcepts, setCustomConcepts] = useState<string[]>([]);
  const [selectedConcepts, setSelectedConcepts] = useState<string[]>([]);
  const [conceptInput, setConceptInput] = useState("");
  const [chatInput, setChatInput] = useState("");

  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const statusRef = useRef<string>("connecting");
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const speechRecRef = useRef<BrowserSpeechRecognition | null>(null);
  /** The student wants the browser recogniser on (it auto-restarts after Chrome's silence timeout). */
  const wantListeningRef = useRef(false);
  const lastFinalIndexRef = useRef(0);
  const providerModeRef = useRef<"live_audio" | "chat_tts">("live_audio");
  const volumeRef = useRef(1);
  const playbackMutedRef = useRef(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoStreamRef = useRef<MediaStream | null>(null);
  const interviewerModeRef = useRef<InterviewerMode>(initialInterviewer);
  const activeSpeakerRef = useRef<0 | 1>(initialInterviewer === "female" ? 1 : 0);

  interviewerModeRef.current = interviewerMode;
  activeSpeakerRef.current = activeSpeaker;

  const {
    analyser,
    volume,
    setVolume,
    playbackMuted,
    setPlaybackMuted,
    audioBlocked,
    unlockAudio,
    playTestTone,
    enqueueAudio,
    stopPlayback,
    setPlaybackEnabled,
    startMic,
    stopMic,
    micLevel,
  } = usePcmAudioPlayer({
    onSpeakingChange: (speaking) => {
      setAvatarState((current) => {
        if (speaking) return "speaking";
        return current === "speaking" ? "listening" : current;
      });
    },
  });

  volumeRef.current = volume;
  playbackMutedRef.current = playbackMuted;

  const stopTts = useCallback(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
    }
  }, []);

  const speakFallbackText = useCallback((text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) return;
    const synth = window.speechSynthesis;
    synth.cancel();
    const isFemale =
      interviewerModeRef.current === "female" ||
      (interviewerModeRef.current === "panel" && activeSpeakerRef.current === 1);
    const utterance = new SpeechSynthesisUtterance(text);
    const voice = pickTtsVoice(isFemale);
    if (voice) utterance.voice = voice;
    utterance.pitch = isFemale ? 1.12 : 0.94;
    utterance.volume = playbackMutedRef.current ? 0 : volumeRef.current;
    utterance.rate = 1.0;
    utterance.onstart = () => setAvatarState("speaking");
    utterance.onend = () => setAvatarState((cur) => (cur === "speaking" ? "listening" : cur));
    utterance.onerror = () => setAvatarState((cur) => (cur === "speaking" ? "listening" : cur));
    synth.speak(utterance);
    synth.resume();
  }, []);

  const stopVideo = useCallback(() => {
    const stream = videoStreamRef.current;
    videoStreamRef.current = null;
    stream?.getTracks().forEach((track) => track.stop());
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setVideoOn(false);
  }, []);

  useEffect(() => {
    return () => {
      stopTts();
      wantListeningRef.current = false;
      speechRecRef.current?.stop();
      stopVideo();
    };
  }, [stopTts, stopVideo]);

  useEffect(() => {
    if (videoOn && videoRef.current && videoStreamRef.current) {
      videoRef.current.srcObject = videoStreamRef.current;
    }
  }, [videoOn]);

  useEffect(() => {
    if (!accessToken || !params.id) return;
    getInterview(accessToken, params.id)
      .then((result) => {
        setRecordingConsent(result.interview.recordingConsent);
        if (result.interview.mode) setSessionMode(result.interview.mode);
        if (result.interview.durationMin) setPlannedMinutes(result.interview.durationMin);
        const topics = (result.interview.timeSplit ?? [])
          .map((item) => item.techName)
          .filter((name) => Boolean(name) && name.toLowerCase() !== "mixed");
        if (topics.length > 0) {
          setSessionTopics(topics);
          setSelectedConcepts(topics);
        }
      })
      .catch(() => setNotice("Could not load interview settings."));
  }, [accessToken, params.id]);

  const availableConcepts = useMemo(() => {
    const profileTechs = (user?.technologies ?? []).map((t) => t.name);
    const defaults = sessionMode === "communication"
      ? ["Self Introduction", "STAR Storytelling", "Technical Explanation", "Fluency & Vocabulary"]
      : [];
    return Array.from(new Set([...sessionTopics, ...defaults, ...profileTechs, ...customConcepts]));
  }, [sessionTopics, sessionMode, user?.technologies, customConcepts]);

  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [transcript, interimSpeech]);

  const finishRecording = useCallback(async () => {
    const recorder = recorderRef.current;
    if (!recorder || recorder.state === "inactive") return;
    await new Promise<void>((resolve) => {
      recorder.onstop = () => {
        const blob = new Blob(recordingChunksRef.current, { type: recorder.mimeType || "audio/webm" });
        recorderRef.current = null;
        if (blob.size && accessToken) {
          uploadInterviewRecording(accessToken, params.id, blob)
            .catch(() => setNotice("Interview ended, but the recording upload failed."))
            .finally(() => resolve());
        } else {
          resolve();
        }
      };
      recorder.stop();
    });
  }, [accessToken, params.id]);

  const handleServerMessage = useCallback(
    (message: LiveServerPayload) => {
      if (message.type === "SESSION_READY" || message.type === "SESSION_RESUMED") {
        setPlaybackEnabled(true);
        setNotice("");
        setAvatarState("listening");
      } else if (message.type === "TRANSCRIPT_CHUNK" && typeof message.text === "string") {
        const chunkText = message.text;
        const role = message.role === "user" ? "user" : "assistant";
        let nextSpeaker = activeSpeakerRef.current;

        setTranscript((current) => {
          const last = current[current.length - 1];
          if (last && last.role === role && last.text.trim() === chunkText.trim() && Date.now() - last.at < 4000) {
            return current;
          }
          if (last && last.role === role && Date.now() - last.at < 12000) {
            return [
              ...current.slice(0, -1),
              { ...last, text: `${last.text}${chunkText}`, at: Date.now() },
            ];
          }
          if (role === "assistant") {
            if (interviewerModeRef.current === "female") nextSpeaker = 1;
            else nextSpeaker = 0;
          }
          const speakerName = role === "assistant" ? (nextSpeaker === 1 ? "Arvi" : "Avik") : undefined;
          return [...current, { role, speakerName, text: chunkText, at: Date.now() }];
        });
        if (role === "assistant") setAvatarState("speaking");
      } else if (message.type === "PROVIDER_STATUS") {
        const mode = message.mode === "chat_tts" ? "chat_tts" : "live_audio";
        providerModeRef.current = mode;
        if (mode === "chat_tts") setNotice("Using alternate voice mode.");
      } else if (message.type === "SPEAK_TEXT" && typeof message.text === "string") {
        speakFallbackText(message.text);
      } else if (message.type === "AUDIO_RESPONSE") {
        enqueueAudio(String(message.audioBase64 ?? ""), Number(message.sampleRate ?? 24000));
      } else if (message.type === "AUDIO_FLUSH") {
        stopPlayback();
        stopTts();
        setAvatarState("listening");
      } else if (message.type === "RECONNECTING") {
        setAvatarState("thinking");
      } else if (message.type === "UI_EVENT") {
        if (message.name === "show_code_problem") {
          const args = (message.args ?? {}) as Record<string, unknown>;
          const starterCode = args.starter_code ?? args.starterCode ?? args.code ?? args.initial_code ?? "";
          setCodeProblem({
            title: String(args.title ?? args.name ?? "Coding task"),
            description: String(args.description ?? args.prompt ?? args.problem ?? ""),
            language: String(args.language ?? args.lang ?? "text"),
            starterCode: String(starterCode),
          });
          setCode(String(starterCode));
          setRightTab("code");
        }
        if (message.name === "add_class_note") {
          const args = (message.args ?? {}) as Record<string, unknown>;
          const note = args.note ?? args.text ?? args.content ?? args.message ?? args.tip;
          setNotes((current) => [...current, String(note ?? "")].filter(Boolean));
        }
      } else if (message.type === "ERROR") {
        setNotice(String(message.message ?? "The interview could not start."));
      } else if (message.type === "TIME_WARNING") {
        setNotice(`Wrapping up soon — about ${String(message.minutesRemaining ?? 1)} minute(s) remaining.`);
      } else if (message.type === "SESSION_ENDED") {
        setPlaybackEnabled(false);
        stopTts();
        wantListeningRef.current = false;
      speechRecRef.current?.stop();
        stopVideo();
        void stopMic();
        setMuted(true);
        setAvatarState("idle");
        void finishRecording().finally(() => router.push(`/reports/${params.id}`));
      }
    },
    [enqueueAudio, finishRecording, params.id, router, setPlaybackEnabled, speakFallbackText, stopMic, stopPlayback, stopTts, stopVideo],
  );

  const { status, statusMessage, send, reconnectNow, endSession } = useGeminiLive({
    sessionId: params.id,
    accessToken,
    interviewer: initialInterviewer,
    onMessage: handleServerMessage,
  });

  statusRef.current = status;

  useEffect(() => {
    if (status !== "connected") return;
    const timer = window.setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [status]);

  useEffect(() => {
    if (status === "ended" || status === "error") {
      void stopMic();
      stopVideo();
      setMuted(true);
    }
  }, [status, stopMic, stopVideo]);

  const handleInterviewerModeChange = (nextMode: InterviewerMode) => {
    setInterviewerMode(nextMode);
    if (nextMode === "male") setActiveSpeaker(0);
    if (nextMode === "female") setActiveSpeaker(1);
    stopPlayback();
    stopTts();
    if (statusRef.current === "connected") {
      send({ type: "SET_INTERVIEWER", interviewer: nextMode });
    }
  };

  const sendUserTurn = useCallback(
    (text: string, displayText?: string) => {
      const clean = text.trim();
      if (!clean || statusRef.current !== "connected") return;
      void unlockAudio();
      stopPlayback();
      stopTts();
      setTranscript((current) => [
        ...current,
        { role: "user", text: displayText ?? clean, at: Date.now() },
      ]);
      setAvatarState("thinking");
      send({ type: "TEXT_TURN", text: clean });
    },
    [send, stopPlayback, stopTts, unlockAudio],
  );

  const toggleConcept = (concept: string) => {
    setSelectedConcepts((current) =>
      current.includes(concept) ? current.filter((item) => item !== concept) : [...current, concept],
    );
  };

  const addCustomConcept = () => {
    const trimmed = conceptInput.trim();
    if (!trimmed) return;
    if (!availableConcepts.includes(trimmed)) {
      setCustomConcepts((current) => [...current, trimmed]);
    }
    if (!selectedConcepts.includes(trimmed)) {
      setSelectedConcepts((current) => [...current, trimmed]);
    }
    setConceptInput("");
  };

  const applySelectedConcepts = () => {
    if (selectedConcepts.length === 0 || status !== "connected") return;
    const list = selectedConcepts.join(", ");
    const prompt =
      sessionMode === "communication"
        ? `Please coach my communication skills in English on these focus areas: ${list}. Give me a speaking prompt, listen to my answer, and suggest clearer phrasing.`
        : `Please guide me step by step in English on these concepts I chose: ${list}. Explain clearly like a mentor, give a practical example, and ask me one check question at a time.`;
    sendUserTurn(prompt, `Focus: ${list}`);
    setRightTab("chat");
  };

  const handleChatSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = chatInput.trim();
    if (!trimmed || status !== "connected") return;
    setChatInput("");
    sendUserTurn(trimmed);
  };

  const toggleVideo = async () => {
    if (videoOn) {
      stopVideo();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: "user" },
      });
      videoStreamRef.current = stream;
      setVideoOn(true);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch {
      setNotice("Camera permission is required to turn video on.");
    }
  };

  const toggleMic = async () => {
    if (status !== "connected") return;

    if (!muted) {
      wantListeningRef.current = false;
      speechRecRef.current?.stop();
      speechRecRef.current = null;
      setInterimSpeech("");
      await stopMic();
      setMuted(true);
      setAvatarState("listening");
      return;
    }

    if (providerModeRef.current === "chat_tts") {
      void unlockAudio();
      const win = window as unknown as {
        SpeechRecognition?: new () => BrowserSpeechRecognition;
        webkitSpeechRecognition?: new () => BrowserSpeechRecognition;
      };
      const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;

      if (!SpeechRec) {
        setNotice("Fallback text mode is active: type your answers in the chat box (SpeechRecognition is unavailable in this browser).");
        return;
      }

      const lang = typeof navigator !== "undefined" && /^en/i.test(navigator.language) ? navigator.language : "en-IN";
      const startRecognition = () => {
        const rec = new SpeechRec();
        rec.continuous = true;
        rec.interimResults = true;
        rec.lang = lang;
        lastFinalIndexRef.current = 0;

        rec.onresult = (event: BrowserSpeechEvent) => {
          // Ignore what the mic hears while the interviewer's voice is playing,
          // otherwise the recogniser transcribes Avik/Arvi and sends it back as you.
          if (window.speechSynthesis?.speaking) {
            lastFinalIndexRef.current = event.results.length;
            setInterimSpeech("");
            return;
          }
          let interim = "";
          const finalized: string[] = [];
          for (let i = Math.max(event.resultIndex, lastFinalIndexRef.current); i < event.results.length; i += 1) {
            const res = event.results[i];
            const text = res?.[0]?.transcript?.trim() ?? "";
            if (!text) continue;
            if (res.isFinal) {
              finalized.push(text);
              lastFinalIndexRef.current = i + 1;
            } else {
              interim += `${interim ? " " : ""}${text}`;
            }
          }
          setInterimSpeech(interim);
          if (finalized.length > 0) {
            setInterimSpeech("");
            sendUserTurn(finalized.join(" "));
          }
        };
        rec.onerror = (event) => {
          const code = event?.error;
          if (code === "not-allowed" || code === "service-not-allowed" || code === "audio-capture") {
            wantListeningRef.current = false;
            setNotice(code === "audio-capture"
              ? "No microphone was found. Plug one in or check your system sound settings."
              : "Microphone access is blocked. Allow it in the browser's address bar, then press Start speaking again.");
          }
          // "no-speech", "network" and "aborted" are recovered by onend restarting.
        };
        rec.onend = () => {
          setInterimSpeech("");
          if (wantListeningRef.current && statusRef.current === "connected") {
            try {
              startRecognition();
              return;
            } catch {
              /* fall through and turn the mic off */
            }
          }
          wantListeningRef.current = false;
          setMuted(true);
          speechRecRef.current = null;
        };
        rec.start();
        speechRecRef.current = rec;
      };

      wantListeningRef.current = true;
      try {
        startRecognition();
      } catch {
        wantListeningRef.current = false;
        setNotice("Could not start voice input. Type your answer in the chat box instead.");
        return;
      }
      setMuted(false);
      setNotice("");
      return;
    }

    try {
      const stream = await startMic((audioBase64, sampleRate) => {
        if (statusRef.current === "connected") {
          send({ type: "AUDIO_CHUNK", audioBase64, sampleRate });
        }
      });

      if (recordingConsent && typeof MediaRecorder !== "undefined" && !recorderRef.current) {
        const recorder = new MediaRecorder(
          stream,
          MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
            ? { mimeType: "audio/webm;codecs=opus" }
            : undefined,
        );
        recordingChunksRef.current = [];
        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) recordingChunksRef.current.push(event.data);
        };
        recorder.start(1000);
        recorderRef.current = recorder;
      }

      setMuted(false);
      setNotice("");
    } catch {
      setNotice("Microphone permission is required. Check your browser settings and try again.");
    }
  };

  const handleEndInterview = () => {
    setPlaybackEnabled(false);
    stopTts();
    wantListeningRef.current = false;
      speechRecRef.current?.stop();
    speechRecRef.current = null;
    stopVideo();
    void stopMic();
    setMuted(true);
    setAvatarState("thinking");
    endSession();
  };

  const submitCode = () => {
    if (status !== "connected") return;
    sendUserTurn(`Code submission in ${codeProblem?.language}:\n${code}`, `Submitted code (${codeProblem?.language ?? "text"})`);
    setRightTab("chat");
    setNotice("Code sent for review.");
  };

  const raiseHand = () => {
    if (status !== "connected") return;
    sendUserTurn("I have raised my hand and would like to ask a doubt.", "✋ I have a doubt");
  };

  const activeNotice = statusMessage || notice;
  const isReconnecting = status === "reconnecting" || status === "connecting";
  const canSpeak = status === "connected";
  const minutes = String(Math.floor(seconds / 60)).padStart(2, "0");
  const secs = String(seconds % 60).padStart(2, "0");
  const progress = plannedMinutes ? Math.min(100, (seconds / (plannedMinutes * 60)) * 100) : 0;
  const modeLabel =
    sessionMode === "communication"
      ? "Communication studio"
      : sessionMode === "mentor_class"
        ? "Mentor class"
        : sessionMode === "mixed"
          ? "Mixed coaching"
          : "Live interview";
  const statusTone =
    status === "connected" ? "border-moss/20 bg-moss-soft text-moss"
      : status === "ended" || status === "error" ? "border-[#B3412E]/20 bg-[#FBEFEA] text-[#9C3524]"
        : "border-clay/25 bg-clay-soft text-[#9C4B33]";
  const tabs = [
    { id: "chat" as const, label: "Conversation", count: transcript.length },
    { id: "code" as const, label: "Code", count: codeProblem ? "•" : null },
    { id: "notes" as const, label: "Notes", count: notes.length },
  ];

  return (
    <div
      className="atelier flex min-h-screen flex-col bg-canvas text-ink"
      onPointerDown={() => {
        if (audioBlocked) void unlockAudio();
      }}
    >
      {/* ── Top bar ─────────────────────────────────────── */}
      <header className="sticky top-0 z-20 border-b border-line bg-canvas/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <Link
              href="/dashboard"
              className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-line bg-white text-ink transition-colors hover:bg-[#FAF8F5]"
              title="Back to home"
              aria-label="Back to home"
            >
              ←
            </Link>
            <Logo size={32} className="hidden sm:block" />
            <div className="min-w-0">
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-taupe">AI Mentor Studio</p>
              <h1 className="truncate font-jakarta text-base font-semibold tracking-tight text-ink sm:text-lg">{modeLabel}</h1>
            </div>
            {sessionTopics.length ? (
              <div className="ml-2 hidden items-center gap-1.5 lg:flex">
                {sessionTopics.slice(0, 3).map((topic) => (
                  <span key={topic} className="rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-medium text-taupe">{topic}</span>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex items-center gap-2">
            <span className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium capitalize ${statusTone}`}>
              <span className={`h-1.5 w-1.5 rounded-full ${status === "connected" ? "animate-pulse bg-moss" : "bg-clay"}`} />
              {status === "reconnecting" && statusMessage ? statusMessage : status}
            </span>
            <div
              className="rounded-xl border border-line bg-white px-3 py-1.5 font-mono text-sm tracking-wider text-ink"
              title={status !== "connected" ? "Timer paused while reconnecting" : "Active session time"}
            >
              {minutes}:{secs}
              {plannedMinutes ? <span className="text-taupe"> / {String(plannedMinutes).padStart(2, "0")}:00</span> : null}
            </div>
          </div>
        </div>
        <div className="h-0.5 w-full bg-ink/[0.06]">
          <div className="h-full bg-ink transition-[width] duration-1000" style={{ width: `${progress}%` }} />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 py-5 md:px-6">
        {audioBlocked ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white px-4 py-3 text-sm text-ink">
            <span>Your browser blocked sound. Click <strong>Enable audio</strong> to hear your interviewer.</span>
            <button type="button" onClick={() => void unlockAudio()} className="btn-primary px-4 py-1.5 text-xs">
              Enable audio
            </button>
          </div>
        ) : null}

        {activeNotice ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-clay/25 bg-clay-soft px-4 py-2.5 text-sm text-[#8A4430]">
            <span>{activeNotice}</span>
            {status === "error" ? (
              <button type="button" onClick={reconnectNow} className="btn-primary px-3 py-1.5 text-xs">
                Reconnect
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="grid flex-1 gap-5 lg:grid-cols-[minmax(360px,480px)_1fr]">
          {/* ── Left: 3D stage + controls ───────────────── */}
          <aside className="flex flex-col gap-4">
            <div className="relative rounded-[24px] border border-line bg-white p-2.5">
              <MentorStage
                mode={interviewerMode}
                activeSpeaker={activeSpeaker}
                isSpeaking={avatarState === "speaking"}
                isListening={avatarState === "listening" && !muted}
                isThinking={avatarState === "thinking"}
                analyser={analyser}
                onModeChange={handleInterviewerModeChange}
              />

              {videoOn ? (
                <div className="absolute bottom-16 right-5 w-32 overflow-hidden rounded-xl border-2 border-white bg-ink shadow-[0_12px_32px_-12px_rgba(50,50,50,0.45)] sm:w-36">
                  <video ref={videoRef} autoPlay playsInline muted className="aspect-video w-full scale-x-[-1] object-cover" />
                  <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-full bg-white/85 px-1.5 py-0.5 text-[10px] font-medium text-ink">
                    <span className="h-1.5 w-1.5 rounded-full bg-moss" />
                    You
                  </span>
                </div>
              ) : null}
            </div>

            {/* Control dock */}
            <div className="rounded-[24px] border border-line bg-white p-4">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void toggleMic()}
                  disabled={!canSpeak}
                  className={`flex h-14 flex-1 items-center justify-center gap-2.5 rounded-2xl text-[15px] font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
                    !muted ? "bg-moss text-canvas hover:bg-[#265C35]" : "bg-ink text-canvas hover:bg-[#1F1F1F]"
                  }`}
                >
                  {!muted ? <span className="relative flex h-2.5 w-2.5"><span className="absolute inset-0 animate-ping rounded-full bg-canvas/60" /><span className="relative h-2.5 w-2.5 rounded-full bg-canvas" /></span> : <MicIcon muted={muted} />}
                  <span>{isReconnecting ? "Reconnecting…" : muted ? "Start speaking" : "Listening · tap to mute"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleVideo()}
                  className={`grid h-14 w-14 place-items-center rounded-2xl border transition-colors ${
                    videoOn ? "border-moss/30 bg-moss-soft text-moss" : "border-line bg-white text-ink hover:bg-[#FAF8F5]"
                  }`}
                  title={videoOn ? "Turn camera off" : "Turn camera on"}
                  aria-label={videoOn ? "Turn camera off" : "Turn camera on"}
                >
                  <VideoIcon enabled={videoOn} />
                </button>

                <button
                  type="button"
                  onClick={handleEndInterview}
                  className="h-14 rounded-2xl border border-[#B3412E]/25 bg-white px-5 text-sm font-semibold text-[#9C3524] transition-colors hover:bg-[#FBEFEA] disabled:opacity-50"
                  disabled={status === "ending" || status === "ended"}
                >
                  End
                </button>
              </div>

              {!muted ? (
                <div className="mt-3 flex items-center gap-3" aria-live="polite">
                  <span className="shrink-0 font-mono text-[11px] text-taupe">Mic</span>
                  {providerModeRef.current === "chat_tts" ? (
                    <span className="text-xs text-moss">Listening{interimSpeech ? ": hearing you…" : ". Speak now"}</span>
                  ) : (
                    <>
                      <div className="flex h-4 flex-1 items-end gap-[3px]">
                        {Array.from({ length: 24 }, (_, i) => {
                          const lit = micLevel * 24 > i;
                          return <span key={i} className={`flex-1 rounded-sm transition-colors duration-75 ${lit ? (i > 18 ? "bg-clay" : "bg-moss") : "bg-ink/[0.08]"}`} style={{ height: `${35 + (i % 4) * 18}%` }} />;
                        })}
                      </div>
                      <span className="w-24 shrink-0 text-right text-[11px] text-taupe">{micLevel > 0.08 ? "Hearing you" : "Speak now"}</span>
                    </>
                  )}
                </div>
              ) : null}

              <div className="mt-4 flex items-center gap-3 border-t border-line pt-4">
                <button
                  type="button"
                  onClick={() => {
                    void unlockAudio();
                    setPlaybackMuted(!playbackMuted);
                  }}
                  className="shrink-0 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-[#FAF8F5]"
                  aria-label={playbackMuted ? "Unmute interviewer" : "Mute interviewer"}
                >
                  {playbackMuted ? "🔇" : "🔊"}
                </button>
                <label htmlFor="avik-volume" className="sr-only">Interviewer volume</label>
                <input
                  id="avik-volume"
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={playbackMuted ? 0 : volume}
                  onChange={(event) => {
                    void unlockAudio();
                    if (playbackMuted) setPlaybackMuted(false);
                    setVolume(Number(event.target.value));
                  }}
                  className="w-full accent-[#323232]"
                />
                <span className="w-10 shrink-0 text-right font-mono text-xs text-taupe">{playbackMuted ? "0" : Math.round(volume * 100)}%</span>
                <button
                  type="button"
                  onClick={() => void playTestTone()}
                  className="shrink-0 rounded-lg border border-line px-2.5 py-1 text-xs font-medium text-ink transition-colors hover:bg-[#FAF8F5]"
                >
                  Test
                </button>
              </div>
              <p className="mt-3 font-mono text-[11px] text-taupe">
                {isReconnecting ? "Timer paused while reconnecting" : plannedMinutes ? `${Math.round(progress)}% of ${plannedMinutes} min used` : "Session in progress"}
              </p>
            </div>
          </aside>

          {/* ── Right: workspace ────────────────────────── */}
          <section className="flex h-[700px] max-h-[82vh] flex-col overflow-hidden rounded-[24px] border border-line bg-white">
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
              <div role="tablist" aria-label="Workspace" className="inline-flex rounded-xl border border-line bg-canvas p-0.5">
                {tabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={rightTab === tab.id}
                    onClick={() => setRightTab(tab.id)}
                    className={`flex items-center gap-1.5 rounded-[10px] px-3.5 py-1.5 text-sm font-medium transition-colors ${
                      rightTab === tab.id ? "bg-ink text-canvas" : "text-taupe hover:text-ink"
                    }`}
                  >
                    {tab.label}
                    {tab.count ? <span className={`font-mono text-[11px] ${rightTab === tab.id ? "text-canvas/70" : tab.id === "code" ? "text-clay" : "text-taupe"}`}>{tab.count}</span> : null}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={raiseHand}
                disabled={!canSpeak}
                className="rounded-xl border border-line bg-white px-3 py-1.5 text-sm font-medium text-ink transition-colors hover:bg-[#FAF8F5] disabled:opacity-40"
              >
                ✋ Ask a doubt
              </button>
            </div>

            {rightTab === "chat" ? (
              <div className="flex min-h-0 flex-1 flex-col">
                {/* Focus concepts */}
                <div className="shrink-0 border-b border-line bg-canvas/60 px-4 py-3 sm:px-5">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-taupe">
                      {sessionMode === "communication" ? "Focus areas" : "Concepts to cover"}
                    </span>
                    <button
                      type="button"
                      onClick={applySelectedConcepts}
                      disabled={!canSpeak || selectedConcepts.length === 0}
                      className="rounded-lg bg-ink px-3 py-1 text-xs font-medium text-canvas transition-colors hover:bg-[#1F1F1F] disabled:opacity-40"
                    >
                      {sessionMode === "communication" ? `Practise (${selectedConcepts.length})` : `Guide me (${selectedConcepts.length})`}
                    </button>
                  </div>

                  <div className="flex max-h-20 flex-wrap gap-1.5 overflow-y-auto">
                    {availableConcepts.map((concept) => {
                      const active = selectedConcepts.includes(concept);
                      return (
                        <button
                          key={concept}
                          type="button"
                          onClick={() => toggleConcept(concept)}
                          aria-pressed={active}
                          className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                            active ? "border-ink bg-ink text-canvas" : "border-line bg-white text-taupe hover:text-ink"
                          }`}
                        >
                          {active ? "✓ " : "+ "}
                          {concept}
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-2 flex gap-2">
                    <input
                      type="text"
                      value={conceptInput}
                      onChange={(event) => setConceptInput(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter") {
                          event.preventDefault();
                          addCustomConcept();
                        }
                      }}
                      placeholder={
                        sessionMode === "communication"
                          ? "Add a focus area (e.g. Self intro, Fluency)…"
                          : "Add a concept (e.g. Closures, SQL joins)…"
                      }
                      className="input-field flex-1 py-1.5 text-xs"
                    />
                    <button type="button" onClick={addCustomConcept} className="btn-ghost px-3 py-1.5 text-xs">
                      Add
                    </button>
                  </div>
                </div>

                {/* Conversation */}
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4 sm:px-5">
                  {transcript.length ? (
                    transcript.map((line, index) => {
                      const isAssistant = line.role === "assistant";
                      const label = isAssistant ? (line.speakerName ?? "Interviewer") : "You";
                      return (
                        <div key={`${line.at}-${index}`} className={`flex gap-3 ${isAssistant ? "justify-start" : "justify-end"}`}>
                          {isAssistant ? (
                            <div className={`mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-full font-jakarta text-xs font-semibold text-canvas ${label === "Arvi" ? "bg-arvi" : "bg-avik"}`}>
                              {label.slice(0, 1).toUpperCase()}
                            </div>
                          ) : null}
                          <div
                            className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                              isAssistant ? "rounded-tl-md border border-line bg-canvas text-ink" : "rounded-tr-md bg-ink text-canvas"
                            }`}
                          >
                            <p className={`mb-1 font-mono text-[10px] uppercase tracking-[0.14em] ${isAssistant ? "text-taupe" : "text-canvas/60"}`}>{label}</p>
                            <p className="whitespace-pre-wrap">{line.text}</p>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-center">
                      <p className="font-jakarta text-[15px] font-semibold text-ink">
                        {status === "connecting" ? "Preparing your studio…" : "Your session is live"}
                      </p>
                      <p className="max-w-sm text-sm text-taupe">
                        Pick concepts above, press <strong className="text-ink">Start speaking</strong>, or type a message below.
                      </p>
                    </div>
                  )}
                  {interimSpeech ? (
                    <div className="ml-auto max-w-[80%] rounded-2xl rounded-tr-md border border-dashed border-ink/20 px-4 py-2 text-xs italic text-taupe">
                      Listening: {interimSpeech}…
                    </div>
                  ) : null}
                  <div ref={transcriptEndRef} />
                </div>

                {/* Composer */}
                <form onSubmit={handleChatSubmit} className="flex shrink-0 gap-2 border-t border-line p-3 sm:px-5">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(event) => setChatInput(event.target.value)}
                    disabled={!canSpeak}
                    placeholder={canSpeak ? "Type to ask or answer…" : "Waiting for connection…"}
                    className="input-field flex-1"
                  />
                  <button type="submit" disabled={!canSpeak || !chatInput.trim()} className="btn-primary px-5 py-2.5 text-sm">
                    Send
                  </button>
                </form>
              </div>
            ) : null}

            {rightTab === "code" ? (
              <div className="flex min-h-0 flex-1 flex-col p-4 sm:p-5">
                <div className="mb-3 rounded-xl border border-line bg-canvas p-4">
                  <span className="rounded-md bg-clay-soft px-2 py-0.5 font-mono text-[11px] text-[#9C4B33]">
                    {codeProblem?.language ?? "javascript / text"}
                  </span>
                  <h2 className="mt-2 text-base font-semibold text-ink">{codeProblem?.title ?? "Scratchpad"}</h2>
                  <p className="mt-1 text-sm text-taupe">
                    {codeProblem?.description ?? "Write code here any time and submit it to your interviewer for live review."}
                  </p>
                </div>
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-ink bg-[#262626]">
                  <div className="flex items-center gap-1.5 border-b border-white/10 px-4 py-2.5">
                    <span className="h-2.5 w-2.5 rounded-full bg-clay" />
                    <span className="h-2.5 w-2.5 rounded-full bg-stage" />
                    <span className="h-2.5 w-2.5 rounded-full bg-[#4F9463]" />
                    <span className="ml-3 font-mono text-[11px] text-[#B9B2A8]">solution</span>
                  </div>
                  <textarea
                    value={code}
                    onChange={(event) => setCode(event.target.value)}
                    spellCheck={false}
                    placeholder="// Write your solution here…"
                    className="min-h-0 w-full flex-1 resize-none bg-transparent p-4 font-mono text-sm leading-relaxed text-[#F5F1EC] outline-none placeholder:text-[#8A847D]"
                  />
                </div>
                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" onClick={() => setRightTab("chat")} className="btn-ghost px-4 py-2 text-sm">
                    Back to chat
                  </button>
                  <button type="button" onClick={submitCode} disabled={!canSpeak || !code.trim()} className="btn-primary px-5 py-2 text-sm">
                    Submit for review
                  </button>
                </div>
              </div>
            ) : null}

            {rightTab === "notes" ? (
              <div className="flex min-h-0 flex-1 flex-col p-4 sm:p-5">
                <h2 className="mb-3 text-base font-semibold text-ink">Key notes &amp; coaching tips</h2>
                <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                  {notes.length ? (
                    <ol className="space-y-2.5 text-sm text-ink">
                      {notes.map((note, index) => (
                        <li key={index} className="flex gap-3 rounded-xl border border-line bg-canvas p-3.5">
                          <span className="font-mono text-xs text-clay">{String(index + 1).padStart(2, "0")}</span>
                          <span>{note}</span>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-dashed border-ink/15 text-center">
                      <p className="font-jakarta text-[15px] font-semibold">No notes yet</p>
                      <p className="mt-1 max-w-xs text-sm text-taupe">Coaching points and phrasing tips from Avik or Arvi will appear here.</p>
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </section>
        </div>
      </main>
    </div>
  );
}

export default function InterviewPage() {
  return (
    <RouteGuard nav={false}>
      <LiveInterview />
    </RouteGuard>
  );
}
