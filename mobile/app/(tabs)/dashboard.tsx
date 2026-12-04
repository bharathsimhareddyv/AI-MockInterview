import { Link, router, useFocusEffect } from "expo-router";
import React, { useCallback, useState } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import { Button, Card, Notice, Page, SectionTitle, Title, commonStyles } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { getDashboard, type DashboardData } from "@/lib/api";
import { colors } from "@/theme";

export default function DashboardScreen() {
  const { user, token } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    if (!token) return;
    setError("");
    try {
      setData(await getDashboard(token));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Could not load your dashboard.");
    }
  }, [token]);
  useFocusEffect(useCallback(() => { void load(); }, [load]));

  const used = data?.user.monthlyMinutesUsed ?? user?.monthlyMinutesUsed ?? 0;
  const quota = data?.user.monthlyMinutesQuota ?? user?.monthlyMinutesQuota ?? 0;
  const percent = quota > 0 ? Math.min(100, (used / quota) * 100) : 0;

  return (
    <Page>
      <View style={commonStyles.spread}>
        <View style={{ flex: 1 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Image source={require("../../assets/icon.png")} resizeMode="cover" style={{ width: 30, height: 30, borderRadius: 10 }} />
            <Text style={{ color: colors.green, fontWeight: "800", letterSpacing: 1.4, fontSize: 10 }}>AI MENTOR STUDIO · BY BHARATH</Text>
          </View>
          <Text style={{ color: colors.text, fontSize: 23, fontWeight: "800", marginTop: 6 }}>Welcome, {user?.name?.split(" ")[0] || "Student"}</Text>
        </View>
        <Pressable onPress={() => router.push("/(tabs)/profile")} style={{ width: 44, height: 44, borderRadius: 16, backgroundColor: colors.surfaceRaised, borderWidth: 1, borderColor: colors.border, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: colors.copper, fontWeight: "900", fontSize: 17 }}>{user?.name?.[0]?.toUpperCase() ?? "S"}</Text>
        </Pressable>
      </View>

      <Card style={{ backgroundColor: "#28231D", borderColor: "#5A4635", padding: 21 }}>
        <Text style={{ color: colors.gold, fontSize: 11, fontWeight: "800", letterSpacing: 1.1 }}>YOUR NEXT PRACTICE</Text>
        <Text style={{ color: colors.text, fontSize: 23, fontWeight: "800", lineHeight: 29 }}>Walk in prepared.{`\n`}Leave more confident.</Text>
        <Text style={commonStyles.muted}>Personalized interview practice, mentor classes, and communication coaching.</Text>
        <Button title="Start a session  →" onPress={() => router.push("/setup")} />
      </Card>

      {error ? <Notice>{error}</Notice> : null}
      {!data && !error ? <ActivityIndicator color={colors.copper} /> : null}
      {data ? (
        <>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Card style={{ flex: 1 }}>
              <Text style={{ color: colors.gold, fontSize: 10, fontWeight: "800", letterSpacing: 0.8 }}>PRACTICE TIME</Text>
              <Text style={{ color: colors.text, fontSize: 24, fontWeight: "800" }}>{used}<Text style={{ color: colors.muted, fontSize: 13, fontWeight: "500" }}> / {quota} min</Text></Text>
              <View style={{ height: 6, backgroundColor: "#3A332B", borderRadius: 10 }}>
                <View style={{ width: `${percent}%`, height: 6, borderRadius: 10, backgroundColor: colors.green }} />
              </View>
            </Card>
            <Card style={{ flex: 1 }}>
              <Text style={{ color: colors.copper, fontSize: 10, fontWeight: "800", letterSpacing: 0.8 }}>TOPICS</Text>
              <Text style={{ color: colors.text, fontSize: 25, fontWeight: "800" }}>{data.user.technologies.length}</Text>
              <Text style={commonStyles.muted}>in your practice plan</Text>
            </Card>
          </View>

          <SectionTitle action={<Pressable onPress={() => router.push("/(tabs)/profile")}><Text style={{ color: colors.green, fontSize: 12, fontWeight: "700" }}>Manage →</Text></Pressable>}>Skill progress</SectionTitle>
          {data.techProgress.length ? data.techProgress.slice(0, 4).map((topic) => (
            <Card key={topic._id}>
              <View style={commonStyles.spread}>
                <Text style={{ color: colors.text, fontWeight: "700", flex: 1 }}>{topic.techName}</Text>
                <Text style={{ color: colors.gold, fontWeight: "800" }}>{Math.round(topic.avgScore)}/100</Text>
              </View>
              <View style={{ height: 5, borderRadius: 10, backgroundColor: "#3A332B" }}>
                <View style={{ width: `${Math.min(100, topic.avgScore)}%`, height: 5, borderRadius: 10, backgroundColor: colors.copper }} />
              </View>
              {topic.weakTopics.length > 0 ? <Text style={commonStyles.muted}>Focus next: {topic.weakTopics.slice(0, 3).join(", ")}</Text> : null}
            </Card>
          )) : <Card><Text style={commonStyles.muted}>Complete your first session to see topic scores and coaching insights here.</Text></Card>}

          <SectionTitle action={<Link href="/(tabs)/history" style={{ color: colors.green, fontSize: 12, fontWeight: "700" }}>See all →</Link>}>Recent sessions</SectionTitle>
          {data.recentInterviews.slice(0, 3).length ? data.recentInterviews.slice(0, 3).map((session) => (
            <Pressable
              key={session._id}
              onPress={() => router.push(session.status === "completed" ? `/report/${session._id}` : `/session/${session._id}`)}
            >
              <Card>
                <View style={commonStyles.spread}>
                  <Text style={{ color: colors.text, fontWeight: "800", textTransform: "capitalize", flex: 1 }}>{session.mode.replace("_", " ")}</Text>
                  <Text style={{ color: session.status === "completed" ? colors.gold : colors.green, fontSize: 12, fontWeight: "700" }}>
                    {session.status === "completed" ? "View report →" : "Resume →"}
                  </Text>
                </View>
                <Text style={commonStyles.muted}>{session.durationMin} min · {session.difficulty} · {new Date(session.createdAt).toLocaleDateString()}</Text>
              </Card>
            </Pressable>
          )) : <Card><Text style={commonStyles.muted}>Your completed interviews and mentor sessions will appear here.</Text></Card>}
        </>
      ) : null}
      <Title eyebrow="Designed for students" subtitle="Practice with Bharath & Bhargavi, get feedback, and build confidence one session at a time." />
    </Page>
  );
}
