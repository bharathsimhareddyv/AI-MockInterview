import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { InterviewerAvatar, type Interviewer } from "@/components/InterviewerAvatar";
import { Button, Card, Notice, Page, Pill, Title, tap } from "@/components/ui";
import { VoiceSettingsSheet } from "@/components/VoiceSettingsSheet";
import { useAuth } from "@/contexts/AuthContext";
import { createInterview, type InterviewMode, type TechnologyLevel } from "@/lib/api";
import { speakSequence, stopSpeaking, type SpeechSegment } from "@/lib/speech";
import { colors, fonts } from "@/theme";

const modes: Array<{ value: InterviewMode; label: string; icon: string }> = [
  { value: "interview", label: "Interview", icon: "🎤" },
  { value: "mentor_class", label: "Mentor class", icon: "📚" },
  { value: "communication", label: "Communication", icon: "🗣" },
  { value: "mixed", label: "Mixed", icon: "✨" },
];
const difficulties: TechnologyLevel[] = ["beginner", "intermediate", "advanced"];
const durations = [15, 30, 45, 60];
const interviewers: Array<{ value: Interviewer; label: string; detail: string; tint: string; intro: SpeechSegment[] }> = [
  {
    value: "panel",
    label: "Both",
    detail: "Panel",
    tint: colors.primary,
    intro: [
      { gender: "male", text: "You'll have both of us on the panel." },
      { gender: "female", text: "We'll take turns asking and helping you." },
    ],
  },
  { value: "male", label: "Avik", detail: "Male voice", tint: colors.avik, intro: [{ gender: "male", text: "Hi, I'm Avik. I'll be your interviewer today." }] },
  { value: "female", label: "Arvi", detail: "Female voice", tint: colors.arvi, intro: [{ gender: "female", text: "Hi, I'm Arvi. I'll be your mentor today." }] },
];

function SectionLabel({ step, children }: React.PropsWithChildren<{ step: number }>) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
      <View style={{ width: 22, height: 22, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}>
        <Text style={{ color: colors.onInk, fontSize: 11, fontFamily: fonts.monoBold }}>{step}</Text>
      </View>
      <Text style={{ color: colors.text, fontFamily: fonts.headingHeavy, fontSize: 15 }}>{children}</Text>
    </View>
  );
}

