import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Button, Card, Notice, Page, SectionTitle, Title, commonStyles } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { evaluateInterview, getInterviewReport, type InterviewReport, type TranscriptLine } from "@/lib/api";
import { colors } from "@/theme";

export default function ReportScreen() {
  const { interviewId } = useLocalSearchParams<{ interviewId: string }>();
  const { token } = useAuth();
  const [report, setReport] = useState<InterviewReport | null>(null);
  const [transcript, setTranscript] = useState<TranscriptLine[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token || !interviewId) return;
    let active = true;
    void (async () => {
      try {
        let result;
        try {
          result = await getInterviewReport(token, interviewId);
        } catch {
          await evaluateInterview(token, interviewId);
          result = await getInterviewReport(token, interviewId);
        }
        if (active) {
          setReport(result.report);
          setTranscript(result.transcript);
        }
      } catch (loadError) {
        if (active) setError(loadError instanceof Error ? loadError.message : "Could not prepare your report.");
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [interviewId, token]);

  if (loading) {
    return <Page scroll={false}><ActivityIndicator color={colors.copper} style={{ flex: 1 }} /></Page>;
  }
  if (error || !report) {
    return (
      <Page>
        <Title eyebrow="Feedback">Report unavailable</Title>
        <Notice>{error || "Finish a session with a transcript before evaluating it."}</Notice>
        <Button title="Back to sessions" onPress={() => router.replace("/(tabs)/history")} />
      </Page>
    );
  }

  const details = report.report;
  const score = report.overallScore ?? details.overall_score;

  return (
    <Page>
      <Text onPress={() => router.replace("/(tabs)/history")} style={{ color: colors.copper, fontWeight: "800" }}>‹  Session history</Text>
      <Title eyebrow="Your AI-powered feedback" subtitle="A practical review of your performance and what to work on next.">
        Interview report
      </Title>
      <Card style={{ alignItems: "center", paddingVertical: 24, backgroundColor: "#28231D", borderColor: "#5A4635" }}>
        <Text style={{ color: colors.copper, fontSize: 46, fontWeight: "900" }}>{score}<Text style={{ fontSize: 15, color: colors.muted }}>/100</Text></Text>
        <Text style={{ color: colors.gold, fontSize: 10, fontWeight: "800", letterSpacing: 1.4 }}>OVERALL SCORE</Text>
      </Card>

      <Card>
        <Text style={{ color: colors.gold, fontSize: 10, fontWeight: "800", letterSpacing: 1 }}>RECOMMENDATION</Text>
        <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800", lineHeight: 25 }}>{details.recommendation}</Text>
        <View style={{ flexDirection: "row", gap: 9 }}>
          <View style={{ flex: 1, backgroundColor: colors.surfaceRaised, borderRadius: 12, padding: 12 }}>
            <Text style={commonStyles.muted}>Communication</Text><Text style={{ color: colors.text, fontWeight: "800" }}>{details.communication}/10</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: colors.surfaceRaised, borderRadius: 12, padding: 12 }}>
            <Text style={commonStyles.muted}>Problem solving</Text><Text style={{ color: colors.text, fontWeight: "800" }}>{details.problem_solving}/10</Text>
          </View>
        </View>
      </Card>

      <SectionTitle>Topic scores</SectionTitle>
      <Card>
        {details.topic_scores.map((topic) => (
          <View key={topic.topic} style={{ gap: 7 }}>
            <View style={commonStyles.spread}>
              <Text style={{ color: colors.text, fontWeight: "700", flex: 1 }}>{topic.topic}</Text>
              <Text style={{ color: colors.gold, fontWeight: "800" }}>{topic.score}/10</Text>
            </View>
            <View style={{ height: 5, borderRadius: 9, backgroundColor: "#3A332B" }}>
              <View style={{ width: `${Math.min(100, topic.score * 10)}%`, height: 5, borderRadius: 9, backgroundColor: colors.green }} />
            </View>
            <Text style={commonStyles.muted}>{topic.comments}</Text>
          </View>
        ))}
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>What went well</Text>
        {details.strengths.length ? details.strengths.map((item, index) => <Text key={`${item}-${index}`} style={commonStyles.text}>✦  {item}</Text>) : <Text style={commonStyles.muted}>No strengths were recorded.</Text>}
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800", marginTop: 6 }}>Growth areas</Text>
        {details.weaknesses.length ? details.weaknesses.map((item, index) => <Text key={`${item}-${index}`} style={commonStyles.muted}>•  {item}</Text>) : <Text style={commonStyles.muted}>No specific growth areas were recorded.</Text>}
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>Mistakes to fix</Text>
        {details.mistakes_to_fix.length ? details.mistakes_to_fix.map((item, index) => (
          <View key={`mistake-${index}`} style={{ backgroundColor: "#352522", borderRadius: 13, padding: 13, gap: 6 }}>
            <Text style={{ color: colors.text, fontWeight: "700" }}>{item.question}</Text>
            <Text style={{ color: colors.red, fontSize: 13 }}>Your answer: {item.student_answer}</Text>
            <Text style={{ color: colors.green, fontSize: 13 }}>Better answer: {item.correct_answer}</Text>
          </View>
        )) : <Text style={commonStyles.muted}>No critical mistakes recorded.</Text>}
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>Your study plan</Text>
        {details.study_plan.map((item, index) => (
          <View key={`${item.topic}-${index}`} style={{ backgroundColor: colors.surfaceRaised, borderRadius: 12, padding: 12, gap: 4 }}>
            <Text style={{ color: colors.text, fontWeight: "800" }}>{item.topic} · {item.days} days</Text>
            <Text style={commonStyles.muted}>{item.resources.join(", ")}</Text>
          </View>
        ))}
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontSize: 17, fontWeight: "800" }}>Session transcript</Text>
        {transcript.length ? transcript.map((line, index) => (
          <View key={`${line.seq}-${index}`} style={{ gap: 3 }}>
            <Text style={{ color: line.speaker === "student" || line.speaker === "user" ? colors.green : colors.gold, fontSize: 10, fontWeight: "800" }}>
              {line.speaker === "student" || line.speaker === "user" ? "YOU" : "MENTOR"}
            </Text>
            <Text style={commonStyles.text}>{line.text}</Text>
          </View>
        )) : <Text style={commonStyles.muted}>There is no transcript for this session.</Text>}
      </Card>
      <Button title="Start another session  →" onPress={() => router.replace("/setup")} />
    </Page>
  );
}
