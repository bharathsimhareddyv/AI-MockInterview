import * as Speech from "expo-speech";
import { router } from "expo-router";
import React, { useEffect, useRef, useState } from "react";
import { Animated, Image, Pressable, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { speakAsInterviewer } from "@/lib/speech";
import { colors } from "@/theme";

const welcomeMessage = "Hello there! This is Bharath. Let's start. Welcome to AI Mentor Studio by Bharath.";

export default function IntroScreen() {
  const [speaking, setSpeaking] = useState(false);
  const [notice, setNotice] = useState("");
  const { height } = useWindowDimensions();
  const bob = useRef(new Animated.Value(0)).current;
  const activeRef = useRef(true);
  const avatarHeight = Math.min(height * 0.53, 460);
  const avatarWidth = avatarHeight * (504 / 832);

  useEffect(() => {
    activeRef.current = true;
    const idleAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: -6, duration: 720, useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 720, useNativeDriver: true }),
      ]),
    );
    idleAnimation.start();
    void speakAsInterviewer(welcomeMessage, "male", {
      isActive: () => activeRef.current,
      onStart: () => setSpeaking(true),
      onDone: () => {
        setSpeaking(false);
        if (activeRef.current) router.replace("/landing");
      },
      onError: () => {
        setSpeaking(false);
        setNotice("The welcome voice is unavailable. You can continue to the landing page.");
      },
      onVoiceLookupError: () => setNotice("Using your phone's default English voice."),
    });
    return () => {
      activeRef.current = false;
      idleAnimation.stop();
      Speech.stop();
    };
  }, [bob]);

  function continueToLanding() {
    activeRef.current = false;
    Speech.stop();
    router.replace("/landing");
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, paddingHorizontal: 22, paddingVertical: 18 }} edges={["top", "bottom"]}>
      <View style={{ flex: 1, alignItems: "center", justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Image source={require("../assets/icon.png")} resizeMode="cover" style={{ width: 42, height: 42, borderRadius: 13 }} />
          <View>
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: "900", letterSpacing: 0.7 }}>AI MENTOR STUDIO</Text>
            <Text style={{ color: colors.green, fontSize: 10, fontWeight: "800", letterSpacing: 1.8 }}>BY BHARATH</Text>
          </View>
        </View>

        <View style={{ alignItems: "center", gap: 18 }}>
          <Animated.View style={{ transform: [{ translateY: bob }] }}>
            <Image
              source={require("../assets/bharath-standing.png")}
              resizeMode="contain"
              style={{ width: avatarWidth, height: avatarHeight, borderRadius: 22 }}
            />
          </Animated.View>
          <View style={{ backgroundColor: colors.surface, borderColor: speaking ? colors.green : colors.border, borderWidth: 1, borderRadius: 18, paddingHorizontal: 18, paddingVertical: 13, maxWidth: 330 }}>
            <Text style={{ color: colors.text, fontSize: 15, lineHeight: 22, textAlign: "center", fontWeight: "700" }}>
              “Hello there! This is Bharath. Let’s start. Welcome to AI Mentor Studio by Bharath.”
            </Text>
          </View>
          {speaking ? (
            <View style={{ flexDirection: "row", gap: 5, alignItems: "center" }}>
              {[0, 1, 2, 3, 4].map((item) => (
                <Animated.View key={item} style={{ width: 4, height: 18 + (item % 2) * 8, borderRadius: 4, backgroundColor: colors.green, opacity: 0.7 + (item % 2) * 0.3 }} />
              ))}
              <Text style={{ color: colors.green, fontSize: 11, fontWeight: "800", marginLeft: 5 }}>Bharath is speaking</Text>
            </View>
          ) : null}
          {notice ? <Text style={{ color: colors.gold, fontSize: 11, textAlign: "center" }}>{notice}</Text> : null}
        </View>

        <Pressable onPress={continueToLanding} style={{ padding: 14 }}>
          <Text style={{ color: colors.copper, fontSize: 13, fontWeight: "800" }}>Continue to the landing page  →</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
