import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  useWindowDimensions,
  View,
  type ViewProps,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { APP_NAME, colors, gradients, page } from "@/theme";

export function tap() {
  void Haptics.selectionAsync().catch(() => undefined);
}

function DriftingGlow({ color, size, opacity, from, to, duration }: { color: string; size: number; opacity: number; from: { x: number; y: number }; to: { x: number; y: number }; duration: number }) {
  const drift = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(drift, { toValue: 1, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      Animated.timing(drift, { toValue: 0, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [drift, duration]);
  return (
    <Animated.View
      style={{
        position: "absolute",
        left: from.x,
        top: from.y,
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: color,
        opacity,
        transform: [
          { translateX: drift.interpolate({ inputRange: [0, 1], outputRange: [0, to.x - from.x] }) },
          { translateY: drift.interpolate({ inputRange: [0, 1], outputRange: [0, to.y - from.y] }) },
          { scale: drift.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.12, 1] }) },
        ],
      }}
    />
  );
}

/** Slowly drifting aurora light behind every page. */
export function Backdrop() {
  const { width, height } = useWindowDimensions();
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={["#160F3A", "#0B1020", "#06172A"]} locations={[0, 0.55, 1]} style={StyleSheet.absoluteFill} />
      <DriftingGlow color="#8B5CF6" size={300} opacity={0.17} from={{ x: width - 200, y: -150 }} to={{ x: width - 260, y: -90 }} duration={9000} />
      <DriftingGlow color="#22D3EE" size={320} opacity={0.09} from={{ x: -170, y: height - 220 }} to={{ x: -110, y: height - 290 }} duration={11000} />
      <DriftingGlow color="#EC4899" size={220} opacity={0.07} from={{ x: -120, y: height * 0.28 }} to={{ x: -60, y: height * 0.36 }} duration={13000} />
    </View>
  );
}

/** The app logo (same image as the launcher icon), used everywhere. */
export function Logo({ size = 40 }: { size?: number }) {
  return (
    <Image
      source={require("../../assets/icon.png")}
      resizeMode="cover"
      accessibilityLabel={APP_NAME}
      style={{ width: size, height: size, borderRadius: size * 0.26, borderWidth: 1, borderColor: "#ffffff22" }}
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
      <Backdrop />
      {content}
    </SafeAreaView>
  );
}

export function Brand({ size = 38, subtitle }: { size?: number; subtitle?: string }) {
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, flexShrink: 1 }}>
      <Logo size={size} />
      <View style={{ flexShrink: 1 }}>
        <Text numberOfLines={1} style={{ color: colors.text, fontSize: size * 0.4, fontWeight: "900", letterSpacing: 0.3 }}>{APP_NAME}</Text>
        {subtitle ? <Text style={{ color: colors.accent, fontSize: 10, fontWeight: "800", letterSpacing: 1.6 }}>{subtitle.toUpperCase()}</Text> : null}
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

export function Card({ children, style, glow }: React.PropsWithChildren<{ style?: object; glow?: boolean }>) {
  if (glow) {
    return (
      <LinearGradient colors={["#8B5CF666", "#22D3EE33", "#273256"]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 22, padding: 1.2 }}>
        <View style={[styles.card, { borderWidth: 0, borderRadius: 21 }, style]}>{children}</View>
      </LinearGradient>
    );
  }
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
  const isGradient = variant === "primary" || variant === "danger";
  const foreground = isGradient ? "#FFFFFF" : variant === "quiet" ? colors.copper : colors.text;
  const label = loading ? <ActivityIndicator color={foreground} /> : (
    <Text style={[styles.buttonText, { color: foreground }]}>{icon ? `${icon}  ` : ""}{title}</Text>
  );
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => { tap(); onPress(); }}
      disabled={disabled || loading}
      style={({ pressed }) => [{ opacity: disabled ? 0.45 : pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.98 : 1 }] }, style]}
    >
      {isGradient ? (
        <LinearGradient
          colors={variant === "danger" ? gradients.danger : gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0.4 }}
          style={[styles.button, { borderWidth: 0 }]}
        >
          {label}
        </LinearGradient>
      ) : (
        <View style={[styles.button, {
          backgroundColor: variant === "quiet" ? "transparent" : colors.surfaceRaised,
          borderColor: variant === "quiet" ? "transparent" : colors.border,
        }]}>
          {label}
        </View>
      )}
    </Pressable>
  );
}

