import * as Haptics from "expo-haptics";
import React from "react";
import {
  ActivityIndicator,
  Image,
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
import { APP_NAME, colors, fonts, page } from "@/theme";

export function tap() {
  void Haptics.selectionAsync().catch(() => undefined);
}

/** Flat canvas behind every page (kept as a component so existing screens don't change). */
export function Backdrop() {
  return <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]} />;
}

/** The app logo (same image as the launcher icon), used everywhere. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <Image
      source={require("../../assets/icon.png")}
      resizeMode="cover"
      accessibilityLabel={APP_NAME}
      style={{ width: size, height: size, borderRadius: size * 0.26, borderWidth: 1, borderColor: colors.border }}
    />
  );
}

export function Page({ children, scroll = true, ...props }: React.PropsWithChildren<{ scroll?: boolean } & ViewProps>) {
  const content = scroll ? (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.content, { flex: 1 }]}>{children}</View>
  );
  return (
    <SafeAreaView style={page} {...props}>
      {content}
    </SafeAreaView>
  );
}

export function Brand({ size = 38, subtitle }: { size?: number; subtitle?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 }}>
      <Logo size={size} />
      <View style={{ flexShrink: 1 }}>
        <Text numberOfLines={1} style={{ color: colors.text, fontSize: size * 0.42, fontFamily: fonts.headingHeavy, letterSpacing: -0.2 }}>{APP_NAME}</Text>
        {subtitle ? <Text style={{ color: colors.muted, fontSize: 10, fontFamily: fonts.bodySemibold, letterSpacing: 1.4 }}>{subtitle.toUpperCase()}</Text> : null}
      </View>
    </View>
  );
}

export function Title({ eyebrow, children, subtitle }: React.PropsWithChildren<{ eyebrow?: string; subtitle?: string }>) {
  return (
    <View style={styles.titleWrap}>
      {eyebrow ? <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text> : null}
      {children ? <Text style={styles.title}>{children}</Text> : null}
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

/** White card, 1px hairline border, no shadow. `glow` is kept for API compatibility (no visual glow). */
export function Card({ children, style }: React.PropsWithChildren<{ style?: object; glow?: boolean }>) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function Button({
  title,
  onPress,
  variant = "primary",
  disabled,
  loading,
  style,
  icon,
}: {
  title: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "quiet" | "danger";
  disabled?: boolean;
  loading?: boolean;
  style?: object;
  icon?: string;
}) {
  const filled = variant === "primary" || variant === "danger";
  const foreground = filled ? colors.onInk : variant === "quiet" ? colors.accent : colors.text;
  const background = variant === "primary" ? colors.primary : variant === "danger" ? colors.danger : variant === "quiet" ? "transparent" : colors.surface;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => { tap(); onPress(); }}
      disabled={disabled || loading}
      style={({ pressed }) => [{ opacity: disabled ? 0.4 : pressed ? 0.86 : 1, transform: [{ scale: pressed ? 0.985 : 1 }] }, style]}
    >
      <View style={[styles.button, { backgroundColor: background, borderColor: filled || variant === "quiet" ? "transparent" : colors.borderStrong }]}>
        {loading ? <ActivityIndicator color={foreground} /> : (
          <Text style={[styles.buttonText, { color: foreground }]}>{icon ? `${icon}  ` : ""}{title}</Text>
        )}
      </View>
    </Pressable>
  );
}

export function IconButton({ label, icon, onPress, active, tint = colors.primary, size = 44 }: { label: string; icon: string; onPress: () => void; active?: boolean; tint?: string; size?: number }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => { tap(); onPress(); }}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2.6,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: active ? tint : colors.surface,
        borderWidth: 1,
        borderColor: active ? tint : colors.border,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text style={{ color: active ? colors.onInk : colors.text, fontSize: size * 0.4 }}>{icon}</Text>
    </Pressable>
  );
}

