import { Link, router } from "expo-router";
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Text, View } from "react-native";
import { InterviewerAvatar } from "@/components/InterviewerAvatar";
import { Button, Card, Field, Notice, Page } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { colors, fonts } from "@/theme";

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
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ gap: 20, paddingTop: 8 }}>
        <View style={{ alignItems: "center", gap: 12 }}>
          <InterviewerAvatar interviewer="male" activity="ready" maxHeight={240} greet bare scene="laptop" />
          <View style={{ alignItems: "center", gap: 4 }}>
            <Text style={{ color: colors.text, fontSize: 28, fontFamily: fonts.headingHeavy, letterSpacing: -0.5 }}>Log in</Text>
            <Text style={{ color: colors.muted, fontSize: 14, textAlign: "center" }}>Welcome back to AI Mentor Studio</Text>
          </View>
        </View>
        <Card>
          {bootstrapError ? <Notice tone="info">{bootstrapError}</Notice> : null}
          {error ? <Notice>{error}</Notice> : null}
          <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" autoComplete="email" textContentType="emailAddress" />
          <Field label="Password" value={password} onChangeText={setPassword} placeholder="Your password" secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={() => void submit()} />
          <Link href="/(auth)/forgot" style={{ color: colors.copper, alignSelf: "flex-end", fontSize: 13, fontFamily: fonts.bodySemibold, paddingVertical: 4 }}>
            Forgot password?
          </Link>
          <Button title="Log in" onPress={() => void submit()} loading={busy} disabled={!email.trim() || !password} />
        </Card>
        <Text style={{ color: colors.muted, textAlign: "center", fontSize: 14 }}>
          New here?{" "}
          <Link href="/(auth)/register" style={{ color: colors.copper, fontFamily: fonts.heading }}>Create an account</Link>
        </Text>
      </KeyboardAvoidingView>
    </Page>
  );
}
