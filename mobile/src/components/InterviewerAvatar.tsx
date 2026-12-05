import React, { useEffect, useRef } from "react";
import { Animated, Easing, Pressable, Text, useWindowDimensions, View } from "react-native";
import { Mentor3D } from "@/components/Mentor3D";
import { PERSONA, mentorName, type MentorMood, type MentorPerson } from "@/avatars/models";
import { colors, fonts } from "@/theme";

export { mentorName };
export type Interviewer = "panel" | "male" | "female";
export type AvatarActivity = "ready" | "listening" | "thinking" | "speaking";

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
  /** Wave and smile once the 3D models have loaded. */
  greet?: boolean;
  /** 3D set: "laptop" (working at a desk, home screens) or "desk" (seated interviewer). */
  scene?: "none" | "laptop" | "desk";
  /** Transparent: the 3D models sit directly on the page instead of in a beige box. */
  bare?: boolean;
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

/** One beige 3D stage cell with a live model and a name tag. */
function Seat({ person, mood, dimmed, size, compact, waving, greet, scene, bare }: {
  person: MentorPerson;
  mood: MentorMood;
  dimmed: boolean;
  size: number;
  compact: boolean;
  waving: boolean;
  greet: boolean;
  scene: "none" | "laptop" | "desk";
  bare: boolean;
}) {
  const talking = mood === "speaking";
  const tint = PERSONA[person].tint;
  const height = size * 1.3;
  return (
    <View style={{ alignItems: "center", gap: compact ? 4 : 8 }}>
      <View style={bare
        ? { width: size, height, overflow: "hidden" }
        : { width: size, height, borderRadius: compact ? 14 : 22, overflow: "hidden", backgroundColor: colors.stage, borderWidth: talking ? 1.5 : 1, borderColor: talking ? tint : colors.border }}>
        {bare ? null : <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: height * 0.22, backgroundColor: colors.stageFloor, opacity: 0.55 }} />}
        <Mentor3D person={person} mood={mood} size={size} height={height} dimmed={dimmed} waving={waving} greet={greet} scene={scene} />
      </View>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: compact ? 6 : 10, paddingVertical: compact ? 2 : 4, borderRadius: 999, backgroundColor: colors.surface, borderWidth: 1, borderColor: talking ? `${tint}66` : colors.border }}>
        {talking ? <VoiceWave active color={tint} bars={4} height={compact ? 8 : 11} /> : <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: dimmed ? colors.faint : colors.success }} />}
        <Text numberOfLines={1} style={{ color: dimmed ? colors.faint : colors.text, fontSize: compact ? 9 : 12, fontFamily: fonts.bodySemibold }}>{mentorName(person)}</Text>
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
  greet = false,
  scene = "none",
  bare = false,
  onPress,
}: InterviewerAvatarProps) {
  const { width: screenWidth } = useWindowDimensions();
  const people: MentorPerson[] = interviewer === "panel" ? ["male", "female"] : [interviewer];
  const perRow = people.length;
  const widthBudget = (screenWidth - 64) / perRow - (perRow > 1 ? 10 : 0);
  let size = compact ? 64 : Math.min(perRow > 1 ? 160 : 230, widthBudget);
  if (maxHeight) size = Math.min(size, (maxHeight - (compact ? 22 : 40)) / 1.3);
  size = Math.max(48, size);

  const activeName = interviewer === "panel"
    ? activity === "speaking" && speaker ? `${mentorName(speaker)} · Panel` : "Avik & Arvi"
    : mentorName(interviewer);

  return (
    <Pressable
      accessibilityRole={onPress ? "button" : "image"}
      accessibilityLabel={`${activeName}, ${activityLabels[activity]}`}
      onPress={onPress}
      style={{ alignItems: "center", gap: compact ? 4 : 10 }}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "center", gap: compact ? 6 : 10 }}>
        {people.map((person, index) => {
          const { mood, dimmed } = moodFor(person, interviewer, activity, speaker);
          return <Seat key={person} person={person} mood={mood} dimmed={dimmed} size={size} compact={compact} waving={waving === person} greet={greet && index === 0} scene={scene} bare={bare} />;
        })}
      </View>
      {!compact ? (
        <View style={{ borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5, backgroundColor: activity === "speaking" ? colors.accentSoft : colors.primarySoft }}>
          <Text style={{ color: activity === "speaking" ? colors.accent : colors.muted, fontSize: 11, fontFamily: fonts.mono, letterSpacing: 0.4 }}>
            {activityLabels[activity].toUpperCase()} · {activeName}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}
