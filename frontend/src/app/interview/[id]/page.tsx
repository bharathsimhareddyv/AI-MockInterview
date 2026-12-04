"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { RouteGuard } from "@/components/auth/RouteGuard";
import { type AvatarState } from "@/components/avatar/AvatarPlayer";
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
  const [notice, setNotice] = useState("");
  const [recordingConsent, setRecordingConsent] = useState(false);
  const [sessionMode, setSessionMode] = useState<"interview" | "mentor_class" | "mixed" | "communication">("interview");

  const [sessionTopics, setSessionTopics] = useState<string[]>([]);
  const [customConcepts, setCustomConcepts] = useState<string[]>([]);
  const [selectedConcepts, setSelectedConcepts] = useState<string[]>([]);
  const [conceptInput, setConceptInput] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [providerInfo, setProviderInfo] = useState<{ provider: string; mode: "live_audio" | "chat_tts" }>({
    provider: "gemini",
    mode: "live_audio",
  });

  const recorderRef = useRef<MediaRecorder | null>(null);
  const recordingChunksRef = useRef<Blob[]>([]);
  const statusRef = useRef<string>("connecting");
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);
  const speechRecRef = useRef<BrowserSpeechRecognition | null>(null);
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
          const speakerName = role === "assistant" ? (nextSpeaker === 1 ? "Bhargavi" : "Bharath") : undefined;
          return [...current, { role, speakerName, text: chunkText, at: Date.now() }];
        });
        if (role === "assistant") setAvatarState("speaking");
      } else if (message.type === "PROVIDER_STATUS") {
        const provider = typeof message.provider === "string" ? message.provider : "gemini";
        const mode = message.mode === "chat_tts" ? "chat_tts" : "live_audio";
        providerModeRef.current = mode;
        setProviderInfo({ provider, mode });
        if (typeof message.message === "string" && message.message) {
          setNotice(message.message);
        }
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

      const rec = new SpeechRec();
      rec.continuous = true;
      rec.interimResults = true;
      rec.lang = "en-US";
      lastFinalIndexRef.current = 0;

      rec.onresult = (event: BrowserSpeechEvent) => {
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
      rec.onerror = () => {
        setInterimSpeech("");
        setMuted(true);
        speechRecRef.current = null;
      };
      rec.onend = () => {
        setInterimSpeech("");
        setMuted(true);
        speechRecRef.current = null;
      };
      rec.start();
      speechRecRef.current = rec;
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
  const modeLabel =
    sessionMode === "communication"
      ? "Communication Studio"
      : sessionMode === "mentor_class"
        ? "Mentor Class Studio"
        : sessionMode === "mixed"
          ? "Mixed Coaching Studio"
          : "Live Interview Studio";

  return (
    <div
      className="flex min-h-screen flex-col bg-[#0B1020] text-[#EEF2FF]"
      onPointerDown={() => {
        if (audioBlocked) void unlockAudio();
      }}
    >
      {/* Executive Studio Top App Bar */}
      <header className="sticky top-0 z-20 border-b border-[#8B5CF6]/20 bg-[#0E1428]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/dashboard"
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#8B5CF6]/30 bg-[#131A2E] text-[#8B5CF6] transition hover:border-[#22D3EE] hover:text-[#EEF2FF]"
              title="Back to Dashboard"
            >
              ←
            </Link>
            <Logo size={34} className="hidden sm:block" />
            <div>
              <div className="flex items-center gap-2">
                <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#22D3EE]">
                  AI Mentor Studio
                </span>
              </div>
              <h1 className="text-base font-bold tracking-tight text-[#EEF2FF] sm:text-lg">{modeLabel}</h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-[#8B5CF6]/30 bg-[#131A2E] px-3 py-1 text-xs font-medium text-[#C7D2FE]">
              {providerInfo.mode === "live_audio" ? "Gemini Live · EN" : `${({ gemini: "Gemini", nvidia: "NVIDIA", xai: "Grok", groq: "Groq", openrouter: "OpenRouter", cloudflare: "Cloudflare AI", cohere: "Cohere" } as Record<string, string>)[providerInfo.provider] ?? providerInfo.provider} · Chat`}
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wider ${
                status === "reconnecting" || status === "connecting"
                  ? "border border-[#22D3EE]/40 bg-[#22D3EE]/15 text-[#CFFAFE]"
                  : status === "ended" || status === "error"
                    ? "border border-rose-500/35 bg-rose-500/15 text-rose-200"
                    : "border border-[#34D399]/45 bg-[#34D399]/15 text-[#A7F3D0]"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  status === "connected" ? "bg-[#34D399] animate-pulse" : "bg-[#22D3EE]"
                }`}
              />
              {status === "reconnecting" && statusMessage ? statusMessage : status}
            </span>
            <div
              className="rounded-xl border border-[#8B5CF6]/30 bg-[#0B1020] px-3 py-1.5 font-mono text-sm font-semibold tracking-wider text-[#EEF2FF]"
              title={status !== "connected" ? "Timer paused while reconnecting" : "Active session time"}
            >
              {minutes}:{secs}
            </div>
          </div>
        </div>
      </header>

      {/* Studio Workspace Body */}
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 py-4 md:px-6">
        {audioBlocked ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#34D399]/45 bg-[#34D399]/15 px-4 py-3 text-sm text-[#D1FAE5]">
            <span>Click <strong>Enable Audio</strong> so your browser allows interviewer voice playback.</span>
            <button type="button" onClick={() => void unlockAudio()} className="btn-primary px-4 py-1.5 text-xs">
              Enable audio
            </button>
          </div>
        ) : null}

        {activeNotice ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#22D3EE]/35 bg-[#22D3EE]/15 px-4 py-2.5 text-sm text-[#CFFAFE]">
            <span>{activeNotice}</span>
            {status === "error" ? (
              <button type="button" onClick={reconnectNow} className="btn-primary px-3 py-1.5 text-xs">
                Reconnect
              </button>
            ) : null}
          </div>
        ) : null}

        <div className="grid flex-1 gap-5 lg:grid-cols-[minmax(360px,460px)_1fr]">
          {/* Left Studio Console: Office Stage + Camera + Media Dock */}
          <aside className="flex flex-col gap-4">
            <div className="glass-card relative flex flex-col gap-4 p-4">
              <div className="relative">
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
                  <div className="absolute bottom-14 right-3 w-32 overflow-hidden rounded-xl border-2 border-[#8B5CF6]/70 bg-[#0B1020] shadow-xl sm:w-36">
                    <video ref={videoRef} autoPlay playsInline muted className="aspect-video w-full scale-x-[-1] object-cover" />
                    <span className="absolute left-1.5 top-1.5 flex items-center gap-1 rounded-full bg-[#0B1020]/80 px-1.5 py-0.5 text-[10px] font-medium text-[#A7F3D0]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                      You
                    </span>
                  </div>
                ) : null}
              </div>

              {/* Audio & Progress Dock */}
              <div className="rounded-2xl border border-[#8B5CF6]/25 bg-[#0E1428] p-3.5">
                <div className="mb-3">
                  <div className="mb-1.5 flex items-center justify-between text-[11px] uppercase tracking-wider text-[#9AA6C8]">
                    <span>Session Progress</span>
                    <span className="font-mono text-[#E0E7FF]">
                      {minutes}:{secs}
                      {isReconnecting ? " · paused" : ""}
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-[#1B2440]">
                    <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#22D3EE] to-[#34D399]" />
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-[#C7D2FE]">
                  <label htmlFor="bharath-volume" className="font-medium">
                    Speaker {playbackMuted ? "Muted" : `${Math.round(volume * 100)}%`}
                  </label>
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => void playTestTone()}
                      className="rounded-md border border-[#22D3EE]/30 px-2 py-0.5 text-[11px] text-[#22D3EE] transition hover:bg-[#22D3EE]/15"
                    >
                      Test sound
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void unlockAudio();
                        setPlaybackMuted(!playbackMuted);
                      }}
                      className="rounded-md border border-[#34D399]/30 px-2 py-0.5 text-[11px] text-[#34D399] transition hover:bg-[#34D399]/15"
                    >
                      {playbackMuted ? "Unmute" : "Mute"}
                    </button>
                  </div>
                </div>
                <input
                  id="bharath-volume"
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
                  className="mt-2 w-full accent-[#34D399]"
                />
              </div>

              {/* Media Controls Bar */}
              <div className="grid grid-cols-[1fr_auto_auto] items-center gap-2">
                <button
                  type="button"
                  onClick={() => void toggleMic()}
                  disabled={!canSpeak}
                  className={`flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                    !muted
                      ? "bg-[#34D399] text-[#052E2B] shadow-[0_0_20px_rgba(52, 211, 153,0.35)]"
                      : "bg-gradient-to-r from-[#8B5CF6] to-[#22D3EE] text-[#0B1020] hover:brightness-105"
                  }`}
                >
                  <MicIcon muted={muted} />
                  <span>{isReconnecting ? "Reconnecting..." : muted ? "Start Speaking" : "Mic Live · Mute"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void toggleVideo()}
                  className={`flex items-center justify-center gap-2 rounded-xl border px-3.5 py-3 text-sm font-medium transition ${
                    videoOn
                      ? "border-[#34D399] bg-[#34D399]/20 text-[#D1FAE5]"
                      : "border-[#8B5CF6]/30 bg-[#0E1428] text-[#C7D2FE] hover:border-[#22D3EE]"
                  }`}
                  title={videoOn ? "Turn camera off" : "Turn camera on"}
                >
                  <VideoIcon enabled={videoOn} />
                  <span className="hidden sm:inline">{videoOn ? "Cam On" : "Video"}</span>
                </button>

                <button
                  type="button"
                  onClick={handleEndInterview}
                  className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-4 py-3 text-sm font-medium text-rose-200 transition hover:bg-rose-500/20 disabled:opacity-50"
                  disabled={status === "ending" || status === "ended"}
                >
                  End
                </button>
              </div>
            </div>
          </aside>

          {/* Right Interactive Studio Panel: Tabs for Chat, Code IDE, Notes */}
          <section className="glass-card flex h-[690px] max-h-[82vh] flex-col overflow-hidden">
            {/* Workspace Tabs Header */}
            <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[#8B5CF6]/20 bg-[#0E1428]/80 px-5 py-3">
              <div className="flex items-center gap-1.5 rounded-xl border border-[#8B5CF6]/20 bg-[#0B1020] p-1">
                <button
                  type="button"
                  onClick={() => setRightTab("chat")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    rightTab === "chat"
                      ? "bg-[#8B5CF6] text-[#0B1020]"
                      : "text-[#A5B4FC] hover:text-[#EEF2FF]"
                  }`}
                >
                  Conversation ({transcript.length})
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab("code")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    rightTab === "code"
                      ? "bg-[#22D3EE] text-[#0B1020]"
                      : "text-[#A5B4FC] hover:text-[#EEF2FF]"
                  }`}
                >
                  Code Editor {codeProblem ? "• Active" : ""}
                </button>
                <button
                  type="button"
                  onClick={() => setRightTab("notes")}
                  className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                    rightTab === "notes"
                      ? "bg-[#34D399] text-[#052E2B]"
                      : "text-[#A5B4FC] hover:text-[#EEF2FF]"
                  }`}
                >
                  Notes ({notes.length})
                </button>
              </div>

              <button
                type="button"
                onClick={raiseHand}
                disabled={!canSpeak}
                className="rounded-xl border border-[#22D3EE]/30 bg-[#131A2E] px-3 py-1.5 text-xs font-medium text-[#CFFAFE] transition hover:border-[#22D3EE] disabled:opacity-40"
              >
                ✋ Ask doubt
              </button>
            </div>

            {rightTab === "chat" ? (
              <div className="flex min-h-0 flex-1 flex-col p-4 sm:p-5">
                {/* Compact Concept / Focus Drawer */}
                <div className="mb-3 shrink-0 rounded-2xl border border-[#8B5CF6]/25 bg-[#0E1428] p-3">
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-[#22D3EE]">
                      {sessionMode === "communication" ? "Communication Focus" : "Concepts to Guide / Practice"}
                    </span>
                    <button
                      type="button"
                      onClick={applySelectedConcepts}
                      disabled={!canSpeak || selectedConcepts.length === 0}
                      className="rounded-lg bg-[#34D399]/25 px-3 py-1 text-xs font-semibold text-[#D1FAE5] transition hover:bg-[#34D399]/40 disabled:opacity-40"
                    >
                      {sessionMode === "communication" ? `Practice (${selectedConcepts.length})` : `Guide me (${selectedConcepts.length})`}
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
                          className={`rounded-full border px-2.5 py-1 text-xs transition ${
                            active
                              ? "border-[#34D399] bg-[#34D399]/20 text-[#D1FAE5]"
                              : "border-[#8B5CF6]/25 bg-[#0B1020] text-[#9AA6C8] hover:text-[#EEF2FF]"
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
                          ? "Add focus area (e.g. Self intro, Fluency, Storytelling)..."
                          : "Add any concept (e.g. Closures, SQL Joins, System Design)..."
                      }
                      className="input-field flex-1 py-1.5 text-xs"
                    />
                    <button type="button" onClick={addCustomConcept} className="btn-ghost px-3 py-1.5 text-xs">
                      Add
                    </button>
                  </div>
                </div>

                {/* Fixed Scrollable Conversation Feed */}
                <div className="min-h-0 flex-1 space-y-3 overflow-y-auto pr-2">
                  {transcript.length ? (
                    transcript.map((line, index) => {
                      const isAssistant = line.role === "assistant";
                      const label = isAssistant ? (line.speakerName ?? "Interviewer") : "You";
                      const badgeChar = isAssistant ? label.slice(0, 1).toUpperCase() : "Y";
                      return (
                        <div
                          key={`${line.at}-${index}`}
                          className={`flex gap-3 ${isAssistant ? "justify-start" : "justify-end"}`}
                        >
                          {isAssistant ? (
                            <div
                              className={`mt-1 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                                label === "Bhargavi"
                                  ? "bg-[#22D3EE] text-[#0B1020]"
                                  : "bg-[#8B5CF6] text-[#0B1020]"
                              }`}
                            >
                              {badgeChar}
                            </div>
                          ) : null}
                          <div
                            className={`max-w-[85%] rounded-2xl border px-4 py-3 text-sm leading-relaxed ${
                              isAssistant
                                ? "rounded-tl-sm border-[#8B5CF6]/30 bg-[#131A2E] text-[#EEF2FF]"
                                : "rounded-tr-sm border-[#34D399]/40 bg-[#34D399]/15 text-[#ECFDF5]"
                            }`}
                          >
                            <p className="mb-1 text-[10px] font-semibold uppercase tracking-widest text-[#22D3EE]">
                              {label}
                            </p>
                            <p className="whitespace-pre-wrap">{line.text}</p>
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div className="flex h-full flex-col items-center justify-center gap-2 text-center text-[#8B95B8]">
                      <p className="text-sm font-medium text-[#C7D2FE]">
                        {status === "connecting" ? "Preparing your studio room..." : "Your session is live"}
                      </p>
                      <p className="max-w-sm text-xs">
                        Select concepts above, click <strong>Start Speaking</strong>, or type a message below in English.
                      </p>
                    </div>
                  )}
                  {interimSpeech ? (
                    <div className="ml-auto max-w-[80%] rounded-2xl border border-[#34D399]/30 bg-[#34D399]/10 px-4 py-2 text-xs italic text-[#D1FAE5]">
                      Listening: {interimSpeech}…
                    </div>
                  ) : null}
                  <div ref={transcriptEndRef} />
                </div>

                {/* Floating Composer */}
                <form onSubmit={handleChatSubmit} className="mt-3 flex shrink-0 gap-2 border-t border-[#8B5CF6]/20 pt-3">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(event) => setChatInput(event.target.value)}
                    disabled={!canSpeak}
                    placeholder={canSpeak ? "Type in English to ask or answer..." : "Waiting for connection..."}
                    className="input-field flex-1"
                  />
                  <button
                    type="submit"
                    disabled={!canSpeak || !chatInput.trim()}
                    className="btn-primary px-5 py-2.5 text-sm disabled:opacity-50"
                  >
                    Send
                  </button>
                </form>
              </div>
            ) : null}

            {rightTab === "code" ? (
              <div className="flex min-h-0 flex-1 flex-col p-5">
                <div className="mb-3 flex flex-wrap items-start justify-between gap-2 rounded-xl border border-[#8B5CF6]/25 bg-[#0E1428] p-3.5">
                  <div>
                    <span className="rounded bg-[#22D3EE]/20 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#CFFAFE]">
                      {codeProblem?.language ?? "javascript / text"}
                    </span>
                    <h2 className="mt-1.5 text-base font-semibold text-[#EEF2FF]">
                      {codeProblem?.title ?? "Scratchpad & Coding Workspace"}
                    </h2>
                    <p className="mt-1 text-xs text-[#C7D2FE]">
                      {codeProblem?.description ?? "Write code here anytime and submit it to your interviewer for live review."}
                    </p>
                  </div>
                </div>
                <textarea
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  spellCheck={false}
                  placeholder="// Write your solution or code snippet here..."
                  className="min-h-0 flex-1 w-full resize-none rounded-2xl border border-[#8B5CF6]/30 bg-[#0B1020] p-4 font-mono text-sm leading-relaxed text-[#D1FAE5] outline-none focus:border-[#34D399]"
                />
                <div className="mt-3 flex justify-end gap-2">
                  <button type="button" onClick={() => setRightTab("chat")} className="btn-ghost px-4 py-2 text-sm">
                    Back to chat
                  </button>
                  <button
                    type="button"
                    onClick={submitCode}
                    disabled={!canSpeak || !code.trim()}
                    className="btn-primary px-5 py-2 text-sm disabled:opacity-50"
                  >
                    Submit code for review
                  </button>
                </div>
              </div>
            ) : null}

            {rightTab === "notes" ? (
              <div className="flex min-h-0 flex-1 flex-col p-5">
                <h2 className="mb-3 text-base font-semibold text-[#EEF2FF]">Session Key Notes &amp; Coaching Tips</h2>
                <div className="min-h-0 flex-1 overflow-y-auto pr-1">
                  {notes.length ? (
                    <ul className="space-y-2.5 text-sm text-[#C7D2FE]">
                      {notes.map((note, index) => (
                        <li key={index} className="flex gap-3 rounded-xl border border-[#8B5CF6]/25 bg-[#0E1428] p-3.5">
                          <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-[#34D399]" />
                          <span>{note}</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="flex h-full items-center justify-center text-center text-sm text-[#6B7699]">
                      Coaching points, summaries, and phrasing tips from Bharath or Bhargavi will appear here.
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
