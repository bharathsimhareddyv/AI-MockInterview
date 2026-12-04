import { router } from "expo-router";
import React from "react";
import { Image, Pressable, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { InterviewerAvatar } from "@/components/InterviewerAvatar";
import { Button, commonStyles } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { colors } from "@/theme";

export default function LandingScreen() {
  const { token, isLoading } = useAuth();

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background, paddingHorizontal: 22, paddingTop: 16, paddingBottom: 12 }} edges={["top", "bottom"]}>
      <View style={{ flex: 1, justifyContent: "space-between" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Image source={require("../assets/icon.png")} resizeMode="cover" style={{ width: 44, height: 44, borderRadius: 14 }} />
          <View>
            <Text style={{ color: colors.text, fontSize: 15, fontWeight: "900", letterSpacing: 0.6 }}>AI MENTOR STUDIO</Text>
            <Text style={{ color: colors.green, fontSize: 10, fontWeight: "800", letterSpacing: 1.8 }}>BY BHARATH</Text>
          </View>
        </View>

        <View style={{ alignItems: "center", gap: 15 }}>
          <View style={{ alignItems: "center", gap: 6 }}>
            <Text style={{ color: colors.green, fontSize: 10, fontWeight: "800", letterSpacing: 1.6 }}>YOUR NEXT BIG MOMENT STARTS HERE</Text>
            <Text style={{ color: colors.text, fontSize: 28, lineHeight: 34, fontWeight: "900", textAlign: "center" }}>
              Practice with your{"\n"}interview team
            </Text>
          </View>
          <InterviewerAvatar interviewer="panel" activity="ready" />
          <Text style={[commonStyles.muted, { maxWidth: 320, textAlign: "center" }]}>
            Meet Bharath and Bhargavi. Build confidence with live interview practice, coaching, and feedback made for students.
          </Text>
          <View style={{ flexDirection: "row", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
            {["Live practice", "Mentor classes", "Progress reports"].map((item) => (
              <View key={item} style={{ borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 20, paddingHorizontal: 10, paddingVertical: 7 }}>
                <Text style={{ color: colors.gold, fontSize: 10, fontWeight: "700" }}>{item}</Text>
              </View>
            ))}
          </View>
        </View>

        <View style={{ gap: 9 }}>
          {token ? (
            <Button title={isLoading ? "Loading your studio…" : "Continue to dashboard  →"} onPress={() => router.replace("/(tabs)/dashboard")} disabled={isLoading} />
          ) : (
            <>
              <Button title="Create your free account  →" onPress={() => router.push("/(auth)/register")} />
              <Pressable onPress={() => router.push("/(auth)/login")} style={{ alignItems: "center", paddingVertical: 10 }}>
                <Text style={{ color: colors.copper, fontWeight: "800", fontSize: 13 }}>Already registered? Log in</Text>
              </Pressable>
            </>
          )}
          <Text style={{ color: colors.muted, fontSize: 10, textAlign: "center" }}>
            AI practice for learning. Your session audio is not recorded.
          </Text>
        </View>
      </View>
    </SafeAreaView>
  );
}
