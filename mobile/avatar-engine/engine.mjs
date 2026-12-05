/**
 * AI Mentor Studio — 3D avatar engine.
 *
 * Runs inside a WebView (mobile) or an iframe (web). Wraps TalkingHead
 * (MIT, https://github.com/met4citizen/TalkingHead) to show one GLB avatar
 * with real-time lip-sync, blinking, eye contact, head motion and gestures.
 *
 * Speech audio is produced by the host (phone TTS), so the engine plays the
 * lip-sync against a silent buffer whose word timings are estimated from the
 * text and speaking rate. The host sends `speak` when the TTS actually starts.
 *
 * Protocol (JSON messages):
 *   in : {type:"load", url, body:"M"|"F", view?, mood?, framing?, baseline?}
 *        {type:"speak", text, rate?}   {type:"stop"}
 *        {type:"mood", mood}           {type:"gesture", name, mirror?}
 *        {type:"view", view}           {type:"listen"}   {type:"wave"}
 *        {type:"level", value:0..1}  live voice loudness (web: real audio drives the mouth)
 *   out: {type:"ready"} {type:"progress", pct} {type:"loaded"} {type:"error", message}
 *        {type:"speaking", value:boolean}
 */
import { TalkingHead } from "@met4citizen/talkinghead";
import { LipsyncEn } from "@met4citizen/talkinghead/modules/lipsync-en.mjs";

const post = (message) => {
  const json = JSON.stringify(message);
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(json);
  else if (window.parent && window.parent !== window) window.parent.postMessage({ source: "mentor-avatar", ...message }, "*");
};

const node = document.getElementById("avatar");
let head = null;
let speakingTimer = null;

function createHead(view) {
  head = new TalkingHead(node, {
    ttsEndpoint: null,
    lipsyncModules: [],
    lipsyncLang: "en",
    cameraView: view || "upper",
    cameraRotateEnable: false,
    cameraZoomEnable: false,
    cameraPanEnable: false,
    modelPixelRatio: Math.min(2, window.devicePixelRatio || 1),
    modelFPS: 30,
    lightAmbientIntensity: 2.2,
    lightDirectIntensity: 24,
    avatarIdleEyeContact: 0.55,
    avatarSpeakingEyeContact: 0.75,
    avatarIdleHeadMove: 0.45,
    avatarSpeakingHeadMove: 0.6,
  });
  // Bundle the English lip-sync module instead of a runtime dynamic import.
  head.lipsync.en = new LipsyncEn();
  window.__mentorHead = head; // diagnostics only
}

/** Estimate per-word timing (ms) for phone TTS at the given rate. */
function wordTimings(text, rate = 1) {
  const words = text.replace(/\s+/g, " ").trim().split(" ").filter(Boolean);
  const wtimes = [];
  const wdurations = [];
  let t = 120;
  for (const word of words) {
    const letters = word.replace(/[^\p{L}\p{N}]/gu, "").length || 1;
    const duration = (95 + letters * 58) / rate;
    wtimes.push(t);
    wdurations.push(duration);
    t += duration;
    if (/[,;:]$/.test(word)) t += 170 / rate;
    else if (/[.!?]$/.test(word)) t += 360 / rate;
  }
  return { words, wtimes, wdurations, total: t + 250 };
}

async function resumeAudio() {
  try {
    if (head?.audioCtx?.state === "suspended") await head.audioCtx.resume();
  } catch {
    /* silent buffer only; ignore */
  }
}

function setSpeaking(value, totalMs = 0) {
  clearTimeout(speakingTimer);
  post({ type: "speaking", value });
  if (value) speakingTimer = setTimeout(() => post({ type: "speaking", value: false }), totalMs);
}

async function speak(text, rate) {
  if (!head?.armature || !text?.trim()) return;
  await resumeAudio();
  head.stopSpeaking();
  const { words, wtimes, wdurations, total } = wordTimings(text, rate || 1);
  const sampleRate = head.audioCtx.sampleRate || 44100;
  const audio = head.audioCtx.createBuffer(1, Math.max(1, Math.ceil((sampleRate * total) / 1000)), sampleRate);
  head.speakAudio({ audio, words, wtimes, wdurations }, { lipsyncLang: "en" });
  setSpeaking(true, total);
}

const handlers = {
  async load({ url, body, view, mood, framing, baseline }) {
    try {
      if (!head) createHead(view);
      await head.showAvatar(
        {
          url,
          body: body === "F" ? "F" : "M",
          avatarMood: mood || "happy",
          lipsyncLang: "en",
          // Bharath/Bhargavi (Tripo + generated face shapes): neutral head, eyes fully open.
          baseline: { headRotateX: 0, eyeBlinkLeft: 0, eyeBlinkRight: 0, ...(baseline || {}) },
        },
        (event) => {
          if (event?.lengthComputable) post({ type: "progress", pct: Math.round((event.loaded / event.total) * 100) });
        },
      );
      // Centre head-and-shoulders in a portrait frame (tuned for the cartoon
      // proportions of bharath.glb / bhargavi.glb: big head, eye level ~1.7 m).
      head.setView(view || "upper", { cameraX: 0, cameraY: 0.1, cameraDistance: 0.9, ...(framing || {}) });
      post({ type: "loaded" });
    } catch (error) {
      post({ type: "error", message: String(error?.message || error) });
    }
  },
  speak: ({ text, rate }) => speak(text, rate),
  stop() {
    head?.stopSpeaking();
    setSpeaking(false);
  },
  mood: ({ mood }) => head?.setMood(mood),
  gesture: ({ name, mirror }) => head?.playGesture(name, 2.5, Boolean(mirror)),
  view: ({ view }) => head?.setView(view),
  level({ value }) {
    if (!head?.armature) return;
    const v = Math.max(0, Math.min(1, Number(value) || 0));
    // Open the jaw with loudness and blend vowel shapes so it reads as speech.
    // "realtime" is TalkingHead's per-frame channel (used by its own audio
    // streaming); null hands control back to the idle animation when silent.
    const set = (mt, val) => {
      const target = head.mtAvatar?.[mt];
      if (target) Object.assign(target, { realtime: v < 0.04 ? null : val, needsUpdate: true });
    };
    set("jawOpen", v * 0.32);
    set("viseme_aa", v * 0.75);
    set("viseme_O", v > 0.35 ? (v - 0.35) * 0.6 : 0);
    if (v > 0.2 && Math.random() < 0.02) head.speakWithHands(0, 0.4);
  },
  listen() {
    head?.makeEyeContact(4000);
  },
  wave() {
    head?.playGesture("handup", 2.2, true);
    head?.playGesture("👋", 2);
  },
};

async function onMessage(raw) {
  let message = raw;
  if (typeof raw === "string") {
    try { message = JSON.parse(raw); } catch { return; }
  }
  const handler = message && handlers[message.type];
  if (handler) {
    try {
      await handler(message);
    } catch (error) {
      post({ type: "error", message: String(error?.message || error) });
    }
  }
}

// React Native WebView (injectJavaScript calls window.mentorAvatar), iframes and RN postMessage.
window.mentorAvatar = onMessage;
window.addEventListener("message", (event) => {
  const data = event.data;
  if (data && typeof data === "object" && data.source === "mentor-avatar-host") onMessage(data);
  else if (typeof data === "string") onMessage(data);
});
document.addEventListener("message", (event) => onMessage(event.data));
document.addEventListener("visibilitychange", () => {
  if (!head) return;
  if (document.hidden) head.stop();
  else head.start();
});

post({ type: "ready" });
