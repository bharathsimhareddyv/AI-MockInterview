import { Link, router } from "expo-router";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Text, View } from "react-native";
import { Button, Card, Field, Logo, Notice, Page } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { colors } from "@/theme";

export default function LoginScreen() {
  const { signIn, error: bootstrapError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError("");
    try {
      await signIn(email.trim(), password, true);
      router.replace("/(tabs)/dashboard");
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "Could not sign in.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ gap: 22, paddingTop: 28 }}>
        <View style={{ alignItems: "center", gap: 12 }}>
          <Logo size={76} />
          <View style={{ alignItems: "center", gap: 4 }}>
            <Text style={{ color: colors.text, fontSize: 28, fontWeight: "900", letterSpacing: -0.5 }}>Log in</Text>
            <Text style={{ color: colors.muted, fontSize: 14, textAlign: "center" }}>Welcome back to AI Mentor Studio</Text>
          </View>
        </View>
        <Card glow>
          {bootstrapError ? <Notice tone="info">{bootstrapError}</Notice> : null}
          {error ? <Notice>{error}</Notice> : null}
          <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
          <Field label="Password" value={password} onChangeText={setPassword} placeholder="Your password" secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={() => void submit()} />
          <Link href="/(auth)/forgot" style={{ color: colors.copper, alignSelf: "flex-end", fontSize: 13, fontWeight: "700", paddingVertical: 4 }}>
            Forgot password?
          </Link>
          <Button title="Log in" onPress={() => void submit()} loading={busy} disabled={!email.trim() || !password} />
        </Card>
        <Text style={{ color: colors.muted, textAlign: "center", fontSize: 14 }}>
          New here?{" "}
          <Link href="/(auth)/register" style={{ color: colors.copper, fontWeight: "800" }}>Create an account</Link>
        </Text>
      </KeyboardAvoidingView>
    </Page>
  );
}
