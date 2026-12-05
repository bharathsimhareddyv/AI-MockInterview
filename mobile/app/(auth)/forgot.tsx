import { Link } from "expo-router";
import React, { useState } from "react";
import { Text } from "react-native";
import { apiFetch } from "@/lib/api";
import { Button, Card, Field, Notice, Page, Title } from "@/components/ui";
import { colors, fonts } from "@/theme";

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await apiFetch<{ message: string }>("/api/auth/forgot-password", {
        method: "POST",
        body: { email: email.trim() },
      });
      setMessage(result.message);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Could not request a reset link.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <Title eyebrow="Account recovery" subtitle="We’ll send a secure password reset link if the account exists.">
        Forgot password
      </Title>
      <Card>
        {message ? <Notice tone="success">{message}</Notice> : null}
        {error ? <Notice>{error}</Notice> : null}
        <Field label="Account email" value={email} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" />
        <Button title="Send reset link" onPress={() => void submit()} loading={busy} disabled={!email.trim()} />
      </Card>
      <Text style={{ textAlign: "center" }}>
        <Link href="/(auth)/login" style={{ color: colors.copper, fontFamily: fonts.heading }}>Back to sign in</Link>
      </Text>
    </Page>
  );
}