export function IconButton({ label, icon, onPress, active, tint = colors.copper, size = 44 }: { label: string; icon: string; onPress: () => void; active?: boolean; tint?: string; size?: number }) {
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
        backgroundColor: active ? `${tint}2E` : colors.surfaceRaised,
        borderWidth: 1,
        borderColor: active ? tint : colors.border,
        opacity: pressed ? 0.8 : 1,
      })}
    >
      <Text style={{ color: active ? tint : colors.text, fontSize: size * 0.4 }}>{icon}</Text>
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
        selectionColor={colors.primary}
        onFocus={(event) => { setFocused(true); props.onFocus?.(event); }}
        onBlur={(event) => { setFocused(false); props.onBlur?.(event); }}
        style={[styles.field, focused && { borderColor: colors.primary, backgroundColor: "#1E2748" }]}
        {...props}
      />
    </View>
  );
}

export function Pill({
  label,
  selected,
  onPress,
  tint = colors.primary,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  tint?: string;
}) {
  return (
    <Pressable
      onPress={() => { tap(); onPress(); }}
      style={[styles.pill, selected && { backgroundColor: `${tint}2E`, borderColor: tint }]}
    >
      <Text style={[styles.pillText, selected && { color: colors.text }]}>{label}</Text>
    </Pressable>
  );
}

export function Chip({ label, color = colors.accent }: { label: string; color?: string }) {
  return (
    <View style={{ borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5, backgroundColor: `${color}1F`, borderWidth: 1, borderColor: `${color}55` }}>
      <Text style={{ color, fontSize: 10, fontWeight: "800", letterSpacing: 0.4 }}>{label}</Text>
    </View>
  );
}

export function ProgressBar({ percent, colors: barColors = gradients.brand, height = 6 }: { percent: number; colors?: readonly [string, string, ...string[]]; height?: number }) {
  return (
    <View style={{ height, backgroundColor: "#ffffff12", borderRadius: height, overflow: "hidden" }}>
      <LinearGradient colors={barColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ width: `${Math.max(2, Math.min(100, percent))}%`, height }} />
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
  const color = tone === "error" ? colors.red : tone === "success" ? colors.green : colors.accent;
  return <Text style={[styles.notice, { color, borderColor: `${color}55`, backgroundColor: `${color}14` }]}>{children}</Text>;
}

export const commonStyles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  spread: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  muted: { color: colors.muted, fontSize: 13, lineHeight: 20 },
  text: { color: colors.text, fontSize: 15, lineHeight: 22 },
  heading: { color: colors.text, fontWeight: "700" },
});

const styles = StyleSheet.create({
  content: { paddingHorizontal: 18, paddingTop: 14, paddingBottom: 40, gap: 16 },
  titleWrap: { gap: 7, marginBottom: 2 },
  eyebrow: { color: colors.accent, fontSize: 10, fontWeight: "800", letterSpacing: 2 },
  title: { color: colors.text, fontSize: 28, fontWeight: "900", letterSpacing: -0.6 },
  subtitle: { color: colors.muted, fontSize: 14, lineHeight: 21 },
  card: { backgroundColor: colors.surface, borderRadius: 22, borderWidth: 1, borderColor: colors.border, padding: 18, gap: 12 },
  button: { minHeight: 52, borderWidth: 1, borderRadius: 16, alignItems: "center", justifyContent: "center", paddingHorizontal: 18, paddingVertical: 12 },
  buttonText: { fontWeight: "800", fontSize: 15, letterSpacing: 0.2 },
  label: { color: colors.muted, fontSize: 12, fontWeight: "700", marginBottom: 7 },
  field: { minHeight: 52, paddingHorizontal: 14, color: colors.text, backgroundColor: colors.surfaceRaised, borderRadius: 14, borderWidth: 1, borderColor: colors.border, fontSize: 15 },
  pill: { borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceRaised, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  pillText: { color: colors.muted, fontSize: 12, fontWeight: "700", textTransform: "capitalize" },
  sectionTitle: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 1, marginTop: 4 },
  sectionText: { color: colors.text, fontWeight: "800", fontSize: 17 },
  notice: { borderWidth: 1, borderRadius: 14, padding: 12, fontSize: 13, lineHeight: 19, overflow: "hidden" },
});
