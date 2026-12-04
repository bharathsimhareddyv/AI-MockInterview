import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { InterviewerAvatar } from "@/components/InterviewerAvatar";
import { Backdrop, Button, Logo } from "@/components/ui";
import { speakSequence, stopSpeaking, type SpeechSegment } from "@/lib/speech";
import { colors, gradients } from "@/theme";

const greeting: SpeechSegment[] = [
  { gender: "male", text: "Hello there! I'm Bharath. Welcome to AI Mentor Studio." },
  { gender: "female", text: "And I'm Bhargavi! Together we'll help you practice interviews, learn new topics, and speak with confidence." },
  { gender: "male", text: "Let's get started!" },
];

/** Step 1: silent animated welcome text. Step 2: the mentors greet you. */
export default function IntroScreen() {
  const { height } = useWindowDimensions();
  const [phase, setPhase] = useState<"welcome" | "greeting" | "done">("welcome");
  const [speaker, setSpeaker] = useState<"male" | "female" | null>(null);
  const [line, setLine] = useState("");
  const activeRef = useRef(true);

  const logo = useRef(new Animated.Value(0)).current;
  const words = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  const shine = useRef(new Animated.Value(0)).current;
  const welcomeOut = useRef(new Animated.Value(1)).current;
  const stage = useRef(new Animated.Value(0)).current;
  const caption = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    activeRef.current = true;
    Animated.sequence([
      Animated.spring(logo, { toValue: 1, friction: 6, tension: 60, useNativeDriver: true }),
      Animated.stagger(260, words.map((word) => Animated.timing(word, { toValue: 1, duration: 520, easing: Easing.out(Easing.cubic), useNativeDriver: true }))),
      Animated.timing(shine, { toValue: 1, duration: 900, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.delay(700),
      Animated.timing(welcomeOut, { toValue: 0, duration: 420, easing: Easing.in(Easing.quad), useNativeDriver: true }),
    ]).start(({ finished }) => {
      if (!finished || !activeRef.current) return;
      setPhase("greeting");
      Animated.timing(stage, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      void speakSequence(greeting, {
        isActive: () => activeRef.current,
        onSegmentStart: (segment) => {
          setSpeaker(segment.gender);
          setLine(segment.text);
          caption.setValue(0);
          Animated.timing(caption, { toValue: 1, duration: 320, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
        },
        onDone: () => {
          if (!activeRef.current) return;
          setSpeaker(null);
          setPhase("done");
          setTimeout(() => activeRef.current && router.replace("/landing"), 1100);
        },
        onError: () => setPhase("done"),
      });
    });
    return () => {
      activeRef.current = false;
      stopSpeaking();
    };
  }, [caption, logo, shine, stage, welcomeOut, words]);

  function continueToLanding() {
    activeRef.current = false;
    stopSpeaking();
    router.replace("/landing");
  }

  const tint = speaker === "female" ? colors.bhargavi : colors.bharath;
  const rise = (value: Animated.Value, distance = 18) => ({
    opacity: value,
    transform: [{ translateY: value.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }],
  });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={["top", "bottom"]}>
      <Backdrop />

      {phase === "welcome" ? (
        <Animated.View style={{ flex: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 28, opacity: welcomeOut }}>
          <Animated.View style={{ opacity: logo, transform: [{ scale: logo.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }}>
            <View style={{ padding: 6, borderRadius: 34, backgroundColor: "#ffffff0d", borderWidth: 1, borderColor: "#ffffff1a" }}>
              <Logo size={104} />
            </View>
          </Animated.View>
          <Animated.Text style={[{ color: colors.muted, fontSize: 16, fontWeight: "700", letterSpacing: 3, marginTop: 30 }, rise(words[0])]}>
            WELCOME TO
          </Animated.Text>
          <Animated.View style={[{ marginTop: 6, alignItems: "center" }, rise(words[1], 26)]}>
            <Text style={{ color: colors.text, fontSize: 36, lineHeight: 42, fontWeight: "900", letterSpacing: -0.8, textAlign: "center" }}>
              AI Mentor <Text style={{ color: "#C4B5FD" }}>Studio</Text>
            </Text>
            <View style={{ marginTop: 10, width: 190, height: 3, borderRadius: 2, overflow: "hidden", backgroundColor: "#ffffff14" }}>
              <Animated.View style={{ width: 190, height: 3, transform: [{ translateX: shine.interpolate({ inputRange: [0, 1], outputRange: [-190, 0] }) }] }}>
                <LinearGradient colors={gradients.brand} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1 }} />
              </Animated.View>
            </View>
          </Animated.View>
          <Animated.Text style={[{ color: colors.accent, fontSize: 15, fontWeight: "800", letterSpacing: 1.4, marginTop: 14 }, rise(words[2])]}>
            by Bharath
          </Animated.Text>
        </Animated.View>
      ) : (
        <View style={{ flex: 1, paddingHorizontal: 20, paddingVertical: 14, justifyContent: "space-between" }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10 }}>
            <Logo size={34} />
            <Text style={{ color: colors.text, fontSize: 16, fontWeight: "900" }}>AI Mentor Studio</Text>
          </View>

          <Animated.View style={{ alignItems: "center", gap: 18, opacity: stage, transform: [{ translateY: stage.interpolate({ inputRange: [0, 1], outputRange: [40, 0] }) }] }}>
            <InterviewerAvatar
              interviewer="panel"
              activity={speaker ? "speaking" : "ready"}
              speaker={speaker}
              waving={speaker && line !== greeting[2].text ? speaker : null}
              maxHeight={height * 0.44}
            />
            <Animated.View style={{
              minHeight: 96,
              maxWidth: 380,
              width: "100%",
              borderRadius: 22,
              borderWidth: 1,
              borderColor: speaker ? `${tint}88` : colors.border,
              backgroundColor: colors.surfaceGlass,
              paddingHorizontal: 18,
              paddingVertical: 14,
              justifyContent: "center",
              opacity: line ? caption : 1,
              transform: [{ translateY: caption.interpolate({ inputRange: [0, 1], outputRange: [8, 0] }) }],
            }}>
              {speaker ? <Text style={{ color: tint, fontSize: 11, fontWeight: "900", letterSpacing: 1.2, marginBottom: 6 }}>{speaker === "female" ? "BHARGAVI" : "BHARATH"}</Text> : null}
              <Text style={{ color: colors.text, fontSize: 16, lineHeight: 23, fontWeight: "700" }}>
                {line || "Your mentors are joining…"}
              </Text>
            </Animated.View>
          </Animated.View>

          <Button title={phase === "done" ? "Let's go" : "Continue"} variant={phase === "done" ? "primary" : "secondary"} onPress={continueToLanding} />
        </View>
      )}

      {phase === "welcome" ? (
        <Pressable onPress={continueToLanding} style={{ position: "absolute", bottom: 26, alignSelf: "center", paddingHorizontal: 18, paddingVertical: 10 }}>
          <Text style={{ color: colors.faint, fontSize: 12, fontWeight: "700" }}>Skip</Text>
        </Pressable>
      ) : null}
    </SafeAreaView>
  );
}
