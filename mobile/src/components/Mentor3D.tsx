import { Asset } from "expo-asset";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { WebView as RNWebView, type WebViewMessageEvent } from "react-native-webview";
import { MentorCharacter, type MentorMood, type MentorPerson } from "@/components/MentorCharacter";
import { avatarEngine, avatarModels } from "@/avatars/models";
import { subscribeSpeech } from "@/lib/speech";
import { colors } from "@/theme";

interface Mentor3DProps {
  person: MentorPerson;
  mood: MentorMood;
  /** Width of the figure; height follows the 2D figure's 200:260 ratio. */
  size: number;
  waving?: boolean;
  dimmed?: boolean;
}

type EngineMessage = { type: string; message?: string; value?: boolean };
type WebViewHandle = { injectJavaScript: (script: string) => void };
// react-native-webview 14 ships class-component typings that collapse to `never`
// under React 19 types; the runtime component is fine, so type it locally.
const WebView = RNWebView as unknown as React.ComponentType<Record<string, unknown> & { ref?: React.Ref<WebViewHandle> }>;

async function resolveUris(person: MentorPerson): Promise<{ engine: string; model: string } | null> {
  const modelModule = avatarModels[person];
  if (!modelModule) return null;
  const [engine, model] = await Promise.all([Asset.fromModule(avatarEngine).downloadAsync(), Asset.fromModule(modelModule).downloadAsync()]);
  if (!engine.localUri || !model.localUri) return null;
  return { engine: engine.localUri, model: model.localUri };
}

/**
 * Real-time 3D mentor (TalkingHead in a WebView) with lip-sync driven by the
 * app's text-to-speech. Falls back to the 2D illustrated mentor when no GLB
 * model is installed or WebGL fails to start.
 */
export function Mentor3D({ person, mood, size, waving = false, dimmed = false }: Mentor3DProps) {
  const webRef = useRef<WebViewHandle>(null);
  const [uris, setUris] = useState<{ engine: string; model: string } | null>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const engineReadyRef = useRef(false);
  const width = size;
  const height = size * 1.3;

  useEffect(() => {
    let alive = true;
    setLoaded(false);
    setFailed(false);
    engineReadyRef.current = false;
    resolveUris(person)
      .then((result) => { if (alive) result ? setUris(result) : setFailed(true); })
      .catch(() => alive && setFailed(true));
    return () => { alive = false; };
  }, [person]);

  const send = useCallback((message: Record<string, unknown>) => {
    if (!engineReadyRef.current) return;
    webRef.current?.injectJavaScript(`window.mentorAvatar && window.mentorAvatar(${JSON.stringify(message)}); true;`);
  }, []);

  // Lip-sync follows the real speech start/stop of this mentor's voice.
  useEffect(() => subscribeSpeech((event) => {
    if (event.type === "stop") send({ type: "stop" });
    else if (event.gender !== person) return;
    else if (event.type === "start") send({ type: "speak", text: event.text, rate: event.rate });
    else send({ type: "stop" });
  }), [person, send]);

  useEffect(() => {
    if (!loaded) return;
    if (mood === "listening") send({ type: "listen" });
    send({ type: "mood", mood: mood === "thinking" ? "neutral" : "happy" });
  }, [loaded, mood, send]);

  useEffect(() => {
    if (loaded && waving) send({ type: "wave" });
  }, [loaded, waving, send]);

  const onMessage = useCallback((event: WebViewMessageEvent) => {
    let message: EngineMessage;
    try { message = JSON.parse(event.nativeEvent.data) as EngineMessage; } catch { return; }
    if (message.type === "ready" && uris) {
      engineReadyRef.current = true;
      send({ type: "load", url: uris.model, body: person === "female" ? "F" : "M", view: "upper" });
    } else if (message.type === "loaded") {
      setLoaded(true);
    } else if (message.type === "error") {
      console.warn("[Mentor3D]", message.message);
      setFailed(true);
    }
  }, [person, send, uris]);

  if (failed || !avatarModels[person]) {
    return <MentorCharacter person={person} mood={mood} size={size} waving={waving} dimmed={dimmed} />;
  }

  return (
    <View style={{ width, height, opacity: dimmed ? 0.75 : 1 }}>
      {uris ? (
        <WebView
          ref={webRef}
          source={{ uri: uris.engine }}
          originWhitelist={["*"]}
          onMessage={onMessage}
          javaScriptEnabled
          allowFileAccess
          allowFileAccessFromFileURLs
          allowUniversalAccessFromFileURLs
          mediaPlaybackRequiresUserAction={false}
          scrollEnabled={false}
          overScrollMode="never"
          bounces={false}
          androidLayerType="hardware"
          onError={() => setFailed(true)}
          onRenderProcessGone={() => setFailed(true)}
          style={[StyleSheet.absoluteFill, { backgroundColor: "transparent" }]}
          containerStyle={{ backgroundColor: "transparent" }}
        />
      ) : null}
      {!loaded ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "flex-end" }]}>
          <MentorCharacter person={person} mood="idle" size={size} still dimmed />
          <ActivityIndicator color={colors.accent} style={{ position: "absolute", top: height * 0.35 }} />
        </View>
      ) : null}
    </View>
  );
}
