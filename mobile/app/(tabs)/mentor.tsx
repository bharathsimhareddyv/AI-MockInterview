import { router } from "expo-router";
import React from "react";
import { Text } from "react-native";
import { Button, Card, Page, Title, commonStyles } from "@/components/ui";
import { colors } from "@/theme";

const programs = [
  {
    title: "Mentor class",
    detail: "Learn technical topics step by step with clear explanations, practical examples, and space to ask questions.",
    label: "Guided learning",
    mode: "mentor_class" as const,
  },
  {
    title: "Communication studio",
    detail: "Practice introductions, STAR stories, English fluency, and concise explanations with supportive feedback.",
    label: "Speak with confidence",
    mode: "communication" as const,
  },
  {
    title: "Mixed practice",
    detail: "Combine technical questions with coaching and communication practice in one balanced session.",
    label: "A bit of everything",
    mode: "mixed" as const,
  },
];

export default function MentorScreen() {
  return (
    <Page>
      <Title eyebrow="Learn & grow" subtitle="Pick a coaching format that fits what you want to practice today.">
        Mentor studio
      </Title>
      <Card style={{ backgroundColor: "#28231D", borderColor: "#5A4635" }}>
        <Text style={{ color: colors.copper, fontSize: 28 }}>✦</Text>
        <Text style={{ color: colors.text, fontSize: 21, fontWeight: "800" }}>Your practice, your pace.</Text>
        <Text style={commonStyles.muted}>Bharath and Bhargavi can explain, challenge, encourage, and help you prepare for your next opportunity.</Text>
      </Card>
      {programs.map((program, index) => (
        <Card key={program.mode}>
          <Text style={{ color: index === 1 ? colors.gold : colors.green, fontSize: 10, fontWeight: "800", letterSpacing: 1.2 }}>
            {program.label.toUpperCase()}
          </Text>
          <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>{program.title}</Text>
          <Text style={commonStyles.muted}>{program.detail}</Text>
          <Button title={`Start ${program.title.toLowerCase()}  →`} onPress={() => router.push({ pathname: "/setup", params: { mode: program.mode } })} />
        </Card>
      ))}
    </Page>
  );
}
