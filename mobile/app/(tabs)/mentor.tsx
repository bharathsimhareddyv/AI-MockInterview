import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { InterviewerAvatar } from "@/components/InterviewerAvatar";
import { Card, Chip, Page, Title, tap } from "@/components/ui";
import { speakSequence, stopSpeaking } from "@/lib/speech";
import { colors } from "@/theme";

const programs = [
  {
    title: "Mentor class",
    detail: "Learn technical topics step by step with clear explanations, practical examples, and space to ask questions.",
    label: "Guided learning",
    icon: "📚",
    tint: colors.bhargavi,
    mode: "mentor_class" as const,
  },
  {
    title: "Communication studio",
    detail: "Practice introductions, STAR stories, English fluency, and concise explanations with supportive feedback.",
    label: "Speak with confidence",
    icon: "🗣",
    tint: colors.accent,
    mode: "communication" as const,
  },
  {
    title: "Mixed practice",
    detail: "Combine technical questions with coaching and communication practice in one balanced session.",
    label: "A bit of everything",
    icon: "✨",
    tint: colors.warning,
    mode: "mixed" as const,
  },
];

export default function MentorScreen() {
  const [speaker, setSpeaker] = useState<"male" | "female" | null>(null);
  const activeRef = useRef(true);

  useEffect(() => {
    activeRef.current = true;
    return () => {
      activeRef.current = false;
      stopSpeaking();
    };
  }, []);

  function introduce() {
    void speakSequence([
      { gender: "female", text: "In a mentor class I explain each concept step by step." },
      { gender: "male", text: "And I'll check your understanding with quick questions. Pick a format below!" },
    ], {
      isActive: () => activeRef.current,
      onSegmentStart: (segment) => setSpeaker(segment.gender),
      onDone: () => setSpeaker(null),
    });
  }

  return (
    <Page>
      <Title eyebrow="Learn & grow" subtitle="Pick a coaching format that fits what you want to practice today.">
        Mentor studio
      </Title>
      <Card glow style={{ padding: 0, overflow: "hidden" }}>
        <LinearGradient colors={["#2A1650", "#131A2E"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 18, alignItems: "center", gap: 10 }}>
          <InterviewerAvatar interviewer="panel" activity={speaker ? "speaking" : "ready"} speaker={speaker} maxHeight={190} onPress={introduce} />
          <Text style={{ color: colors.text, fontSize: 19, fontWeight: "900", textAlign: "center" }}>Your practice, your pace.</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19, textAlign: "center" }}>Tap your mentors to hear how each class works.</Text>
        </LinearGradient>
      </Card>
      {programs.map((program) => (
        <Pressable
          key={program.mode}
          onPress={() => { tap(); router.push({ pathname: "/setup", params: { mode: program.mode } }); }}
          style={({ pressed }) => ({ opacity: pressed ? 0.88 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] })}
        >
          <Card style={{ flexDirection: "row", gap: 14, alignItems: "flex-start" }}>
            <View style={{ width: 50, height: 50, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: `${program.tint}22`, borderWidth: 1, borderColor: `${program.tint}55` }}>
              <Text style={{ fontSize: 22 }}>{program.icon}</Text>
            </View>
            <View style={{ flex: 1, gap: 6 }}>
              <Chip label={program.label.toUpperCase()} color={program.tint} />
              <Text style={{ color: colors.text, fontSize: 17, fontWeight: "900" }}>{program.title}</Text>
              <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19 }}>{program.detail}</Text>
              <Text style={{ color: program.tint, fontWeight: "800", fontSize: 13, marginTop: 2 }}>Start {program.title.toLowerCase()} →</Text>
            </View>
          </Card>
        </Pressable>
      ))}
    </Page>
  );
}
