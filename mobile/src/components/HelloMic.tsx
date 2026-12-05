import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";
import React, { useRef, useState } from "react";
import { Pressable, Text, View } from "react-native";
import type { MentorPerson } from "@/avatars/models";
import { tap } from "@/components/ui";
import { addressedMentor } from "@/lib/greetings";
import { colors, fonts } from "@/theme";

/**
 * "Say hello" button: listens once for "Hello Avik" / "Hi Arvi" / "Hello"
 * and reports who was addressed. Falls back to greeting both mentors.
 */
export function HelloMic({ onHello, disabled }: { onHello: (who: MentorPerson | "both") => void; disabled?: boolean }) {
  const [listening, setListening] = useState(false);
  const [heard, setHeard] = useState("");
  const mineRef = useRef(false);

  useSpeechRecognitionEvent("result", (event) => {
    if (!mineRef.current) return;
    const transcript = event.results?.[0]?.transcript ?? "";
    setHeard(transcript);
    if (!event.isFinal) return;
    mineRef.current = false;
    setListening(false);
    onHello(addressedMentor(transcript) ?? "both");
  });
  useSpeechRecognitionEvent("end", () => {
    if (!mineRef.current) return;
    mineRef.current = false;
    setListening(false);
  });
  useSpeechRecognitionEvent("error", () => {
    if (!mineRef.current) return;
    mineRef.current = false;
    setListening(false);
    setHeard("Didn't catch that. Tap and try again.");
  });

  async function start() {
    tap();
    if (listening) {
      mineRef.current = false;
      setListening(false);
      try { ExpoSpeechRecognitionModule.abort(); } catch { /* not running */ }
      return;
    }
    try {
      const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
      if (!permission.granted) {
        setHeard("Allow the microphone to say hello.");
        return;
      }
      setHeard("");
      mineRef.current = true;
      setListening(true);
      ExpoSpeechRecognitionModule.start({ lang: "en-IN", interimResults: true, continuous: false, contextualStrings: ["Avik", "Arvi", "hello Avik", "hello Arvi"] });
    } catch {
      mineRef.current = false;
      setListening(false);
      setHeard("The microphone isn't available right now.");
    }
  }

  return (
    <View style={{ alignItems: "center", gap: 6 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Say hello to Avik or Arvi"
        disabled={disabled}
        onPress={() => void start()}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingHorizontal: 16,
          paddingVertical: 9,
          borderRadius: 999,
          borderWidth: 1,
          borderColor: listening ? colors.accent : colors.borderStrong,
          backgroundColor: listening ? colors.accentSoft : colors.surface,
          opacity: disabled ? 0.5 : pressed ? 0.85 : 1,
        })}
      >
        <Text style={{ fontSize: 15 }}>🎙</Text>
        <Text style={{ color: listening ? colors.accent : colors.text, fontFamily: fonts.bodySemibold, fontSize: 13 }}>
          {listening ? "Listening… say “Hello Avik”" : "Say “Hello Avik” or “Hello Arvi”"}
        </Text>
      </Pressable>
      {heard ? <Text numberOfLines={1} style={{ color: colors.muted, fontFamily: fonts.mono, fontSize: 11 }}>{listening ? `“${heard}”` : heard.startsWith("Didn") || heard.startsWith("Allow") || heard.startsWith("The ") ? heard : `Heard: “${heard}”`}</Text> : null}
    </View>
  );
}
