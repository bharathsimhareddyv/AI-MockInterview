import { router, useLocalSearchParams } from "expo-router";
import React, { useMemo, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Button, Card, Field, Notice, Page, Pill, Title, commonStyles } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { createInterview, type InterviewMode, type TechnologyLevel } from "@/lib/api";
import { colors } from "@/theme";

const modes: Array<{ value: InterviewMode; label: string }> = [
  { value: "interview", label: "Interview" },
  { value: "mentor_class", label: "Mentor class" },
  { value: "communication", label: "Communication" },
  { value: "mixed", label: "Mixed" },
];
const difficulties: TechnologyLevel[] = ["beginner", "intermediate", "advanced"];
const durations = [15, 30, 45, 60];
const interviewers = [
  { value: "panel", label: "Panel" },
  { value: "male", label: "Bharath" },
  { value: "female", label: "Bhargavi" },
] as const;

export default function SetupScreen() {
  const { mode: initialMode } = useLocalSearchParams<{ mode?: string }>();
  const { user, token } = useAuth();
  const [mode, setMode] = useState<InterviewMode>(
    modes.some((option) => option.value === initialMode) ? initialMode as InterviewMode : "interview",
  );
  const [difficulty, setDifficulty] = useState<TechnologyLevel>("intermediate");
  const [duration, setDuration] = useState(30);
  const [interviewer, setInterviewer] = useState<"panel" | "male" | "female">("panel");
  const [selected, setSelected] = useState<string[]>(user?.technologies.slice(0, 1).map((tech) => tech.name) ?? []);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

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

  async function start() {
    if (!token) return;
    if (!selected.length && mode !== "communication") {
      setError("Choose at least one topic from your profile.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const { interview } = await createInterview(token, {
        mode,
        difficulty,
        durationMin: duration,
        timeSplit,
        recordingConsent: false,
      });
      router.replace({ pathname: "/session/[id]", params: { id: interview._id, interviewer } });
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : "Could not create your session.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <Title eyebrow="Personalized practice" subtitle="Choose your coaching style, focus topics, and session length.">
        Set up a session
      </Title>

      <Card>
        <Text style={{ color: colors.text, fontWeight: "800" }}>What are you practicing?</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {modes.map((option) => <Pill key={option.value} label={option.label} selected={mode === option.value} onPress={() => setMode(option.value)} />)}
        </View>
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontWeight: "800" }}>Pick your topics</Text>
        <Text style={commonStyles.muted}>{mode === "communication" ? "Topics are optional for communication practice." : "Choose from the topics in your profile."}</Text>
        {user?.technologies.length ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {user.technologies.map((technology) => (
              <Pill
                key={technology.techId}
                label={`${selected.includes(technology.name) ? "✓ " : ""}${technology.name}`}
                selected={selected.includes(technology.name)}
                onPress={() => toggleTopic(technology.name)}
              />
            ))}
          </View>
        ) : mode !== "communication" ? (
          <Text style={{ color: colors.gold, fontSize: 13 }}>Add a topic to your profile before starting this session.</Text>
        ) : null}
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontWeight: "800" }}>Choose your interviewer</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {interviewers.map((item) => <Pill key={item.value} label={item.label} selected={interviewer === item.value} onPress={() => setInterviewer(item.value)} />)}
        </View>
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontWeight: "800" }}>Difficulty</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {difficulties.map((item) => <Pill key={item} label={item} selected={difficulty === item} onPress={() => setDifficulty(item)} />)}
        </View>
        <Text style={{ color: colors.text, fontWeight: "800", marginTop: 4 }}>Duration</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {durations.map((item) => <Pill key={item} label={`${item} min`} selected={duration === item} onPress={() => setDuration(item)} />)}
        </View>
        {timeSplit.length ? (
          <View style={{ borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12, gap: 5 }}>
            {timeSplit.map((item) => (
              <View key={item.techName} style={commonStyles.spread}>
                <Text style={commonStyles.muted}>{item.techName}</Text>
                <Text style={{ color: colors.gold, fontWeight: "700" }}>{item.minutes} min</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      <Card style={{ padding: 14 }}>
        <Text style={commonStyles.muted}>Your chat transcript is saved for feedback. Mobile sessions do not record audio.</Text>
      </Card>
      {error ? <Notice>{error}</Notice> : null}
      <Button title="Create session & join  →" onPress={() => void start()} loading={busy} disabled={busy || (!selected.length && mode !== "communication")} />
      {busy ? <ActivityIndicator color={colors.copper} /> : null}
    </Page>
  );
}