export function Field({ label, style, ...props }: TextInputProps & { label: string; style?: object }) {
  const [focused, setFocused] = React.useState(false);
  return (
    <View style={style}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.faint}
        selectionColor={colors.accent}
        onFocus={(event) => { setFocused(true); props.onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
        style={[styles.field, focused && { borderColor: colors.text }]}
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
  /** Kept for API compatibility; selected pills are always charcoal. */
  tint?: string;
}) {
  return (
    <Pressable
      onPress={() => { tap(); onPress(); }}
      style={[styles.pill, selected && { backgroundColor: colors.primary, borderColor: colors.primary }]}
    >
      <Text style={[styles.pillText, selected && { color: colors.onInk }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, color = colors.accent }: { label: string; color?: string }) {
  return (
    <View style={{ alignSelf: "flex-start", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, backgroundColor: `${color}14`, borderWidth: 1, borderColor: `${color}33` }}>
      <Text style={{ color, fontSize: 10, fontFamily: fonts.bodySemibold, letterSpacing: 0.5 }}>{label}</Text>
    </View>
  );
}

/** Mono score badge (0–100) with a band tone. */
export function ScoreBadge({ score, size = "md" }: { score: number | null | undefined; size?: "sm" | "md" }) {
  const tone = score == null ? colors.muted : score >= 70 ? colors.success : score >= 45 ? colors.warning : colors.danger;
  return (
    <View style={{ minWidth: size === "sm" ? 38 : 46, alignItems: "center", borderRadius: 10, paddingHorizontal: 8, paddingVertical: size === "sm" ? 3 : 5, backgroundColor: `${tone}12`, borderWidth: 1, borderColor: `${tone}33` }}>
      <Text style={{ color: tone, fontFamily: fonts.monoBold, fontSize: size === "sm" ? 12 : 15 }}>{score == null ? "—" : Math.round(score)}</Text>
    </View>
  );
}

export function ProgressBar({ percent, colors: barColors, height = 6 }: { percent: number; colors?: readonly [string, string, ...string[]]; height?: number }) {
  return (
    <View style={{ height, backgroundColor: colors.primarySoft, borderRadius: height, overflow: "hidden" }}>
      <View style={{ width: `${Math.max(2, Math.min(100, percent))}%`, height, borderRadius: height, backgroundColor: barColors?.[0] ?? colors.primary }} />
    </View>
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
  const color = tone === "error" ? colors.danger : tone === "success" ? colors.success : colors.accent;
  return <Text style={[styles.notice, { color, borderColor: `${color}33`, backgroundColor: `${color}0F` }]}>{children}</Text>;
}

export const commonStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  spread: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 20, fontFamily: fonts.body },
  text: { color: colors.text, fontSize: 15, lineHeight: 22, fontFamily: fonts.body },
  heading: { color: colors.text, fontFamily: fonts.heading },
});

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 40, gap: 16 },
  titleWrap: { gap: 6, marginBottom: 2 },
  eyebrow: { color: colors.accent, fontSize: 10.5, fontFamily: fonts.bodySemibold, letterSpacing: 1.6 },
  title: { color: colors.text, fontSize: 27, fontFamily: fonts.headingHeavy, letterSpacing: -0.6 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21, fontFamily: fonts.body },
  card: { backgroundColor: colors.surface, borderRadius: 20, borderWidth: 1, borderColor: colors.border, padding: 18, gap: 12 },
  button: { minHeight: 52, borderWidth: 1, borderRadius: 14, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, paddingVertical: 12 },
  buttonText: { fontFamily: fonts.bodySemibold, fontSize: 15, letterSpacing: 0.1 },
  label: { color: colors.text, fontSize: 12.5, fontFamily: fonts.bodyMedium, marginBottom: 7 },
  field: { minHeight: 50, paddingHorizontal: 14, color: colors.text, backgroundColor: colors.surface, borderRadius: 12, borderWidth: 1, borderColor: colors.border, fontSize: 15, fontFamily: fonts.body },
  pill: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  pillText: { color: colors.text, fontSize: 12.5, fontFamily: fonts.bodyMedium, textTransform: "capitalize" },
  sectionTitle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 1, marginTop: 4 },
  sectionText: { color: colors.text, fontFamily: fonts.heading, fontSize: 17 },
  notice: { borderWidth: 1, borderRadius: 12, padding: 12, fontSize: 13, lineHeight: 19, overflow: "hidden", fontFamily: fonts.body },
});
