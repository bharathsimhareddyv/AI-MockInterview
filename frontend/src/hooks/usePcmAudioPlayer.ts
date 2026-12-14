"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const PLAYBACK_SAMPLE_RATE = 24000;
const CAPTURE_SAMPLE_RATE = 16000;
/** Mic RMS above this while the interviewer talks counts as the student interrupting (barge-in). */
const BARGE_IN_RMS = 0.06;
/** Keep the mic open this long after a barge-in is detected. */
const BARGE_IN_HOLD_MS = 1200;
/** Echo tail after interviewer audio stops, during which quiet mic input is still held back. */
const ECHO_TAIL_S = 0.3;

function int16Rms(buffer: ArrayBuffer): number {
  const samples = new Int16Array(buffer);
  if (!samples.length) return 0;
  let sum = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const v = samples[i] / 32768;
    sum += v * v;
  }
  return Math.sqrt(sum / samples.length);
}

function decodePcm16ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const byteLength = binary.length - (binary.length % 2);
  const bytes = new Uint8Array(byteLength);
  for (let i = 0; i < byteLength; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = byteLength / 2;
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i += 1) {
    float32[i] = view.getInt16(i * 2, true) / 32768;
  }
  return float32;
}

function encodeInt16BufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = "";
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export interface UsePcmAudioPlayerOptions {
  onSpeakingChange?: (speaking: boolean) => void;
}