export default function SetupScreen() {
  const { mode: initialMode } = useLocalSearchParams<{ mode?: string }>();
  const { user, token } = useAuth();
  const [mode, setMode] = useState<InterviewMode>(
    modes.some((option) => option.value === initialMode) ? initialMode as InterviewMode : "interview",
  );
  const [difficulty, setDifficulty] = useState<TechnologyLevel>("intermediate");
  const [duration, setDuration] = useState(30);
  const [interviewer, setInterviewer] = useState<Interviewer>("panel");
  const [speaker, setSpeaker] = useState<"male" | "female" | null>(null);
  const [voiceSheetOpen, setVoiceSheetOpen] = useState(false);
  const [selected, setSelected] = useState<string[]>(user?.technologies.slice(0, 1).map((tech) => tech.name) ?? []);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const activeRef = useRef(true);

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
      stopSpeaking();
    };
  }, []);

  const topics = selected.length ? selected : mode === "communication" ? ["Communication"] : [];
  const timeSplit = useMemo(() => {
    if (!topics.length) return [];
    const each = Math.floor(duration / topics.length);
    const extra = duration % topics.length;
    return topics.map((techName, index) => ({ techName, minutes: each + (index < extra ? 1 : 0) }));
  }, [duration, topics.join("|")]);

  function toggleTopic(name: string) {
    setSelected((current) => current.includes(name) ? current.filter((value) => value !== name) : [...current, name]);
  }

  function chooseInterviewer(value: Interviewer) {
    tap();
    setInterviewer(value);
    const option = interviewers.find((item) => item.value === value);
    if (!option) return;
    void speakSequence(option.intro, {
      isActive: () => activeRef.current,
      onSegmentStart: (segment) => setSpeaker(segment.gender),
      onDone: () => setSpeaker(null),
    });
  }

  async function start() {
    if (!token) return;
    if (!selected.length && mode !== "communication") {
      setError("Choose at least one topic from your profile.");
      return;
    }
    stopSpeaking();
    setBusy(true);
    setError("");
    try {
      const { interview } = await createInterview(token, { mode, difficulty, durationMin: duration, timeSplit, recordingConsent: false });
      router.replace({ pathname: "/session/[id]", params: { id: interview._id, interviewer } });
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create your session.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Pressable onPress={() => router.back()} style={{ width: 38, height: 38, borderRadius: 13, alignItems: "center", justifyContent: "center", backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border }}>
          <Text style={{ color: colors.text, fontSize: 18, fontFamily: fonts.heading }}>‹</Text>
        </Pressable>
        <Text style={{ color: colors.muted, fontSize: 13, fontFamily: fonts.bodySemibold }}>New session</Text>
      </View>
      <Title eyebrow="Personalized practice" subtitle="Choose your mentors, focus topics, and session length.">
        Set up your session
      </Title>

      <Card>
        <SectionLabel step={1}>Choose your mentor</SectionLabel>
        <View style={{ alignItems: "center", paddingVertical: 4 }}>
          <InterviewerAvatar interviewer={interviewer} activity={speaker ? "speaking" : "ready"} speaker={speaker} maxHeight={250} greet scene="desk" />
        </View>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {interviewers.map((item) => {
            const active = interviewer === item.value;
            return (
              <Pressable
                key={item.value}
                onPress={() => chooseInterviewer(item.value)}
                style={{ flex: 1, alignItems: "center", gap: 2, paddingVertical: 11, borderRadius: 16, borderWidth: 1.5, borderColor: active ? colors.primary : colors.border, backgroundColor: active ? colors.primary : colors.surface }}
              >
                <Text style={{ color: active ? colors.onInk : colors.text, fontFamily: fonts.heading, fontSize: 13 }}>{item.label}</Text>
                <Text style={{ color: active ? colors.onInk : colors.muted, fontSize: 10, fontFamily: fonts.bodyMedium, opacity: 0.85 }}>{item.detail}</Text>
              </Pressable>
            );
          })}
        </View>
        <Pressable onPress={() => setVoiceSheetOpen(true)} style={{ alignSelf: "center", paddingVertical: 4 }}>
          <Text style={{ color: colors.copper, fontSize: 12, fontFamily: fonts.heading }}>🔊 Change mentor voices</Text>
        </Pressable>
      </Card>

      <Card>
        <SectionLabel step={2}>What are you practicing?</SectionLabel>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {modes.map((option) => <Pill key={option.value} label={`${option.icon} ${option.label}`} selected={mode === option.value} onPress={() => setMode(option.value)} />)}
        </View>
      </Card>

      <Card>
        <SectionLabel step={3}>Pick your topics</SectionLabel>
        <Text style={{ color: colors.muted, fontSize: 13 }}>{mode === "communication" ? "Topics are optional for communication practice." : "Choose from the topics in your profile."}</Text>
        {user?.technologies.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {user.technologies.map((technology) => (
              <Pill
                key={technology.techId}
                label={`${selected.includes(technology.name) ? "✓ " : ""}${technology.name}`}
                selected={selected.includes(technology.name)}
                tint={colors.accent}
                onPress={() => toggleTopic(technology.name)}
              />
            ))}
          </View>
        ) : mode !== "communication" ? (
          <Pressable onPress={() => router.push("/(tabs)/profile")}>
            <Text style={{ color: colors.warning, fontSize: 13 }}>Add a topic to your profile first → Open profile</Text>
          </Pressable>
        ) : null}
      </Card>

      <Card>
        <SectionLabel step={4}>Difficulty & duration</SectionLabel>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {difficulties.map((item) => <Pill key={item} label={item} selected={difficulty === item} onPress={() => setDifficulty(item)} />)}
        </View>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {durations.map((item) => <Pill key={item} label={`${item} min`} selected={duration === item} tint={colors.accent} onPress={() => setDuration(item)} />)}
        </View>
        {timeSplit.length ? (
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, gap: 6 }}>
            {timeSplit.map((item) => (
              <View key={item.techName} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ color: colors.muted, fontSize: 13 }}>{item.techName}</Text>
                <Text style={{ color: colors.text, fontFamily: fonts.mono }}>{item.minutes} min</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      <Text style={{ color: colors.faint, fontSize: 12, textAlign: "center" }}>Your chat transcript is saved for feedback. Audio is never recorded.</Text>
      {error ? <Notice>{error}</Notice> : null}
      <Button title="Create session & join" icon="▶" onPress={() => void start()} loading={busy} disabled={busy || (!selected.length && mode !== "communication")} />
      <VoiceSettingsSheet visible={voiceSheetOpen} onClose={() => setVoiceSheetOpen(false)} />
    </Page>
  );
}
