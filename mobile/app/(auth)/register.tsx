import { Link, router } from "expo-router";
import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { InterviewerAvatar } from "@/components/InterviewerAvatar";
import { Button, Card, Field, Notice, Page, tap } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { colors, fonts } from "@/theme";

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    if (!consent) {
      setError("Please accept the terms and AI mentor disclosure to continue.");
      return;
    }
    setBusy(true);
    setError("");
    setSuccessMessage("");
    try {
      await signUp({ name: name.trim(), email: email.trim(), password, confirmPassword, consentAccepted: true });
      setSuccessMessage("Registration successful! Welcome to AI Mentor Studio.");
      router.replace("/(tabs)/dashboard");
    } catch (signUpError) {
      setError(signUpError instanceof Error ? signUpError.message : "Could not create your account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <View style={{ alignItems: "center", gap: 12, paddingTop: 4 }}>
        <InterviewerAvatar interviewer="female" activity="ready" maxHeight={220} greet bare scene="laptop" />
        <View style={{ alignItems: "center", gap: 4 }}>
          <Text style={{ color: colors.text, fontSize: 27, fontFamily: fonts.headingHeavy, letterSpacing: -0.5 }}>Create account</Text>
          <Text style={{ color: colors.muted, fontSize: 14, textAlign: "center" }}>Start practising with Avik and Arvi</Text>
        </View>
      </View>
      <Card>
        {error ? <Notice>{error}</Notice> : null}
        {successMessage ? <Notice tone="success">{successMessage}</Notice> : null}
        <Field label="Full name" value={name} onChangeText={setName} placeholder="Your name" autoComplete="name" />
        <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" />
        <Field label="Password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry />
        <Field label="Confirm password" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Enter your password again" secureTextEntry />
        <Pressable onPress={() => { tap(); setConsent((current) => !current); }} style={{ flexDirection: "row", gap: 12, alignItems: "flex-start", padding: 12, borderRadius: 14, borderWidth: 1, borderColor: consent ? colors.success : colors.border, backgroundColor: consent ? colors.successSoft : colors.surface }}>
          <View style={{ width: 22, height: 22, borderRadius: 7, borderWidth: 2, borderColor: consent ? colors.success : colors.borderStrong, backgroundColor: consent ? colors.success : "transparent", alignItems: "center", justifyContent: "center" }}>
            {consent ? <Text style={{ color: colors.onInk, fontFamily: fonts.heading, fontSize: 13 }}>✓</Text> : null}
          </View>
          <Text style={{ flex: 1, color: colors.muted, fontSize: 12, lineHeight: 18 }}>
            I agree to the service terms and understand this is an AI-powered mentor, not a human interviewer.
          </Text>
        </Pressable>
        <Button title="Create account" onPress={() => void submit()} loading={busy} />
      </Card>
      <Text style={{ color: colors.muted, textAlign: "center" }}>
        Already have an account? <Link href="/(auth)/login" style={{ color: colors.copper, fontFamily: fonts.heading }}>Sign in</Link>
      </Text>
    </Page>
  );
}
