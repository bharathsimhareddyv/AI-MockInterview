import { Link, router } from "expo-router";
import * as Speech from "expo-speech";
import React, { useEffect, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Text, View } from "react-native";
import { Button, Card, Field, Notice, Page } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { speakAsInterviewer } from "@/lib/speech";
import { colors } from "@/theme";

export default function LoginScreen() {
  const { signIn, error: bootstrapError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [greetingNotice, setGreetingNotice] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void speakAsInterviewer("Hey there! Welcome back. Log in and we'll start your session.", "male", {
      isActive: () => active,
      onError: () => setGreetingNotice("Welcome voice could not start. You can continue signing in."),
      onVoiceLookupError: () => setGreetingNotice("Using your phone's default English voice for the welcome."),
    });
    return () => {
      active = false;
      Speech.stop();
    };
  }, []);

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
        <Image source={require("../../assets/icon.png")} resizeMode="cover" style={{ width: 66, height: 66, borderRadius: 22 }} />
        <Text style={{ color: colors.green, fontWeight: "800", letterSpacing: 2, fontSize: 10, marginTop: 10 }}>AI MENTOR STUDIO · BY BHARATH</Text>
        <Text style={{ color: colors.text, fontSize: 29, fontWeight: "800" }}>Welcome back</Text>
        <Text style={{ color: colors.muted, fontSize: 14 }}>Practice with Bharath and Bhargavi, your AI interview mentors.</Text>
        {greetingNotice ? <Text style={{ color: colors.gold, fontSize: 11, textAlign: "center" }}>{greetingNotice}</Text> : null}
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
