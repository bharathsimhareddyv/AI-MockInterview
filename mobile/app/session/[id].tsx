import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import * as Speech from "expo-speech";
import { router, useLocalSearchParams } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  type ScrollViewInstance,
  View,
} from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import type { Voice } from "expo-speech";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button, Card, Notice, Pill, commonStyles } from "@/components/ui";
import { InterviewerAvatar, type AvatarActivity, type Interviewer } from "@/components/InterviewerAvatar";
import { useAuth } from "@/contexts/AuthContext";
import { API_BASE_URL, apiFetch, type InterviewMode } from "@/lib/api";
import { findInterviewerVoice } from "@/lib/speech";
import { colors, page } from "@/theme";

type ChatMessage = { id: string; role: "user" | "assistant"; text: string };
type LivePayload = { type: string; [key: string]: unknown };
type SessionInfo = {
  interview: {
    mode?: InterviewMode;
    durationMin?: number;
    timeSplit?: Array<{ techName: string; minutes: number }>;
  };
};

function assistantName(interviewer: Interviewer) {
  return interviewer === "female" ? "Bhargavi" : interviewer === "male" ? "Bharath" : "Bharath · Panel";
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

export default function SessionScreen() {
  const { id, interviewer: interviewerParam } = useLocalSearchParams<{ id: string; interviewer?: string }>();
  const { token, user } = useAuth();
  const interviewerStart: Interviewer = interviewerParam === "male" || interviewerParam === "female" ? interviewerParam : "panel";
  const [interviewer, setInterviewer] = useState<Interviewer>(interviewerStart);
  const [status, setStatus] = useState("connecting");
  const [notice, setNotice] = useState("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [ttsSpeaking, setTtsSpeaking] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<Voice[]>([]);
  const [ttsVoiceError, setTtsVoiceError] = useState("");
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
  const availableVoicesRef = useRef(availableVoices);
  const providerModeRef = useRef<"live_audio" | "chat_tts">("live_audio");
  const assistantDraftRef = useRef("");
  const intentionalCloseRef = useRef(false);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectCountRef = useRef(0);
  const sendRef = useRef<(type: string, value: string) => void>(() => {});
  const endTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  tokenRef.current = token;
  interviewerRef.current = interviewer;
  availableVoicesRef.current = availableVoices;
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
      : sending
        ? "thinking"
        : status === "connected"
          ? "ready"
          : "thinking";
  const selectedTtsVoice = findInterviewerVoice(
    availableVoices,
    interviewer === "female" ? "female" : "male",
  );
  const voiceNotice = ttsVoiceError || (availableVoices.length > 0 && !selectedTtsVoice
    ? `No clearly labeled ${interviewer === "female" ? "female" : "male"} English voice was found on this device. The system voice will be used with a pitch adjustment.`
    : "");

  useEffect(() => {
    let active = true;
    void Speech.getAvailableVoicesAsync()
      .then((voices) => {
        if (active) setAvailableVoices(voices);
      })
      .catch(() => {
        if (active) setTtsVoiceError("Could not read installed speech voices. Android's system voice will be used.");
      });
    return () => { active = false; };
  }, []);

  const speakText = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const gender = interviewerRef.current === "female" ? "female" : "male";
    const voice = findInterviewerVoice(availableVoicesRef.current, gender);
    Speech.stop();
    setTtsSpeaking(true);
    Speech.speak(clean, {
      language: "en-IN",
      rate: 0.96,
      pitch: gender === "female" ? 1.08 : 0.86,
      ...(voice ? { voice: voice.identifier } : {}),
      onStart: () => setTtsSpeaking(true),
      onDone: () => setTtsSpeaking(false),
      onStopped: () => setTtsSpeaking(false),
      onError: (speechError) => {
        setTtsSpeaking(false);
        setNotice(speechError.message || "Text-to-speech failed. Check Android's installed speech data.");
      },
    });
  }, []);

  const send = useCallback((type: string, value: string) => {
    const clean = value.trim();
    const socket = socketRef.current;
    if (!clean || !socket || socket.readyState !== WebSocket.OPEN) {
      setNotice("The session is still connecting. Try again in a moment.");
      return;
    }
    if (type === "TEXT_TURN") {
      setChatOpen(true);
      setMessages((current) => [...current, { id: `local-${Date.now()}`, role: "user", text: clean }]);
      setSending(true);
    }
    socket.send(JSON.stringify({ type, ...(type === "TEXT_TURN" ? { text: clean } : { audioBase64: clean }) }));
    setNotice("");
  }, []);
  sendRef.current = send;

  const handleMessage = useCallback((message: LivePayload) => {
    if (message.type === "SESSION_READY" || message.type === "SESSION_RESUMED") {
      reconnectCountRef.current = 0;
      setStatus("connected");
      setNotice("");
      return;
    }
    if (message.type === "RECONNECTING") {
      setStatus("reconnecting");
      setNotice(typeof message.reason === "string" ? message.reason : "Reconnecting to your session…");
      return;
    }
    if (message.type === "TIME_WARNING") {
      setNotice(`About ${String(message.minutesRemaining ?? 1)} minute(s) remaining. Wrap up your answer when you’re ready.`);
      return;
    }
    if (message.type === "PROVIDER_STATUS") {
      providerModeRef.current = message.mode === "chat_tts" ? "chat_tts" : "live_audio";
      if (providerModeRef.current === "chat_tts") setNotice("Text chat is active. Your mentor’s replies will be read aloud.");
      return;
    }
    if (message.type === "TRANSCRIPT_CHUNK" && typeof message.text === "string") {
      const role = message.role === "user" ? "user" : "assistant";
      const text = message.text.trim();
      if (!text) return;
      setMessages((current) => {
        const last = current[current.length - 1];
        if (role === "user" && last?.role === "user" && last.text.trim() === text) return current;
        if (last?.role === role && Date.now() - Number(last.id.split("-")[1] ?? 0) < 15_000 && last.id.startsWith("stream-")) {
          return [...current.slice(0, -1), { ...last, text: `${last.text}${text}` }];
        }
        return [...current, { id: `stream-${Date.now()}`, role, text }];
      });
      if (role === "assistant") assistantDraftRef.current += text;
      if (message.isFinal === true) {
        setSending(false);
        if (role === "assistant" && providerModeRef.current === "live_audio") {
          speakText(assistantDraftRef.current || text);
        }
        if (role === "assistant") assistantDraftRef.current = "";
      }
      return;
    }
    if (message.type === "SPEAK_TEXT" && typeof message.text === "string") {
      if (providerModeRef.current === "chat_tts") speakText(message.text);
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
      Speech.stop();
      setTtsSpeaking(false);
      if (endTimerRef.current) clearTimeout(endTimerRef.current);
      endTimerRef.current = setTimeout(() => router.replace(`/report/${id}`), 900);
    }
  }, [id, speakText]);

  useSpeechRecognitionEvent("result", (event) => {
    const finalText = event.results?.map((result) => result.transcript).join(" ").trim();
    if (event.isFinal && finalText) {
      setListening(false);
      setChatOpen(true);
      ExpoSpeechRecognitionModule.stop();
      sendRef.current("TEXT_TURN", finalText);
    }
  });
  useSpeechRecognitionEvent("end", () => setListening(false));
  useSpeechRecognitionEvent("error", (event) => {
    setListening(false);
    setNotice(event.message || "Speech recognition could not start. You can type your answer instead.");
  });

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
        socket.send(JSON.stringify({
          type: "START_SESSION",
          sessionId: id,
          token: tokenRef.current,
          interviewer: interviewerRef.current,
        }));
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
          setNotice("Connection lost. Please return to your session history and try again.");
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
      ExpoSpeechRecognitionModule.stop();
      Speech.stop();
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

  const sendMessage = () => {
    const text = input.trim();
    if (!text) return;
    setInput("");
    send("TEXT_TURN", text);
  };

  async function toggleVoice() {
    if (listening) {
      ExpoSpeechRecognitionModule.stop();
      setListening(false);
      return;
    }
    try {
      Speech.stop();
      setTtsSpeaking(false);
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        setNotice("Microphone and speech recognition permission are required. You can still type your answer.");
        return;
      }
      setNotice("");
      setListening(true);
      ExpoSpeechRecognitionModule.start({ lang: "en-US", interimResults: true, continuous: false });
    } catch (voiceError) {
      setListening(false);
      setNotice(voiceError instanceof Error ? voiceError.message : "Could not start speech recognition.");
    }
  }

  function sendFocus() {
    if (topics.length === 0) return;
    const instruction = sessionMode === "communication"
      ? `Please coach my communication skills on these focus areas: ${topics.join(", ")}. Give me a speaking prompt, listen to my answer, and suggest clearer phrasing.`
      : `Please guide me step by step on these concepts: ${topics.join(", ")}. Explain clearly with a practical example and ask one check question at a time.`;
    send("TEXT_TURN", instruction);
  }

  function raiseHand() {
    send("TEXT_TURN", "I have raised my hand and would like to ask a doubt.");
  }

  function submitCode() {
    if (!code.trim()) return;
    send("TEXT_TURN", `Code submission in ${codeTask?.language ?? "text"}:\n${code}`);
    setCodeTask(null);
  }

  function endSession() {
    intentionalCloseRef.current = true;
    ExpoSpeechRecognitionModule.stop();
    Speech.stop();
    setListening(false);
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
        body{font-family:Arial,sans-serif;color:#211d19;padding:28px}
        h1{color:#8f562d;margin-bottom:4px}p{color:#665b50}
        li{margin:0 0 12px;line-height:1.55}
        .meta{border-bottom:1px solid #ddd;padding-bottom:14px;margin-bottom:20px}
      </style></head><body>
        <h1>AI Interview Studio</h1>
        <div class="meta"><p>Session notes · ${escapeHtml(modeTitle)}</p>
        <p>Interviewer: ${escapeHtml(assistantName(interviewer))}</p>
        <p>Date: ${escapeHtml(new Date().toLocaleString())}</p>
        ${topics.length ? `<p>Topics: ${escapeHtml(topics.join(", "))}</p>` : ""}</div>
        <ol>${noteItems}</ol>
      </body></html>`;
      const pdf = await Print.printToFileAsync({ html });
      if (!(await Sharing.isAvailableAsync())) {
        throw new Error(`PDF created at ${pdf.uri}, but sharing is not available on this device.`);
      }
      await Sharing.shareAsync(pdf.uri, {
        mimeType: "application/pdf",
        dialogTitle: "Save interview notes as PDF",
        UTI: "com.adobe.pdf",
      });
    } catch (exportError) {
      setNotesError(exportError instanceof Error ? exportError.message : "Could not export session notes.");
    } finally {
      setExportingNotes(false);
    }
  }

  function testVoice() {
    const text = interviewer === "female"
      ? "Hello, I am Bhargavi, your AI interview mentor. Let us begin."
      : "Hello, I am Bharath, your AI interview mentor. Let us begin.";
    speakText(text);
  }

  const lastAssistantMessage = [...messages].reverse().find((message) => message.role === "assistant");

  return (
    <SafeAreaView style={[page, { paddingHorizontal: 15, paddingTop: 8 }]} edges={["top", "bottom"]}>
      <View style={[commonStyles.spread, { paddingVertical: 8 }]}>
        <Pressable onPress={() => router.replace("/(tabs)/dashboard")} style={{ padding: 8 }}>
          <Text style={{ color: colors.copper, fontWeight: "800" }}>‹  Studio</Text>
        </Pressable>
        <View style={{ alignItems: "flex-end", flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: "800", fontSize: 15 }}>{modeTitle}</Text>
          <Text style={{ color: status === "connected" ? colors.green : colors.gold, fontSize: 11, marginTop: 3 }}>
            {status === "connected"
              ? `●  ${String(Math.floor(elapsedSeconds / 60)).padStart(2, "0")}:${String(elapsedSeconds % 60).padStart(2, "0")}${durationMin ? ` / ${durationMin} min` : ""}`
              : status === "reconnecting" ? "◌  Reconnecting" : `◌  ${status}`}
          </Text>
        </View>
        <Pressable onPress={() => setChatOpen((current) => !current)} style={{ padding: 8 }}>
          <Text style={{ color: colors.copper, fontWeight: "800", fontSize: 12 }}>
              {chatOpen ? "Interviewer" : `Chat${messages.length ? ` · ${messages.length}` : ""}`}
          </Text>
        </Pressable>
        <Pressable onPress={endSession} style={{ padding: 8 }}>
          <Text style={{ color: colors.red, fontWeight: "800", fontSize: 12 }}>End</Text>
        </Pressable>
      </View>

      <Card style={{ padding: 12 }}>
        <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 7 }}>
          {(["panel", "male", "female"] as Interviewer[]).map((item) => (
            <Pill
              key={item}
              label={assistantName(item)}
              selected={interviewer === item}
              onPress={() => {
                  Speech.stop();
                  setTtsSpeaking(false);
                setInterviewer(item);
                if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify({ type: "SET_INTERVIEWER", interviewer: item }));
              }}
            />
          ))}
          <Pressable
              accessibilityRole="button"
              onPress={testVoice}
              style={{ marginLeft: "auto", paddingHorizontal: 11, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: colors.border }}
          >
              <Text style={{ color: colors.copper, fontWeight: "800", fontSize: 11 }}>Test voice</Text>
          </Pressable>
        </View>
        {voiceNotice ? <Text style={{ color: colors.gold, fontSize: 11, lineHeight: 16, marginTop: 8 }}>{voiceNotice}</Text> : null}
      </Card>

      <View style={{ flexDirection: "row", gap: 8 }}>
        <Button title="Focus" variant="secondary" onPress={sendFocus} style={{ flex: 1, minHeight: 42, paddingVertical: 8 }} />
        <Button title="✋ Raise hand" variant="secondary" onPress={raiseHand} style={{ flex: 1, minHeight: 42, paddingVertical: 8 }} />
        <Button title={`Notes ${notes.length}`} variant="secondary" onPress={() => setNotesOpen(true)} style={{ flex: 1, minHeight: 42, paddingVertical: 8 }} />
      </View>

      {notice ? <Notice tone={status === "error" ? "error" : "info"}>{notice}</Notice> : null}
      {status === "error" ? (
        <Button
          title="Reconnect"
          variant="secondary"
          onPress={() => {
            intentionalCloseRef.current = false;
            setNotice("");
            setRetryNonce((current) => current + 1);
          }}
        />
      ) : null}
      {status === "connecting" && !messages.length ? <ActivityIndicator color={colors.copper} style={{ marginTop: 8 }} /> : null}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined} keyboardVerticalOffset={12}>
        {chatOpen ? (
          <View style={{ flex: 1, minHeight: 0 }}>
            <ScrollView
              ref={scrollRef}
              style={{ flex: 1 }}
              contentContainerStyle={{ gap: 11, paddingVertical: 12, paddingBottom: 190 }}
              onContentSizeChange={() => scrollRef.current?.scrollToEnd({ animated: true })}
              keyboardShouldPersistTaps="handled"
            >
              {!messages.length ? (
                <Card style={{ marginTop: 26, alignItems: "center", paddingVertical: 28 }}>
                  <Text style={{ color: colors.copper, fontSize: 28 }}>✦</Text>
                  <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800", textAlign: "center" }}>Your mentor is getting ready</Text>
                  <Text style={[commonStyles.muted, { textAlign: "center" }]}>Say hello or send a message when the session connects.</Text>
                </Card>
              ) : null}
              {messages.map((message) => (
                <View key={message.id} style={{ alignSelf: message.role === "user" ? "flex-end" : "flex-start", maxWidth: "88%" }}>
                  <Text style={{ color: message.role === "user" ? colors.green : colors.gold, fontSize: 10, fontWeight: "800", marginBottom: 5, marginLeft: 5 }}>
                    {message.role === "user" ? "YOU" : assistantName(interviewer).toUpperCase()}
                  </Text>
                  <View style={{
                    backgroundColor: message.role === "user" ? "#35402E" : colors.surface,
                    borderColor: message.role === "user" ? "#57674B" : colors.border,
                    borderWidth: 1,
                    padding: 13,
                    borderRadius: 16,
                    borderBottomRightRadius: message.role === "user" ? 5 : 16,
                    borderBottomLeftRadius: message.role === "assistant" ? 5 : 16,
                  }}>
                    <Text style={{ color: colors.text, fontSize: 14, lineHeight: 21 }}>{message.text}</Text>
                  </View>
                </View>
              ))}
              {sending ? <Text style={{ color: colors.gold, fontSize: 12, padding: 8 }}>Your mentor is thinking…</Text> : null}
              {codeTask ? (
                <Card style={{ borderColor: colors.copper }}>
                  <Text style={{ color: colors.gold, fontSize: 10, fontWeight: "800" }}>CODING TASK · {codeTask.language.toUpperCase()}</Text>
                  <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>{codeTask.title}</Text>
                  <Text style={commonStyles.muted}>{codeTask.description}</Text>
                  <TextInput value={code} onChangeText={setCode} multiline autoCapitalize="none" style={{ minHeight: 130, backgroundColor: colors.background, borderRadius: 12, color: colors.text, padding: 12, fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", textAlignVertical: "top" }} />
                  <Button title="Submit solution" onPress={submitCode} />
                </Card>
              ) : null}
            </ScrollView>
            <View style={{ position: "absolute", right: 2, bottom: 76, zIndex: 2, borderRadius: 18, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, padding: 7, elevation: 8 }}>
              <InterviewerAvatar
                interviewer={interviewer}
                activity={avatarActivity}
                compact
                onPress={() => setChatOpen(false)}
              />
            </View>
          </View>
        ) : (
          <View style={{ flex: 1, alignItems: "center", justifyContent: "center", gap: 14, paddingVertical: 12 }}>
            <InterviewerAvatar interviewer={interviewer} activity={avatarActivity} />
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800", textAlign: "center" }}>
              {status === "connected" ? "Your interview is live" : "Your interviewer is joining"}
            </Text>
            <Text style={[commonStyles.muted, { textAlign: "center", maxWidth: 310 }]} numberOfLines={3}>
              {lastAssistantMessage?.text ?? "Speak your answer or open chat to type. Tap the interviewer preview during chat to return to this view."}
            </Text>
            <Button title={`Open chat${messages.length ? ` · ${messages.length}` : ""}`} variant="secondary" onPress={() => setChatOpen(true)} />
          </View>
        )}

        <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 8, paddingTop: 8, paddingBottom: 4 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={listening ? "Stop voice input" : "Start voice input"}
            onPress={() => void toggleVoice()}
            style={{ width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: listening ? colors.green : colors.surfaceRaised, borderWidth: 1, borderColor: colors.border }}
          >
            <Text style={{ color: listening ? colors.ink : colors.copper, fontWeight: "900", fontSize: 18 }}>{listening ? "■" : "🎙"}</Text>
          </Pressable>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder={listening ? "Listening… speak now" : "Message your mentor…"}
            placeholderTextColor="#8F8479"
            multiline
            maxLength={4000}
            onSubmitEditing={sendMessage}
            style={{ flex: 1, minHeight: 48, maxHeight: 112, paddingHorizontal: 13, paddingTop: 13, color: colors.text, backgroundColor: colors.surface, borderRadius: 16, borderWidth: 1, borderColor: colors.border, fontSize: 14 }}
          />
          <Pressable
            onPress={sendMessage}
            disabled={!input.trim() || status !== "connected"}
            style={{ width: 48, height: 48, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: input.trim() ? colors.copper : colors.surfaceRaised, opacity: status === "connected" ? 1 : 0.5 }}
          >
            <Text style={{ color: colors.ink, fontWeight: "900", fontSize: 18 }}>↑</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <Modal visible={notesOpen} transparent animationType="slide" onRequestClose={() => setNotesOpen(false)}>
        <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "#000000AA" }}>
          <View style={{ maxHeight: "88%", borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 18, paddingTop: 18, paddingBottom: 24 }}>
            <View style={[commonStyles.spread, { marginBottom: 12 }]}>
              <View>
                <Text style={{ color: colors.text, fontSize: 19, fontWeight: "800" }}>Session notes</Text>
                <Text style={commonStyles.muted}>{notes.length} note{notes.length === 1 ? "" : "s"} · saved in your PDF export</Text>
              </View>
              <Pressable accessibilityRole="button" onPress={() => setNotesOpen(false)} style={{ padding: 8 }}>
                <Text style={{ color: colors.copper, fontWeight: "800" }}>Close</Text>
              </Pressable>
            </View>
            {notesError ? <Text style={{ color: colors.red, fontSize: 12, marginBottom: 8 }}>{notesError}</Text> : null}
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1, marginBottom: 12 }}>
              {notes.length ? notes.map((note, index) => (
                <Card key={`note-${index}`} style={{ marginBottom: 8, borderColor: "#6A613D" }}>
                  <View style={commonStyles.spread}>
                    <Text style={{ color: colors.gold, fontWeight: "800", fontSize: 10 }}>NOTE {index + 1}</Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Delete note ${index + 1}`}
                      onPress={() => setNotes((current) => current.filter((_, noteIndex) => noteIndex !== index))}
                      style={{ paddingHorizontal: 8, paddingVertical: 2 }}
                    >
                      <Text style={{ color: colors.red, fontWeight: "800" }}>Remove</Text>
                    </Pressable>
                  </View>
                  <Text style={commonStyles.text}>{note}</Text>
                </Card>
              )) : (
                <Text style={[commonStyles.muted, { paddingVertical: 18, textAlign: "center" }]}>
                  Coaching tips and your own study notes will appear here.
                </Text>
              )}
            </ScrollView>
            <TextInput
              value={noteDraft}
              onChangeText={setNoteDraft}
              placeholder="Write a note for later…"
              placeholderTextColor="#8F8479"
              multiline
              maxLength={2000}
              style={{ minHeight: 78, maxHeight: 130, color: colors.text, backgroundColor: colors.surface, borderRadius: 14, borderWidth: 1, borderColor: colors.border, padding: 12, textAlignVertical: "top", marginBottom: 10 }}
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
