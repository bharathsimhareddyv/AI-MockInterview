import React from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, page } from "@/theme";

export function Page({ children, scroll = true, ...props }: React.PropsWithChildren<{ scroll?: boolean } & ViewProps>) {
  const content = scroll ? (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, { flex: 1 }]}>{children}</View>
  );
  return <SafeAreaView style={page} {...props}>{content}</SafeAreaView>;
}

export function Title({ eyebrow, children, subtitle }: React.PropsWithChildren<{ eyebrow?: string; subtitle?: string }>) {
  return (
    <View style={styles.titleWrap}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text> : null}
      <Text style={styles.title}>{children}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function Card({ children, style }: React.PropsWithChildren<{ style?: object }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  disabled,
  loading,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "quiet" | "danger";
  disabled?: boolean;
  loading?: boolean;
  style?: object;
}) {
  const background = variant === "primary" ? colors.copper : variant === "danger" ? "#63352F" : colors.surfaceRaised;
  const foreground = variant === "primary" ? colors.ink : variant === "danger" ? "#FFE7E2" : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: background, borderColor: variant === "quiet" ? "transparent" : colors.border, opacity: disabled ? 0.48 : pressed ? 0.78 : 1 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={foreground} /> : <Text style={[styles.buttonText, { color: foreground }]}>{title}</Text>}
    </Pressable>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label: string; style?: object }) {
  return (
    <View style={style}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor="#8F8479"
        selectionColor={colors.copper}
        style={styles.field}
        {...props}
      />
    </View>
  );
}

export function Pill({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.pill, selected && styles.pillSelected]}>
      <Text style={[styles.pillText, selected && styles.pillTextSelected]}>{label}</Text>
    </Pressable>
  );
}

export function SectionTitle({ children, action }: React.PropsWithChildren<{ action?: React.ReactNode }>) {
  return (
    <View style={styles.sectionTitle}>
      <Text style={styles.sectionText}>{children}</Text>
      {action}
    </View>
  );
}

export function Notice({ children, tone = "error" }: React.PropsWithChildren<{ tone?: "error" | "success" | "info" }>) {
  const color = tone === "error" ? colors.red : tone === "success" ? colors.green : colors.gold;
  return <Text style={[styles.notice, { color, borderColor: `${color}55`, backgroundColor: `${color}12` }]}>{children}</Text>;
}

export const commonStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  spread: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  text: { color: colors.text, fontSize: 15, lineHeight: 22 },
  heading: { color: colors.text, fontWeight: "700" },
});

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 18, paddingBottom: 36, gap: 18 },
  titleWrap: { gap: 7, marginBottom: 2 },
  eyebrow: { color: colors.green, fontSize: 10, fontWeight: "800", letterSpacing: 2 },
  title: { color: colors.text, fontSize: 28, fontWeight: "800", letterSpacing: -0.5 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  card: { backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 18, gap: 13 },
  button: { minHeight: 50, borderWidth: 1, borderRadius: 15, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, paddingVertical: 12 },
  buttonText: { fontWeight: "800", fontSize: 15 },
  label: { color: colors.muted, fontSize: 12, fontWeight: "700", marginBottom: 7 },
  field: { minHeight: 50, paddingHorizontal: 14, color: colors.text, backgroundColor: colors.surfaceRaised, borderRadius: 13, borderWidth: 1, borderColor: colors.border, fontSize: 15 },
  pill: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceRaised, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  pillSelected: { backgroundColor: "#3A3025", borderColor: colors.copper },
  pillText: { color: colors.muted, fontSize: 12, fontWeight: "700" },
  pillTextSelected: { color: colors.text },
  sectionTitle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 1 },
  sectionText: { color: colors.text, fontWeight: "800", fontSize: 17 },
  notice: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 13, lineHeight: 19 },
});
