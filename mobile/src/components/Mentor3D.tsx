import { Asset } from "expo-asset";
import { readAsStringAsync } from "expo-file-system/legacy";
import { useFocusEffect } from "expo-router";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from "react-native";
import { WebView as RNWebView, type WebViewMessageEvent } from "react-native-webview";
import { avatarEngine, avatarModels, type MentorMood, type MentorPerson } from "@/avatars/models";
import { subscribeSpeech } from "@/lib/speech";
import { colors, fonts } from "@/theme";

interface Mentor3DProps {
  person: MentorPerson;
  mood: MentorMood;
  /** Width of the 3D view; height is width × 1.3 unless `height` is given. */
  size: number;
  height?: number;
  waving?: boolean;
  /** Wave and smile once when the model has loaded. */
  greet?: boolean;
  dimmed?: boolean;
  /** 3D set dressing: "laptop" (working at a desk), "desk" (seated interviewer) or none. */
  scene?: "none" | "laptop" | "desk";
}

type EngineMessage = { type: string; message?: string; value?: boolean };
type WebViewHandle = { injectJavaScript: (script: string) => void };
// react-native-webview 14 ships class-component typings that collapse to `never`
// under React 19 types; the runtime component is fine, so type it locally.
const WebView = RNWebView as unknown as React.ComponentType<Record<string, unknown> & { ref?: React.Ref<WebViewHandle> }>;

const CHUNK = 256 * 1024;

async function resolveUris(person: MentorPerson): Promise<{ engine: string; model: string }> {
  const [engine, model] = await Promise.all([Asset.fromModule(avatarEngine).downloadAsync(), Asset.fromModule(avatarModels[person]).downloadAsync()]);
  if (!engine.localUri || !model.localUri) throw new Error("3D assets are not available on this device.");
  return { engine: engine.localUri, model: model.localUri };
}

/**
 * Real-time 3D interviewer (Avik or Arvi): TalkingHead in a WebView with
 * lip-sync driven by the app's text-to-speech, blinking, a soft smile, talking
 * hand gestures, nods and waves. The beige stage shows through the
 * transparent canvas. Rendering pauses while the screen is not focused.
 */
export function Mentor3D({ person, mood, size, height: heightProp, waving = false, greet = false, dimmed = false, scene = "none" }: Mentor3DProps) {
  const webRef = useRef<WebViewHandle>(null);
  const [uris, setUris] = useState<{ engine: string; model: string } | null>(null);
  const [failed, setFailed] = useState("");
  const [loaded, setLoaded] = useState(false);
  const [progress, setProgress] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const engineReadyRef = useRef(false);
  const width = size;
  const height = heightProp ?? size * 1.3;

  useEffect(() => {
    let alive = true;
    setLoaded(false);
    setFailed("");
    setProgress(0);
    setUris(null);
    engineReadyRef.current = false;
    resolveUris(person)
      .then((result) => alive && setUris(result))
      .catch((error: unknown) => alive && setFailed(error instanceof Error ? error.message : "Could not prepare the 3D model."));
    return () => { alive = false; };
  }, [person, attempt]);

  const inject = useCallback((message: Record<string, unknown>) => {
    webRef.current?.injectJavaScript(`window.mentorAvatar && window.mentorAvatar(${JSON.stringify(message)}); true;`);
  }, []);

  const send = useCallback((message: Record<string, unknown>) => {
    if (engineReadyRef.current) inject(message);
  }, [inject]);

  // Lip-sync and gestures follow the real speech start/stop of this mentor's voice.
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

  // Pause the render loop on screens that are not visible (tabs stay mounted).
  useFocusEffect(useCallback(() => {
    send({ type: "resume" });
    return () => send({ type: "pause" });
  }, [send]));

  /** Fallback when the WebView may not read file:// URLs: stream the GLB in as base64. */
  const streamModel = useCallback(async () => {
    if (!uris) return;
    try {
      const base64 = await readAsStringAsync(uris.model, { encoding: "base64" });
      for (let index = 0; index < base64.length; index += CHUNK) {
        inject({ type: "data", chunk: base64.slice(index, index + CHUNK), done: index + CHUNK >= base64.length });
        setProgress(Math.min(99, Math.round(((index + CHUNK) / base64.length) * 100)));
      }
    } catch (error) {
      setFailed(error instanceof Error ? error.message : "Could not read the 3D model.");
    }
  }, [inject, uris]);

  const onMessage = useCallback((event: WebViewMessageEvent) => {
    let message: EngineMessage & { pct?: number };
    try { message = JSON.parse(event.nativeEvent.data) as EngineMessage & { pct?: number }; } catch { return; }
    if (message.type === "ready" && uris) {
      engineReadyRef.current = true;
      inject({ type: "load", url: uris.model, body: person === "female" ? "F" : "M", view: "upper", scene });
    } else if (message.type === "needData") {
      void streamModel();
    } else if (message.type === "progress" && typeof message.pct === "number") {
      setProgress(message.pct);
    } else if (message.type === "loaded") {
      setLoaded(true);
      if (greet) setTimeout(() => inject({ type: "greet" }), 400);
    } else if (message.type === "error") {
      console.warn("[Mentor3D]", message.message);
      setFailed(message.message || "3D engine error");
    }
  }, [greet, inject, person, scene, streamModel, uris]);

  return (
    <View style={{ width, height, opacity: dimmed ? 0.55 : 1 }}>
      {uris && !failed ? (
        <WebView
          key={`${person}-${attempt}`}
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
          onError={() => setFailed("The 3D view could not start.")}
          onRenderProcessGone={() => setFailed("The 3D view stopped.")}
          style={[StyleSheet.absoluteFill, { backgroundColor: "transparent" }]}
          containerStyle={{ backgroundColor: "transparent" }}
        />
      ) : null}
      {!loaded && !failed ? (
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", gap: 6 }]}>
          <ActivityIndicator color={colors.text} />
          {size >= 90 ? <Text style={{ color: colors.muted, fontSize: 11, fontFamily: fonts.mono }}>3D {progress ? `${progress}%` : "…"}</Text> : null}
        </View>
      ) : null}
      {failed ? (
        <Pressable onPress={() => setAttempt((value) => value + 1)} style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", padding: 8, gap: 4 }]}>
          <Text style={{ color: colors.text, fontSize: size >= 90 ? 12 : 9, fontFamily: fonts.bodySemibold, textAlign: "center" }}>3D unavailable</Text>
          {size >= 90 ? <Text style={{ color: colors.muted, fontSize: 11, fontFamily: fonts.body, textAlign: "center" }}>Tap to retry</Text> : null}
        </Pressable>
      ) : null}
    </View>
  );
}
