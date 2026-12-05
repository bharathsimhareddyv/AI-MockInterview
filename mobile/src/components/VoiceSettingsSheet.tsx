import type { Voice } from "expo-speech";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { Button, Pill, tap } from "@/components/ui";
import {
  englishVoices,
  findInterviewerVoice,
  getVoices,
  guessVoiceGender,
  loadVoicePrefs,
  saveVoicePrefs,
  speakAsInterviewer,
  speakSequence,
  stopSpeaking,
  type InterviewerGender,
  type VoicePrefs,
} from "@/lib/speech";
import { colors, fonts } from "@/theme";

const rates = [
  { label: "Slow", value: 0.85 },
  { label: "Normal", value: 0.98 },
  { label: "Fast", value: 1.12 },
];

function voiceLabel(voice: Voice) {
  const gender = guessVoiceGender(voice);
  const region = voice.language.replace("_", "-").split("-")[1]?.toUpperCase() ?? "";
  const tag = gender === "female" ? "♀" : gender === "male" ? "♂" : "•";
  const base = voice.name && voice.name !== voice.identifier ? voice.name : voice.identifier;
  return `${tag} ${base.replace(/^en[-_][a-z]{2}[-_]x[-_]/i, "").replace(/[-_](network|local)$/i, (match) => ` (${match.slice(1)})`)} · ${region}`;
}

export function VoiceSettingsSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const [voices, setVoices] = useState<Voice[] | null>(null);
  const [prefs, setPrefs] = useState<VoicePrefs>({ rate: 0.98 });
  const [tab, setTab] = useState<InterviewerGender>("male");

  useEffect(() => {
    if (!visible) return;
    let alive = true;
    void Promise.all([getVoices(true), loadVoicePrefs()]).then(([list, saved]) => {
      if (!alive) return;
      const english = englishVoices(list).sort((a, b) => {
        const rank = (voice: Voice) => (/en[-_]IN/i.test(voice.language) ? 0 : /en[-_](US|GB)/i.test(voice.language) ? 1 : 2);
        return rank(a) - rank(b) || a.identifier.localeCompare(b.identifier);
      });
      setVoices(english);
      setPrefs({
        ...saved,
        maleVoiceId: saved.maleVoiceId ?? findInterviewerVoice(list, "male", saved)?.identifier,
        femaleVoiceId: saved.femaleVoiceId ?? findInterviewerVoice(list, "female", saved)?.identifier,
      });
    });
    return () => { alive = false; };
  }, [visible]);

  const selectedId = tab === "male" ? prefs.maleVoiceId : prefs.femaleVoiceId;
  const tint = tab === "female" ? colors.arvi : colors.avik;

  async function choose(voice: Voice) {
    tap();
    const next = { ...prefs, [tab === "male" ? "maleVoiceId" : "femaleVoiceId"]: voice.identifier };
    setPrefs(next);
    await saveVoicePrefs(next);
    void speakAsInterviewer(tab === "male" ? "Hi, I'm Avik. This is how I sound." : "Hi, I'm Arvi. This is how I sound.", tab);
  }

  async function setRate(rate: number) {
    const next = { ...prefs, rate };
    setPrefs(next);
    await saveVoicePrefs(next);
  }

  function close() {
    stopSpeaking();
    onClose();
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={{ flex: 1, justifyContent: "flex-end", backgroundColor: "#32323266" }}>
        <View style={{ maxHeight: "86%", borderTopLeftRadius: 26, borderTopRightRadius: 26, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 18, paddingTop: 12, paddingBottom: 24, gap: 12 }}>
          <View style={{ alignSelf: "center", width: 44, height: 5, borderRadius: 3, backgroundColor: colors.borderStrong }} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 19, fontFamily: fonts.headingHeavy }}>Mentor voices</Text>
              <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 17 }}>Pick a different phone voice for each mentor. ♂ / ♀ marks voices we recognise.</Text>
            </View>
            <Pressable onPress={close} style={{ padding: 8 }}>
              <Text style={{ color: colors.copper, fontFamily: fonts.heading }}>Done</Text>
            </Pressable>
          </View>

          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pill label="Avik (male)" selected={tab === "male"} tint={colors.avik} onPress={() => setTab("male")} />
            <Pill label="Arvi (female)" selected={tab === "female"} tint={colors.arvi} onPress={() => setTab("female")} />
          </View>

          <ScrollView style={{ flexShrink: 1 }} contentContainerStyle={{ gap: 6 }}>
            {!voices ? <ActivityIndicator color={colors.copper} style={{ padding: 20 }} /> : null}
            {voices && !voices.length ? (
              <Text style={{ color: colors.warning, fontSize: 13, lineHeight: 19 }}>
                No English voices are installed. Open Android Settings → Text-to-speech → Google speech engine → Install voice data → English (India).
              </Text>
            ) : null}
            {voices?.map((voice) => {
              const selected = voice.identifier === selectedId;
              return (
                <Pressable
                  key={voice.identifier}
                  onPress={() => void choose(voice)}
                  style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: selected ? tint : colors.border, backgroundColor: selected ? `${tint}1F` : colors.surface }}
                >
                  <View style={{ width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: selected ? tint : colors.borderStrong, alignItems: "center", justifyContent: "center" }}>
                    {selected ? <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: tint }} /> : null}
                  </View>
                  <Text style={{ flex: 1, color: colors.text, fontSize: 13, fontWeight: selected ? "800" : "500" }} numberOfLines={1}>{voiceLabel(voice)}</Text>
                  <Text style={{ color: tint, fontSize: 12 }}>▶</Text>
                </Pressable>
              );
            })}
          </ScrollView>

          <Text style={{ color: colors.text, fontFamily: fonts.heading }}>Speaking speed</Text>
          <View style={{ flexDirection: "row", gap: 8 }}>
            {rates.map((rate) => <Pill key={rate.label} label={rate.label} selected={Math.abs(prefs.rate - rate.value) < 0.01} onPress={() => void setRate(rate.value)} />)}
          </View>
          <Button title="Hear both mentors" variant="secondary" onPress={() => {
            void speakSequence([
              { gender: "male", text: "Hi, I'm Avik." },
              { gender: "female", text: "And I'm Arvi. Nice to meet you!" },
            ]);
          }} />
        </View>
      </View>
    </Modal>
  );
}
