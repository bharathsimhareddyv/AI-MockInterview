import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, Text, useWindowDimensions, View } from "react-native";
import { Mentor3D } from "@/components/Mentor3D";
import { MentorCharacter, type MentorMood, type MentorPerson } from "@/components/MentorCharacter";
import { colors, gradients } from "@/theme";

export type Interviewer = "panel" | "male" | "female";
export type AvatarActivity = "ready" | "listening" | "thinking" | "speaking";

export const mentorName = (person: MentorPerson) => (person === "female" ? "Bhargavi" : "Bharath");

const activityLabels: Record<AvatarActivity, string> = {
  ready: "Ready",
  listening: "Listening",
  thinking: "Thinking",
  speaking: "Speaking",
};

interface InterviewerAvatarProps {
  interviewer: Interviewer;
  activity: AvatarActivity;
  /** In panel mode: which mentor is currently talking. */
  speaker?: MentorPerson | null;
  compact?: boolean;
  /** Maximum height available for the stage (characters scale to fit). */
  maxHeight?: number;
  waving?: MentorPerson | null;
  onPress?: () => void;
}

export function VoiceWave({ active, color, bars = 5, height = 16 }: { active: boolean; color: string; bars?: number; height?: number }) {
  const values = useRef(Array.from({ length: bars }, () => new Animated.Value(0.3))).current;
  useEffect(() => {
    if (!active) {
      values.forEach((value) => Animated.timing(value, { toValue: 0.3, duration: 180, useNativeDriver: true }).start());
      return;
    }
    let alive = true;
    const timers: Array<ReturnType<typeof setTimeout>> = [];
    values.forEach((value, index) => {
      const step = () => {
        if (!alive) return;
        const duration = 120 + Math.random() * 160;
        Animated.timing(value, { toValue: 0.25 + Math.random() * 0.75, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true }).start();
        timers[index] = setTimeout(step, duration);
      };
      step();
    });
    return () => {
      alive = false;
      timers.forEach(clearTimeout);
    };
  }, [active, values]);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 3, height }}>
      {values.map((value, index) => (
        <Animated.View key={index} style={{ width: 3, height, borderRadius: 2, backgroundColor: color, transform: [{ scaleY: value }] }} />
      ))}
    </View>
  );
}

function moodFor(person: MentorPerson, interviewer: Interviewer, activity: AvatarActivity, speaker?: MentorPerson | null): { mood: MentorMood; dimmed: boolean } {
  const included = interviewer === "panel" || interviewer === person;
  if (!included) return { mood: "idle", dimmed: true };
  if (activity === "speaking") {
    if (interviewer === "panel") {
      const talking = (speaker ?? "male") === person;
      return { mood: talking ? "speaking" : "listening", dimmed: false };
    }
    return { mood: "speaking", dimmed: false };
  }
  if (activity === "listening") return { mood: "listening", dimmed: false };
  if (activity === "thinking") return { mood: "thinking", dimmed: false };
  return { mood: "idle", dimmed: false };
}

