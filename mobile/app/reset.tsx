import { Link, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { Text } from "react-native";
import { Button, Card, Field, Notice, Page, Title } from "@/components/ui";
import { apiFetch } from "@/lib/api";
import { colors, fonts } from "@/theme";

export default function ResetPasswordScreen() {
  const { token: routeToken, email: routeEmail } = useLocalSearchParams<{ token?: string; email?: string }>();
  const [resetToken, setResetToken] = useState(routeToken ?? "");
  const [email, setEmail] = useState(routeEmail ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!resetToken.trim() || !email.trim()) {
      setError("Open the complete password reset link from your email to continue.");
      return;
    }
    if (password.length < 8) {
      setError("Use a password with at least 8 characters.");
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const result = await apiFetch<{ message: string }>(`/api/auth/reset-password?email=${encodeURIComponent(email.trim())}`, {
        method: "POST",
        body: { token: resetToken.trim(), password },
      });
      setMessage(result.message);
    } catch (resetError) {
      setError(resetError instanceof Error ? resetError.message : "Could not reset your password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <Title eyebrow="Account recovery" subtitle="Choose a new password for your student account.">
        Reset password
      </Title>
      <Card>
        {message ? <Notice tone="success">{message}</Notice> : null}
        {error ? <Notice>{error}</Notice> : null}
        {!routeToken || !routeEmail ? (
          <>
            <Text style={{ color: colors.muted }}>You can open the reset link from your email, or paste its email and token here.</Text>
            <Field label="Account email" value={email} onChangeText={setEmail} placeholder="you@example.com" autoCapitalize="none" keyboardType="email-address" />
            <Field label="Reset token" value={resetToken} onChangeText={setResetToken} placeholder="Paste the token from your reset link" autoCapitalize="none" />
          </>
        ) : null}
        <Field label="New password" value={password} onChangeText={setPassword} placeholder="At least 8 characters" secureTextEntry />
        <Button title="Set new password" onPress={() => void submit()} loading={busy} disabled={!resetToken.trim() || !email.trim() || !password} />
      </Card>
      <Text style={{ textAlign: "center" }}><Link href="/(auth)/login" style={{ color: colors.copper, fontFamily: fonts.heading }}>Return to sign in</Link></Text>
    </Page>
  );
}