export function usePcmAudioPlayer({ onSpeakingChange }: UsePcmAudioPlayerOptions = {}) {
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [volume, setVolumeState] = useState(1);
  const [playbackMuted, setPlaybackMutedState] = useState(false);
  const [audioBlocked, setAudioBlocked] = useState(false);
  /** 0..1 live microphone loudness, for the "we can hear you" meter. */
  const [micLevel, setMicLevel] = useState(0);

  const playbackContextRef = useRef<AudioContext | null>(null);
  const gainNodeRef = useRef<GainNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const nextStartTimeRef = useRef(0);
  const activeSourcesRef = useRef(new Set<AudioBufferSourceNode>());
  const pendingSuspendedRef = useRef<Array<{ float32: Float32Array; sampleRate: number }>>([]);
  const playbackEnabledRef = useRef(true);
  const volumeRef = useRef(1);
  const playbackMutedRef = useRef(false);
  const onSpeakingChangeRef = useRef(onSpeakingChange);
  onSpeakingChangeRef.current = onSpeakingChange;

  const captureContextRef = useRef<AudioContext | null>(null);
  const captureStreamRef = useRef<MediaStream | null>(null);
  const captureNodeRef = useRef<AudioWorkletNode | null>(null);
  const bargeInUntilRef = useRef(0);
  const lastMicLevelAtRef = useRef(0);

  /** True while interviewer audio is playing (plus a short echo tail). */
  const isInterviewerAudible = useCallback(() => {
    const ctx = playbackContextRef.current;
    if (!ctx || activeSourcesRef.current.size === 0) {
      return Boolean(ctx && ctx.currentTime < nextStartTimeRef.current + ECHO_TAIL_S);
    }
    return true;
  }, []);

  const ensurePlaybackGraph = useCallback((): AudioContext => {
    let ctx = playbackContextRef.current;
    if (!ctx || ctx.state === "closed") {
      try {
        ctx = new AudioContext({ sampleRate: PLAYBACK_SAMPLE_RATE });
      } catch {
        ctx = new AudioContext();
      }
      const gain = ctx.createGain();
      gain.gain.value = playbackMutedRef.current ? 0 : volumeRef.current;

      const node = ctx.createAnalyser();
      node.fftSize = 256;

      gain.connect(node);
      node.connect(ctx.destination);

      playbackContextRef.current = ctx;
      gainNodeRef.current = gain;
      analyserRef.current = node;
      setAnalyser(node);
      setAudioBlocked(ctx.state === "suspended");

      ctx.onstatechange = () => {
        const current = playbackContextRef.current;
        setAudioBlocked(current ? current.state === "suspended" : false);
      };
    }
    return ctx;
  }, []);

  const scheduleDecodedBuffer = useCallback(
    (ctx: AudioContext, gain: GainNode, float32: Float32Array, rate: number) => {
      const audioBuffer = ctx.createBuffer(1, float32.length, rate);
      audioBuffer.getChannelData(0).set(float32);

      const source = ctx.createBufferSource();
      source.buffer = audioBuffer;
      source.connect(gain);

      // Schedule seamlessly after the previous chunk; add a tiny lead only when starting from idle.
      const startAt =
        nextStartTimeRef.current > ctx.currentTime
          ? nextStartTimeRef.current
          : ctx.currentTime + 0.02;
      nextStartTimeRef.current = startAt + audioBuffer.duration;

      activeSourcesRef.current.add(source);
      onSpeakingChangeRef.current?.(true);

      source.addEventListener(
        "ended",
        () => {
          activeSourcesRef.current.delete(source);
          try {
            source.disconnect();
          } catch {
            /* already disconnected */
          }
          if (activeSourcesRef.current.size === 0 || ctx.currentTime >= nextStartTimeRef.current - 0.05) {
            onSpeakingChangeRef.current?.(false);
          }
        },
        { once: true },
      );

      source.start(startAt);
    },
    [],
  );

  const flushPendingSuspended = useCallback(() => {
    const ctx = playbackContextRef.current;
    const gain = gainNodeRef.current;
    if (!ctx || !gain || ctx.state !== "running" || pendingSuspendedRef.current.length === 0) return;
    const queued = pendingSuspendedRef.current.splice(0);
    for (const item of queued) {
      scheduleDecodedBuffer(ctx, gain, item.float32, item.sampleRate);
    }
  }, [scheduleDecodedBuffer]);

  const unlockAudio = useCallback(async (): Promise<boolean> => {
    const ctx = ensurePlaybackGraph();
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {
        setAudioBlocked(true);
        return false;
      }
    }
    const unlocked = ctx.state === "running";
    setAudioBlocked(!unlocked);
    if (unlocked) flushPendingSuspended();
    return unlocked;
  }, [ensurePlaybackGraph, flushPendingSuspended]);

  const setVolume = useCallback((nextVolume: number) => {
    const clamped = Math.max(0, Math.min(1, nextVolume));
    volumeRef.current = clamped;
    setVolumeState(clamped);
    const ctx = playbackContextRef.current;
    const gain = gainNodeRef.current;
    if (ctx && gain) {
      gain.gain.setTargetAtTime(playbackMutedRef.current ? 0 : clamped, ctx.currentTime, 0.015);
    }
  }, []);

  const setPlaybackMuted = useCallback((muted: boolean) => {
    playbackMutedRef.current = muted;
    setPlaybackMutedState(muted);
    const ctx = playbackContextRef.current;
    const gain = gainNodeRef.current;
    if (ctx && gain) {
      gain.gain.setTargetAtTime(muted ? 0 : volumeRef.current, ctx.currentTime, 0.015);
    }
  }, []);

  const enqueueAudio = useCallback(
    (base64: string, sampleRate = PLAYBACK_SAMPLE_RATE) => {
      if (!playbackEnabledRef.current || !base64) return;

      const ctx = ensurePlaybackGraph();
      const gain = gainNodeRef.current;
      if (!gain) return;

      const float32 = decodePcm16ToFloat32(base64);
      if (float32.length === 0) return;
      const rate = sampleRate > 0 ? sampleRate : PLAYBACK_SAMPLE_RATE;

      if (ctx.state === "suspended") {
        setAudioBlocked(true);
        if (pendingSuspendedRef.current.length < 1500) {
          pendingSuspendedRef.current.push({ float32, sampleRate: rate });
        }
        void ctx.resume().then(() => {
          const running = ctx.state === "running";
          setAudioBlocked(!running);
          if (running) flushPendingSuspended();
        }).catch(() => undefined);
        return;
      }

      scheduleDecodedBuffer(ctx, gain, float32, rate);
    },
    [ensurePlaybackGraph, flushPendingSuspended, scheduleDecodedBuffer],
  );

  const stopPlayback = useCallback(() => {
    pendingSuspendedRef.current = [];
    activeSourcesRef.current.forEach((source) => {
      try {
        source.stop();
        source.disconnect();
      } catch {
        /* already stopped */
      }
    });
    activeSourcesRef.current.clear();
    nextStartTimeRef.current = 0;
    onSpeakingChangeRef.current?.(false);
  }, []);

  const setPlaybackEnabled = useCallback(
    (enabled: boolean) => {
      playbackEnabledRef.current = enabled;
      if (!enabled) stopPlayback();
    },
    [stopPlayback],
  );

  const stopMic = useCallback(async () => {
    const node = captureNodeRef.current;
    captureNodeRef.current = null;
    if (node) {
      node.port.onmessage = null;
      try {
        node.disconnect();
      } catch {
        /* ignore */
      }
    }

    const stream = captureStreamRef.current;
    captureStreamRef.current = null;
    stream?.getTracks().forEach((track) => track.stop());

    const ctx = captureContextRef.current;
    captureContextRef.current = null;
    if (ctx && ctx.state !== "closed") {
      await ctx.close().catch(() => undefined);
    }
    setMicLevel(0);
  }, []);

  const startMic = useCallback(
    async (onPcmChunk: (audioBase64: string, sampleRate: number) => void): Promise<MediaStream> => {
      await unlockAudio();
      await stopMic();

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });

      let ctx: AudioContext;
      try {
        ctx = new AudioContext({ sampleRate: CAPTURE_SAMPLE_RATE });
      } catch {
        ctx = new AudioContext();
      }
      if (ctx.state === "suspended") {
        await ctx.resume();
      }

      await ctx.audioWorklet.addModule("/audio-worklet.js");
      const source = ctx.createMediaStreamSource(stream);
      const node = new AudioWorkletNode(ctx, "pcm-capture-processor");

      node.port.onmessage = (event: MessageEvent<ArrayBuffer>) => {
        const rms = int16Rms(event.data);
        const now = performance.now();
        if (now - lastMicLevelAtRef.current > 90) {
          lastMicLevelAtRef.current = now;
          setMicLevel(Math.min(1, rms * 6));
        }
        // Half-duplex echo guard: while the interviewer is speaking, the
        // speakers leak into the mic and Gemini's voice detection hears its
        // own voice as an interruption. Hold back quiet input; let a clearly
        // louder student voice through so they can still interrupt.
        if (isInterviewerAudible()) {
          if (rms >= BARGE_IN_RMS) bargeInUntilRef.current = now + BARGE_IN_HOLD_MS;
          if (now > bargeInUntilRef.current) return;
        }
        onPcmChunk(encodeInt16BufferToBase64(event.data), CAPTURE_SAMPLE_RATE);
      };

      const silentOutput = ctx.createGain();
      silentOutput.gain.value = 0;
      source.connect(node);
      node.connect(silentOutput);
      silentOutput.connect(ctx.destination);

      captureStreamRef.current = stream;
      captureContextRef.current = ctx;
      captureNodeRef.current = node;
      return stream;
    },
    [isInterviewerAudible, stopMic, unlockAudio],
  );

  const playTestTone = useCallback(async () => {
    await unlockAudio();
    const ctx = ensurePlaybackGraph();
    const gain = gainNodeRef.current;
    if (!gain || ctx.state !== "running") return;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(523.25, ctx.currentTime);
    osc.frequency.setValueAtTime(659.25, ctx.currentTime + 0.12);
    env.gain.setValueAtTime(0.001, ctx.currentTime);
    env.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.03);
    env.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.28);

    osc.connect(env);
    env.connect(gain);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + 0.3);
  }, [ensurePlaybackGraph, unlockAudio]);

  useEffect(() => {
    // Re-enable playback on mount so React StrictMode remounts do not stay muted.
    playbackEnabledRef.current = true;
    const handleGesture = () => {
      const ctx = playbackContextRef.current;
      if (ctx && ctx.state === "suspended") {
        void unlockAudio();
      }
    };
    window.addEventListener("pointerdown", handleGesture, { capture: true, passive: true });
    window.addEventListener("keydown", handleGesture, { capture: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", handleGesture, { capture: true });
      window.removeEventListener("keydown", handleGesture, { capture: true });
      playbackEnabledRef.current = false;
      stopPlayback();
      void stopMic();
      const ctx = playbackContextRef.current;
      playbackContextRef.current = null;
      if (ctx && ctx.state !== "closed") {
        void ctx.close().catch(() => undefined);
      }
    };
  }, [stopMic, stopPlayback, unlockAudio]);

  return {
    analyser,
    volume,
    setVolume,
    playbackMuted,
    setPlaybackMuted,
    audioBlocked,
    unlockAudio,
    playTestTone,
    enqueueAudio,
    stopPlayback,
    setPlaybackEnabled,
    startMic,
    stopMic,
    micLevel,
  };
}