function Seat({
  person,
  mood,
  dimmed,
  size,
  compact,
  waving,
}: {
  person: MentorPerson;
  mood: MentorMood;
  dimmed: boolean;
  size: number;
  compact: boolean;
  waving: boolean;
}) {
  const glow = useRef(new Animated.Value(0)).current;
  const talking = mood === "speaking";
  const tint = person === "female" ? colors.bhargavi : colors.bharath;

  useEffect(() => {
    if (!talking) {
      Animated.timing(glow, { toValue: 0, duration: 260, useNativeDriver: true }).start();
      return;
    }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(glow, { toValue: 1, duration: 620, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(glow, { toValue: 0.45, duration: 620, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [talking, glow]);

  const characterHeight = size * 1.3;
  const frame = size * 1.02;

  return (
    <View style={{ alignItems: "center", gap: compact ? 4 : 8 }}>
      <View style={{ width: frame, height: characterHeight * 0.98, alignItems: "center", justifyContent: "flex-end" }}>
        <Animated.View
          style={{
            position: "absolute",
            bottom: 0,
            width: frame,
            height: frame,
            borderRadius: frame / 2,
            backgroundColor: tint,
            opacity: glow.interpolate({ inputRange: [0, 1], outputRange: [0, 0.38] }),
            transform: [{ scale: glow.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1.08] }) }],
          }}
        />
        <View style={{ position: "absolute", bottom: 0, width: frame, height: frame, borderRadius: frame / 2, overflow: "hidden", borderWidth: compact ? 1.5 : 2, borderColor: talking ? tint : colors.border }}>
          <LinearGradient
            colors={person === "female" ? ["#3B1D4A", "#1A1533"] : ["#16264A", "#101A33"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 1 }}
            style={{ flex: 1 }}
          />
        </View>
        <View style={{ position: "absolute", bottom: 0, width: frame, height: characterHeight, borderBottomLeftRadius: frame / 2, borderBottomRightRadius: frame / 2, overflow: "hidden", alignItems: "center", justifyContent: "flex-end" }}>
          {compact
            ? <MentorCharacter person={person} mood={mood} size={size} dimmed={dimmed} waving={waving} />
            : <Mentor3D person={person} mood={mood} size={size} dimmed={dimmed} waving={waving} />}
        </View>
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: compact ? 6 : 10, paddingVertical: compact ? 2 : 5, borderRadius: 999, backgroundColor: talking ? `${tint}26` : colors.surfaceGlass, borderWidth: 1, borderColor: talking ? `${tint}88` : colors.border }}>
        {talking ? <VoiceWave active color={tint} bars={4} height={compact ? 8 : 12} /> : <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dimmed ? colors.faint : tint }} />}
        <Text numberOfLines={1} style={{ color: dimmed ? colors.faint : colors.text, fontSize: compact ? 9 : 12, fontWeight: "800" }}>{mentorName(person)}</Text>
      </View>
    </View>
  );
}

export function InterviewerAvatar({
  interviewer,
  activity,
  speaker = null,
  compact = false,
  maxHeight,
  waving = null,
  onPress,
}: InterviewerAvatarProps) {
  const { width: screenWidth } = useWindowDimensions();
  const people: MentorPerson[] = interviewer === "panel" ? ["male", "female"] : [interviewer];
  const perRow = people.length;
  const widthBudget = (screenWidth - 64) / perRow - (perRow > 1 ? 10 : 0);
  let size = compact ? 54 : Math.min(perRow > 1 ? 150 : 200, widthBudget);
  if (maxHeight) size = Math.min(size, (maxHeight - (compact ? 22 : 40)) / 1.3);
  size = Math.max(40, size);

  const activeName = interviewer === "panel"
    ? activity === "speaking" && speaker ? `${mentorName(speaker)} · Panel` : "Bharath & Bhargavi"
    : mentorName(interviewer);

  return (
    <Pressable
      accessibilityRole={onPress ? "button" : "image"}
      accessibilityLabel={`${activeName}, ${activityLabels[activity]}`}
      onPress={onPress}
      style={{ alignItems: "center", gap: compact ? 4 : 10 }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: compact ? 6 : 14 }}>
        {people.map((person) => {
          const { mood, dimmed } = moodFor(person, interviewer, activity, speaker);
          return <Seat key={person} person={person} mood={mood} dimmed={dimmed} size={size} compact={compact} waving={waving === person} />;
        })}
      </View>
      {!compact ? (
        <LinearGradient colors={gradients.brandSoft} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 }}>
          <Text style={{ color: activity === "speaking" ? colors.accent : colors.muted, fontSize: 11, fontWeight: "800", letterSpacing: 0.4 }}>
            {activityLabels[activity].toUpperCase()} · {activeName}
          </Text>
        </LinearGradient>
      ) : null}
    </Pressable>
  );
}
