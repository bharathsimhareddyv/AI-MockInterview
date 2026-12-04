import React, { useEffect, useRef } from "react";
import { Animated, Image, Pressable, Text, useWindowDimensions, View } from "react-native";
import { colors } from "@/theme";

export type Interviewer = "panel" | "male" | "female";
export type AvatarActivity = "ready" | "listening" | "thinking" | "speaking";

interface InterviewerAvatarProps {
  interviewer: Interviewer;
  activity: AvatarActivity;
  compact?: boolean;
  onPress?: () => void;
}

const interviewers = [
  { gender: "male", name: "Bharath", image: require("../../assets/interviewer-bharath.png") },
  { gender: "female", name: "Bhargavi", image: require("../../assets/interviewer-bhargavi.png") },
] as const;

const activityLabels: Record<AvatarActivity, string> = {
  ready: "Ready when you are",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
};

export function InterviewerAvatar({
  interviewer,
  activity,
  compact = false,
  onPress,
}: InterviewerAvatarProps) {
  const pulse = useRef(new Animated.Value(0)).current;
  const waveBars = useRef(Array.from({ length: 5 }, () => new Animated.Value(0.25))).current;
  const isSpeaking = activity === "speaking";
  const { width: screenWidth } = useWindowDimensions();
  const avatarSize = compact ? 58 : Math.min(160, (screenWidth - 64) / 2);
  const portraitSize = compact ? 48 : avatarSize - 22;
  const avatarGap = compact ? 8 : Math.max(6, Math.min(18, (screenWidth - 44 - avatarSize * 2) / 2));

  useEffect(() => {
    const breathing = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 850, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 850, useNativeDriver: true }),
      ]),
    );
    breathing.start();
    return () => breathing.stop();
  }, [pulse]);

  useEffect(() => {
    if (!isSpeaking) {
      waveBars.forEach((bar) => bar.setValue(0.25));
      return;
    }

    const animations = waveBars.map((bar, index) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(index * 70),
          Animated.timing(bar, { toValue: 1, duration: 220, useNativeDriver: true }),
          Animated.timing(bar, { toValue: 0.25, duration: 220, useNativeDriver: true }),
        ]),
      ),
    );
    animations.forEach((animation) => animation.start());
    return () => animations.forEach((animation) => animation.stop());
  }, [isSpeaking, waveBars]);

  const activeName = interviewer === "panel"
    ? "Bharath & Bhargavi · Panel"
    : interviewer === "female" ? "Bhargavi" : "Bharath";

  return (
    <Pressable
      accessibilityRole={onPress ? "button" : "image"}
      accessibilityLabel={`${activeName}, ${activityLabels[activity]}`}
      onPress={onPress}
      style={{ alignItems: "center", gap: compact ? 4 : 11 }}
    >
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: avatarGap }}>
        {interviewers.map((person) => {
          const isActive = interviewer === "panel" || interviewer === person.gender;
          const ringScale = pulse.interpolate({
            inputRange: [0, 1],
            outputRange: isActive && isSpeaking ? [1, 1.08] : isActive ? [1, 1.025] : [1, 1],
          });
          const ringOpacity = pulse.interpolate({
            inputRange: [0, 1],
            outputRange: isActive && isSpeaking ? [0.35, 0.95] : isActive ? [0.2, 0.55] : [0.08, 0.16],
          });

          return (
            <View key={person.gender} style={{ alignItems: "center", gap: compact ? 3 : 7 }}>
              <View style={{ width: avatarSize, height: avatarSize, alignItems: "center", justifyContent: "center" }}>
                <Animated.View
                  style={{
                    position: "absolute",
                    width: avatarSize,
                    height: avatarSize,
                    borderRadius: avatarSize / 2,
                    borderWidth: compact ? 2 : 3,
                    borderColor: person.gender === "female" ? colors.green : colors.copper,
                    opacity: ringOpacity,
                    transform: [{ scale: ringScale }],
                    backgroundColor: person.gender === "female" ? colors.green : "#C58B47",
                  }}
                />
                <View
                  style={{
                    width: portraitSize,
                    height: portraitSize,
                    borderRadius: portraitSize / 2,
                    overflow: "hidden",
                    borderWidth: 3,
                    borderColor: colors.surface,
                    backgroundColor: colors.surfaceRaised,
                  }}
                >
                  <Image source={person.image} resizeMode="cover" style={{ width: "100%", height: "100%" }} />
                </View>
                {isSpeaking && isActive ? (
                  <View
                    accessibilityLabel={`${person.name} speaking`}
                    style={{
                      position: "absolute",
                      bottom: compact ? 2 : 9,
                      flexDirection: "row",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: compact ? 2 : 4,
                      height: compact ? 16 : 24,
                      minWidth: compact ? 36 : 55,
                      borderRadius: 16,
                      backgroundColor: "#151310E8",
                      paddingHorizontal: compact ? 6 : 8,
                    }}
                  >
                    {waveBars.map((bar, index) => (
                      <Animated.View
                        key={index}
                        style={{
                          width: compact ? 2 : 4,
                          height: compact ? 10 : 16,
                          borderRadius: 3,
                          backgroundColor: colors.green,
                          transform: [{ scaleY: bar }],
                        }}
                      />
                    ))}
                  </View>
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                style={{
                  color: isActive ? colors.text : colors.muted,
                  fontSize: compact ? 9 : 13,
                  fontWeight: isActive ? "800" : "600",
                }}
              >
                {person.name}
              </Text>
            </View>
          );
        })}
      </View>
      {!compact ? (
        <Text style={{ color: isSpeaking ? colors.green : colors.gold, fontSize: 11, fontWeight: "700" }}>
          {activityLabels[activity]} · {activeName}
        </Text>
      ) : null}
    </Pressable>
  );
}
