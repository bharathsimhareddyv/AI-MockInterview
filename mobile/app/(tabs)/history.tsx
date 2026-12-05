import { router, useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, Text } from "react-native";
import { Card, Notice, Page, Title, commonStyles } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { getInterviews, type Interview } from "@/lib/api";
import { colors, fonts } from "@/theme";

export default function HistoryScreen() {
  const { token } = useAuth();
  const [interviews, setInterviews] = useState<Interview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError("");
    try {
      setInterviews((await getInterviews(token)).interviews);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load sessions.");
    } finally {
      setLoading(false);
    }
  }, [token]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  return (
    <Page>
      <Title eyebrow="Your practice" subtitle="Revisit live sessions or review your personalized coaching reports.">
        Session history
      </Title>
      {error ? <Notice>{error}</Notice> : null}
      {loading ? <ActivityIndicator color={colors.copper} /> : null}
      {!loading && interviews.length === 0 ? (
        <Card><Text style={commonStyles.muted}>No sessions yet. Start an interview or mentor class to see it here.</Text></Card>
      ) : null}
      {interviews.map((session) => (
        <Pressable
          key={session._id}
          onPress={() => router.push(session.status === "completed" ? `/report/${session._id}` : `/session/${session._id}`)}
        >
          <Card>
            <Text style={{ color: colors.gold, fontSize: 10, fontFamily: fonts.heading, letterSpacing: 1 }}>
              {new Date(session.createdAt).toLocaleDateString()}
            </Text>
            <Text style={{ color: colors.text, fontSize: 17, fontFamily: fonts.heading, textTransform: "capitalize" }}>
              {session.mode.replace("_", " ")}
            </Text>
            <Text style={commonStyles.muted}>{session.durationMin} min · {session.difficulty}</Text>
            <Text style={{ color: session.status === "completed" ? colors.green : colors.copper, fontSize: 12, fontFamily: fonts.heading }}>
              {session.status === "completed" ? "Open your report  →" : "Continue session  →"}
            </Text>
          </Card>
        </Pressable>
      ))}
    </Page>
  );
}
