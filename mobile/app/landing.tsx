import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { HelloMic } from "@/components/HelloMic";
import { InterviewerAvatar } from "@/components/InterviewerAvatar";
import { Backdrop, Brand, Button } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { helloFrom, helloFromBoth } from "@/lib/greetings";
import { speakSequence, stopSpeaking } from "@/lib/speech";
import { colors, fonts } from "@/theme";

const features = [
  { icon: "🎙", title: "Live voice interviews", detail: "Speak naturally — your mentors listen and reply aloud." },
  { icon: "📚", title: "Mentor classes", detail: "Step-by-step lessons with notes you can export as PDF." },
  { icon: "📈", title: "Smart reports", detail: "Scores, strengths and what to practice next." },
];

export default function LandingScreen() {
  const { token, isLoading, user } = useAuth();
  const { height } = useWindowDimensions();
  const [speaker, setSpeaker] = useState<"male" | "female" | null>(null);
  const activeRef = useRef(true);
  const rise = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    activeRef.current = true;
    Animated.timing(rise, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
    return () => {
      activeRef.current = false;
      stopSpeaking();
    };
  }, [rise]);

  function sayHello(who: "male" | "female" | "both" = "both") {
    stopSpeaking();
    void speakSequence(who === "both" ? helloFromBoth(user?.name) : [helloFrom(who, user?.name)], {
      isActive: () => activeRef.current,
      onSegmentStart: (segment) => setSpeaker(segment.gender),
      onDone: () => setSpeaker(null),
    });
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "bottom"]}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: 20, paddingTop: 10, paddingBottom: 16, gap: 18, justifyContent: "space-between" }} showsVerticalScrollIndicator={false}>
        <Brand size={38} subtitle="Practice · Learn · Grow" />

        <Animated.View style={{ alignItems: "center", gap: 14, opacity: rise, transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }] }}>
          <Text style={{ color: colors.text, fontSize: height < 760 ? 26 : 30, lineHeight: height < 760 ? 32 : 36, fontFamily: fonts.headingHeavy, textAlign: "center", letterSpacing: -0.6 }}>
            Meet your <Text style={{ color: colors.accent }}>AI interview</Text>{"\n"}team
          </Text>
          <InterviewerAvatar
            interviewer="panel"
            activity={speaker ? "speaking" : "ready"}
            speaker={speaker}
            maxHeight={Math.min(290, height * 0.34)}
            greet
            bare
            scene="laptop"
            onPress={() => sayHello("both")}
          />
          <HelloMic onHello={sayHello} />
          <Text style={{ color: colors.faint, fontSize: 11 }}>or tap Avik & Arvi to hear them</Text>
          <View style={{ width: "100%", gap: 8 }}>
            {features.map((feature) => (
              <View key={feature.title} style={{ flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.surfaceGlass, borderWidth: 1, borderColor: colors.border, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 }}>
                <View style={{ width: 36, height: 36, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: colors.primarySoft }}>
                  <Text style={{ fontSize: 17 }}>{feature.icon}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.text, fontSize: 13, fontFamily: fonts.heading }}>{feature.title}</Text>
                  <Text style={{ color: colors.muted, fontSize: 11, lineHeight: 16 }}>{feature.detail}</Text>
                </View>
              </View>
            ))}
          </View>
        </Animated.View>

        <View style={{ gap: 6 }}>
          {token ? (
            <Button title={isLoading ? "Loading your studio…" : "Continue to dashboard"} icon="→" onPress={() => router.replace("/(tabs)/dashboard")} disabled={isLoading} />
          ) : (
            <>
              <Button title="Create your free account" onPress={() => router.push("/(auth)/register")} />
              <Pressable onPress={() => router.push("/(auth)/login")} style={{ alignItems: "center", paddingVertical: 10 }}>
                <Text style={{ color: colors.muted, fontSize: 13 }}>Already registered? <Text style={{ color: colors.copper, fontFamily: fonts.heading }}>Log in</Text></Text>
              </Pressable>
            </>
          )}
          <Text style={{ color: colors.faint, fontSize: 10, textAlign: "center" }}>AI practice for learning. Your session audio is never recorded.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
