import { Link, router } from "expo-router";
import React, { useState } from "react";
import { Text } from "react-native";
import { Button, Card, Field, Notice, Page, Title } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { colors } from "@/theme";

export default function RegisterScreen() {
  const { signUp } = useAuth();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState("");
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
    try {
      await signUp({ name: name.trim(), email: email.trim(), password, confirmPassword, consentAccepted: true });
      router.replace("/(tabs)/dashboard");
    } catch (signUpError) {
      setError(signUpError instanceof Error ? signUpError.message : "Could not create your account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <Title eyebrow="Start practicing" subtitle="Create a student account to begin your interview journey.">
        Create account
      </Title>
      <Card>
        {error ? <Notice>{error}</Notice> : null}
        <Field label="Full name" value={name} onChangeText={setName} placeholder="Your name" autoComplete="name" />
        <Field label="Email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" />
        <Field label="Password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry />
        <Field label="Confirm password" value={confirmPassword} onChangeText={setConfirmPassword} placeholder="Enter your password again" secureTextEntry />
        <Button
          title={consent ? "✓  Terms and AI disclosure accepted" : "○  Accept terms and AI disclosure"}
          variant="secondary"
          onPress={() => setConsent((current) => !current)}
        />
        <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 18 }}>
          You agree to the service terms and understand this is an AI-powered mentor, not a human interviewer.
        </Text>
        <Button title="Create account" onPress={() => void submit()} loading={busy} />
      </Card>
      <Text style={{ color: colors.muted, textAlign: "center" }}>
        Already have an account? <Link href="/(auth)/login" style={{ color: colors.copper, fontWeight: "800" }}>Sign in</Link>
      </Text>
    </Page>
  );
}
