import { router, useLocalSearchParams } from "expo-router";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Button, Card, Notice, Page, SectionTitle, Title, commonStyles } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { evaluateInterview, getInterviewReport, type InterviewReport, type TranscriptLine } from "@/lib/api";
import { colors, fonts } from "@/theme";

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
      <Text onPress={() => router.replace("/(tabs)/history")} style={{ color: colors.copper, fontFamily: fonts.heading }}>‹  Session history</Text>
      <Title eyebrow="Your AI-powered feedback" subtitle="A practical review of your performance and what to work on next.">
        Interview report
      </Title>
      <Card glow style={{ alignItems: "center", paddingVertical: 24 }}>
        <Text style={{ color: colors.text, fontSize: 46, fontFamily: fonts.monoBold }}>{score}<Text style={{ fontSize: 15, color: colors.muted }}>/100</Text></Text>
        <Text style={{ color: colors.gold, fontSize: 10, fontFamily: fonts.heading, letterSpacing: 1.4 }}>OVERALL SCORE</Text>
        {details.session_stats ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6, marginTop: 6 }}>
            {[
              `⏱ ${details.session_stats.minutes_used || "?"} / ${details.session_stats.minutes_scheduled} min`,
              `❓ ${details.session_stats.questions_asked} questions`,
              `💬 ${details.session_stats.student_responses} answers`,
              `✍ ~${details.session_stats.avg_answer_words} words/answer`,
            ].map((chip) => (
              <View key={chip} style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border }}>
                <Text style={{ color: colors.muted, fontSize: 11, fontFamily: fonts.bodySemibold }}>{chip}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      {details.summary ? (
        <Card>
          <Text style={{ color: colors.accent, fontSize: 10, fontFamily: fonts.heading, letterSpacing: 1 }}>SUMMARY</Text>
          <Text style={commonStyles.text}>{details.summary}</Text>
        </Card>
      ) : null}

      <Card>
        <Text style={{ color: colors.gold, fontSize: 10, fontFamily: fonts.heading, letterSpacing: 1 }}>RECOMMENDATION</Text>
        <Text style={{ color: colors.text, fontSize: 18, fontFamily: fonts.heading, lineHeight: 25 }}>{details.recommendation}</Text>
        <View style={{ flexDirection: "row", gap: 9 }}>
          <View style={{ flex: 1, backgroundColor: colors.surfaceRaised, borderRadius: 12, padding: 12 }}>
            <Text style={commonStyles.muted}>Communication</Text><Text style={{ color: colors.text, fontFamily: fonts.monoBold }}>{details.communication}/10</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: colors.surfaceRaised, borderRadius: 12, padding: 12 }}>
            <Text style={commonStyles.muted}>Problem solving</Text><Text style={{ color: colors.text, fontFamily: fonts.monoBold }}>{details.problem_solving}/10</Text>
          </View>
        </View>
      </Card>

      <SectionTitle>Topic scores</SectionTitle>
      <Card>
        {details.topic_scores.map((topic) => (
          <View key={topic.topic} style={{ gap: 7 }}>
            <View style={commonStyles.spread}>
              <Text style={{ color: colors.text, fontFamily: fonts.bodySemibold, flex: 1 }}>{topic.topic}</Text>
              <Text style={{ color: topic.assessed === false ? colors.faint : colors.text, fontFamily: fonts.mono }}>{topic.assessed === false ? "Not assessed" : `${topic.score}/10`}</Text>
            </View>
            {topic.assessed === false ? null : (
              <View style={{ height: 5, borderRadius: 9, backgroundColor: colors.primarySoft }}>
                <View style={{ width: `${Math.min(100, topic.score * 10)}%`, height: 5, borderRadius: 9, backgroundColor: colors.primary }} />
              </View>
            )}
            <Text style={commonStyles.muted}>{topic.comments}</Text>
          </View>
        ))}
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontSize: 17, fontFamily: fonts.heading }}>What went well</Text>
        {details.strengths.length ? details.strengths.map((item, index) => <Text key={`${item}-${index}`} style={commonStyles.text}>✦  {item}</Text>) : <Text style={commonStyles.muted}>No strengths were recorded.</Text>}
        <Text style={{ color: colors.text, fontSize: 17, fontFamily: fonts.heading, marginTop: 6 }}>Growth areas</Text>
        {details.weaknesses.length ? details.weaknesses.map((item, index) => <Text key={`${item}-${index}`} style={commonStyles.muted}>•  {item}</Text>) : <Text style={commonStyles.muted}>No specific growth areas were recorded.</Text>}
      </Card>

      {details.communication_feedback ? (
        <Card>
          <Text style={{ color: colors.text, fontSize: 17, fontFamily: fonts.heading }}>How you communicated</Text>
          <Text style={commonStyles.text}>{details.communication_feedback}</Text>
        </Card>
      ) : null}

      {details.question_breakdown?.length ? (
        <>
          <SectionTitle>Question by question</SectionTitle>
          {details.question_breakdown.map((item, index) => {
            const tone = item.verdict === "correct" ? colors.success : item.verdict === "partially_correct" ? colors.warning : item.verdict === "incorrect" ? colors.danger : colors.faint;
            const label = item.verdict === "correct" ? "Correct" : item.verdict === "partially_correct" ? "Partly correct" : item.verdict === "incorrect" ? "Incorrect" : "Not answered";
            return (
              <Card key={`q-${index}`} style={{ gap: 8, borderLeftWidth: 3, borderLeftColor: tone }}>
                <View style={commonStyles.spread}>
                  <Text style={{ color: tone, fontSize: 10, fontFamily: fonts.headingHeavy, letterSpacing: 0.8 }}>Q{index + 1} · {label.toUpperCase()}{item.topic ? ` · ${item.topic}` : ""}</Text>
                  <Text style={{ color: colors.text, fontFamily: fonts.monoBold }}>{item.score}/10</Text>
                </View>
                <Text style={{ color: colors.text, fontFamily: fonts.bodySemibold, lineHeight: 20 }}>{item.question}</Text>
                <Text style={commonStyles.muted}>You said: {item.answer_summary}</Text>
                <Text style={{ color: colors.text, fontSize: 13, lineHeight: 19 }}>💡 {item.feedback}</Text>
              </Card>
            );
          })}
        </>
      ) : null}

      <Card>
        <Text style={{ color: colors.text, fontSize: 17, fontFamily: fonts.heading }}>Mistakes to fix</Text>
        {details.mistakes_to_fix.length ? details.mistakes_to_fix.map((item, index) => (
          <View key={`mistake-${index}`} style={{ backgroundColor: `${colors.danger}0F`, borderWidth: 1, borderColor: `${colors.danger}33`, borderRadius: 13, padding: 13, gap: 6 }}>
            <Text style={{ color: colors.text, fontFamily: fonts.bodySemibold }}>{item.question}</Text>
            <Text style={{ color: colors.red, fontSize: 13 }}>Your answer: {item.student_answer}</Text>
            <Text style={{ color: colors.green, fontSize: 13 }}>Better answer: {item.correct_answer}</Text>
          </View>
        )) : <Text style={commonStyles.muted}>No critical mistakes recorded.</Text>}
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontSize: 17, fontFamily: fonts.heading }}>Your study plan</Text>
        {details.study_plan.map((item, index) => (
          <View key={`${item.topic}-${index}`} style={{ backgroundColor: colors.surfaceRaised, borderRadius: 12, padding: 12, gap: 4 }}>
            <Text style={{ color: colors.text, fontFamily: fonts.heading }}>{item.topic} · {item.days} days</Text>
            <Text style={commonStyles.muted}>{item.resources.join(", ")}</Text>
          </View>
        ))}
      </Card>

      <Card>
        <Text style={{ color: colors.text, fontSize: 17, fontFamily: fonts.heading }}>Session transcript</Text>
        {transcript.length ? transcript.map((line, index) => (
          <View key={`${line.seq}-${index}`} style={{ gap: 3 }}>
            <Text style={{ color: line.speaker === "student" || line.speaker === "user" ? colors.green : colors.gold, fontSize: 10, fontFamily: fonts.heading }}>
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
