import { Link, router } from "expo-router";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Text, View } from "react-native";
import { Button, Card, Field, Notice, Page } from "@/components/ui";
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
      <View style={{ alignItems: "center", gap: 8, paddingVertical: 28 }}>
        <View style={{ width: 66, height: 66, borderRadius: 22, backgroundColor: colors.copper, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: colors.ink, fontWeight: "900", fontSize: 22 }}>AI</Text>
        </View>
        <Text style={{ color: colors.green, fontWeight: "800", letterSpacing: 2, fontSize: 10, marginTop: 10 }}>AI MENTOR STUDIO</Text>
        <Text style={{ color: colors.text, fontSize: 29, fontWeight: "800" }}>Welcome back</Text>
        <Text style={{ color: colors.muted, fontSize: 14 }}>Practice with Bharath, your AI-powered mentor.</Text>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <Card>
          {bootstrapError ? <Notice tone="info">{bootstrapError}</Notice> : null}
          {error ? <Notice>{error}</Notice> : null}
          <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" autoComplete="email" />
          <Field label="Password" value={password} onChangeText={setPassword} placeholder="Your password" secureTextEntry autoComplete="password" />
          <Link href="/(auth)/forgot" style={{ color: colors.gold, alignSelf: "flex-end", fontSize: 13, fontWeight: "700" }}>
            Forgot password?
          </Link>
          <Button title="Sign in" onPress={() => void submit()} loading={busy} disabled={!email.trim() || !password} />
        </Card>
      </KeyboardAvoidingView>
      <Text style={{ color: colors.muted, textAlign: "center", fontSize: 14 }}>
        New to the studio?{" "}
        <Link href="/(auth)/register" style={{ color: colors.copper, fontWeight: "800" }}>Create account</Link>
      </Text>
    </Page>
  );
}
