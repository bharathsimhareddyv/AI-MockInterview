import { Link, router, useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { HelloMic } from "@/components/HelloMic";
import { InterviewerAvatar } from "@/components/InterviewerAvatar";
import { Brand, Button, Card, Chip, Notice, Page, ProgressBar, ScoreBadge, SectionTitle, tap } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { getDashboard, type DashboardData } from "@/lib/api";
import { helloFrom, helloFromBoth } from "@/lib/greetings";
import { speakSequence, stopSpeaking } from "@/lib/speech";
import { colors, fonts } from "@/theme";

function greeting() {
  const hour = new Date().getHours();
  return hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
}

const quickStarts = [
  { mode: "interview", icon: "🎤", title: "Mock interview", tint: colors.avik },
  { mode: "mentor_class", icon: "📚", title: "Mentor class", tint: colors.arvi },
  { mode: "communication", icon: "🗣", title: "Speaking", tint: colors.accent },
  { mode: "mixed", icon: "✨", title: "Mixed", tint: colors.warning },
] as const;

export default function DashboardScreen() {
  const { user, token } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [speaker, setSpeaker] = useState<"male" | "female" | null>(null);
  const activeRef = useRef(true);
  useEffect(() => { activeRef.current = true; return () => { activeRef.current = false; stopSpeaking(); }; }, []);
  useFocusEffect(useCallback(() => () => { stopSpeaking(); setSpeaker(null); }, []));

  function sayHello(who: "male" | "female" | "both" = "both") {
    stopSpeaking();
    void speakSequence(who === "both" ? helloFromBoth(user?.name) : [helloFrom(who, user?.name)], {
      isActive: () => activeRef.current,
      onSegmentStart: (segment) => setSpeaker(segment.gender),
      onDone: () => setSpeaker(null),
    });
  }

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
  const completed = data?.stats?.completedSessions ?? data?.recentInterviews.filter((session) => session.status === "completed").length ?? 0;
  const avgScore = data?.techProgress.length
    ? Math.round(data.techProgress.reduce((sum, topic) => sum + topic.avgScore, 0) / data.techProgress.length)
    : null;

  return (
    <Page>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Brand size={34} />
        <Pressable onPress={() => { tap(); router.push("/(tabs)/profile"); }}>
          <View style={{ width: 42, height: 42, borderRadius: 21, alignItems: "center", justifyContent: "center", backgroundColor: colors.primary }}>
            <Text style={{ color: colors.onInk, fontFamily: fonts.heading, fontSize: 16 }}>{user?.name?.[0]?.toUpperCase() ?? "S"}</Text>
          </View>
        </Pressable>
      </View>

      <View style={{ gap: 2 }}>
        <Text style={{ color: colors.muted, fontSize: 14, fontFamily: fonts.body }}>{greeting()},</Text>
        <Text style={{ color: colors.text, fontSize: 27, fontFamily: fonts.headingHeavy, letterSpacing: -0.5 }}>{user?.name?.split(" ")[0] || "Student"}</Text>
      </View>

      <Card style={{ gap: 14 }}>
        <View style={{ gap: 6 }}>
          <Chip label="READY WHEN YOU ARE" />
          <Text style={{ color: colors.text, fontSize: 21, fontFamily: fonts.headingHeavy, lineHeight: 27 }}>Walk in prepared. Leave confident.</Text>
          <Text style={{ color: colors.muted, fontSize: 13, lineHeight: 19, fontFamily: fonts.body }}>Avik and Arvi are live in 3D and ready for your next practice.</Text>
        </View>
        <InterviewerAvatar interviewer="panel" activity={speaker ? "speaking" : "ready"} speaker={speaker} maxHeight={260} greet bare scene="laptop" onPress={() => sayHello("both")} />
        <HelloMic onHello={sayHello} />
        <Button title="Start a session" icon="▶" onPress={() => router.push("/setup")} />
      </Card>

      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
        {quickStarts.map((item) => (
          <Pressable
            key={item.mode}
            onPress={() => { tap(); router.push({ pathname: "/setup", params: { mode: item.mode } }); }}
            style={({ pressed }) => ({ flexBasis: "47%", flexGrow: 1, borderRadius: 18, padding: 14, gap: 8, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, opacity: pressed ? 0.85 : 1 })}
          >
            <View style={{ width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.backgroundDeep }}>
              <Text style={{ fontSize: 18 }}>{item.icon}</Text>
            </View>
            <Text style={{ color: colors.text, fontFamily: fonts.heading, fontSize: 13.5 }}>{item.title}</Text>
          </Pressable>
        ))}
      </View>

      {error ? <Notice>{error}</Notice> : null}
      {!data && !error ? <ActivityIndicator color={colors.text} /> : null}
      {data ? (
        <>
          <View style={{ flexDirection: "row", gap: 10 }}>
            {[
              { label: "Minutes", value: `${used}`, sub: `of ${quota}`, color: colors.accent },
              { label: "Sessions", value: `${completed}`, sub: "completed", color: colors.arvi },
              { label: "Readiness", value: data.stats?.readinessScore != null ? `${data.stats.readinessScore}` : avgScore === null ? "—" : `${avgScore}`, sub: data.stats?.readinessDelta ? `${data.stats.readinessDelta > 0 ? "+" : ""}${data.stats.readinessDelta} vs last` : "out of 100", color: colors.warning },
            ].map((stat) => (
              <View key={stat.label} style={{ flex: 1, borderRadius: 18, padding: 12, gap: 2, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
                <Text style={{ color: colors.muted, fontSize: 10, fontFamily: fonts.bodySemibold, letterSpacing: 0.8 }}>{stat.label.toUpperCase()}</Text>
                <Text style={{ color: colors.text, fontSize: 22, fontFamily: fonts.monoBold }}>{stat.value}</Text>
                <Text style={{ color: colors.faint, fontSize: 11 }}>{stat.sub}</Text>
              </View>
            ))}
          </View>
          <View style={{ gap: 6 }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Monthly practice time · {Math.round(percent)}% used</Text>
            <ProgressBar percent={percent} />
          </View>

          <SectionTitle action={<Pressable onPress={() => router.push("/(tabs)/profile")}><Text style={{ color: colors.copper, fontSize: 12, fontFamily: fonts.heading }}>Manage →</Text></Pressable>}>Skill progress</SectionTitle>
          {data.techProgress.length ? data.techProgress.slice(0, 4).map((topic) => (
            <Card key={topic._id} style={{ padding: 15, gap: 9 }}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
                <Text style={{ color: colors.text, fontFamily: fonts.heading, flex: 1 }}>{topic.techName}</Text>
                <ScoreBadge score={topic.avgScore} size="sm" />
              </View>
              <ProgressBar percent={topic.avgScore} />
              {topic.weakTopics.length > 0 ? <Text style={{ color: colors.muted, fontSize: 12 }}>Focus next: {topic.weakTopics.slice(0, 3).join(", ")}</Text> : null}
            </Card>
          )) : <Card><Text style={{ color: colors.muted, fontSize: 13 }}>Complete your first session to see topic scores and coaching insights here.</Text></Card>}

          <SectionTitle action={<Link href="/(tabs)/history" style={{ color: colors.copper, fontSize: 12, fontFamily: fonts.heading }}>See all →</Link>}>Recent sessions</SectionTitle>
          {data.recentInterviews.slice(0, 3).length ? data.recentInterviews.slice(0, 3).map((session) => (
            <Pressable key={session._id} onPress={() => router.push(session.status === "completed" ? `/report/${session._id}` : `/session/${session._id}`)}>
              <Card style={{ padding: 15, flexDirection: "row", alignItems: "center", gap: 12 }}>
                <View style={{ width: 42, height: 42, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft }}>
                  <Text style={{ fontSize: 18 }}>{session.mode === "mentor_class" ? "📚" : session.mode === "communication" ? "🗣" : session.mode === "mixed" ? "✨" : "🎤"}</Text>
                </View>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ color: colors.text, fontFamily: fonts.heading, textTransform: "capitalize" }}>{session.mode.replace("_", " ")}</Text>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>{session.durationMin} min · {session.difficulty} · {new Date(session.createdAt).toLocaleDateString()}</Text>
                </View>
                {session.status === "completed" ? <ScoreBadge score={session.score ?? null} size="sm" /> : <Chip label="RESUME" color={colors.success} />}
              </Card>
            </Pressable>
          )) : <Card><Text style={{ color: colors.muted, fontSize: 13 }}>Your completed interviews and mentor sessions will appear here.</Text></Card>}
        </>
      ) : null}
    </Page>
  );
}
