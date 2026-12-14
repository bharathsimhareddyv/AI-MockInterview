/**
 * AI Mentor Studio — 3D avatar engine.
 *
 * Runs inside a WebView (mobile) or an iframe (web). Wraps TalkingHead
 * (MIT, https://github.com/met4citizen/TalkingHead) to show one GLB avatar
 * (Avik or Arvi) with real-time lip-sync, blinking, eye contact, a soft smile,
 * head motion, talking hand gestures, nods and waves.
 *
 * Speech audio is produced by the host (phone TTS), so the engine plays the
 * lip-sync against a silent buffer whose word timings are estimated from the
 * text and speaking rate. The host sends `speak` when the TTS actually starts.
 *
 * Model loading: Android WebView refuses fetch() on file:// URLs, so file
 * URLs are read with XMLHttpRequest into a blob: URL. If that is blocked too,
 * the engine asks the host for the bytes ({type:"needData"}) and the host
 * streams base64 chunks ({type:"data", chunk, done}).
 *
 * Protocol (JSON messages):
 *   in : {type:"load", url, body:"M"|"F", view?, mood?, framing?, baseline?, scene?}
 *        {type:"scene", kind:"none"|"laptop"|"desk"}  props + idle behaviour
 *        {type:"engage", ms}  look up from work at the camera for ms
 *        {type:"data", chunk, done?}
 *        {type:"speak", text, rate?}   {type:"stop"}
 *        {type:"mood", mood}           {type:"gesture", name, mirror?}
 *        {type:"view", view}           {type:"listen"}   {type:"wave"}
 *        {type:"greet"}  wave + big smile
 *        {type:"smile"}  {type:"nod"}  {type:"pause"}  {type:"resume"}
 *        {type:"ping"}   re-sends "ready" (host listener attached late)
 *        {type:"level", value:0..1}  live voice loudness (web: real audio drives the mouth)
 *   out: {type:"ready"} {type:"progress", pct} {type:"loaded"} {type:"error", message}
 *        {type:"needData"} {type:"speaking", value:boolean}
 */
import { TalkingHead } from "@met4citizen/talkinghead";
import { LipsyncEn } from "@met4citizen/talkinghead/modules/lipsync-en.mjs";
import * as THREE from "three";

const post = (message) => {
  const json = JSON.stringify(message);
  if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(json);
  else if (window.parent && window.parent !== window) window.parent.postMessage({ source: "mentor-avatar", ...message }, "*");
};

const node = document.getElementById("avatar");
let head = null;
let speakingTimer = null;
let gestureTimer = null;
let pendingLoad = null;
let dataChunks = [];

const dpr = window.devicePixelRatio || 1;

function createHead(view) {
  head = new TalkingHead(node, {
    ttsEndpoint: null,
    lipsyncModules: [],
    lipsyncLang: "en",
    cameraView: view || "upper",
    cameraRotateEnable: false,
    cameraZoomEnable: false,
    cameraPanEnable: false,
    // TalkingHead multiplies this by devicePixelRatio. Render at the screen's
    // pixel density but never below 2x (supersamples 1x desktop monitors so
    // faces and the laptop edges stay sharp), capped at 3, never at dpr².
    modelPixelRatio: Math.min(Math.max(dpr, 2), 3) / dpr,
    modelFPS: 30,
    // Warm studio light, kept moderate so skin and clothes keep their depth
    // against the beige stage instead of washing out.
    lightAmbientColor: 0xfff4ea,
    lightAmbientIntensity: 1.55,
    lightDirectColor: 0xfff1e3,
    lightDirectIntensity: 17,
    lightDirectPhi: 0.9,
    lightDirectTheta: 2.2,
    lightSpotIntensity: 0,
    avatarIdleEyeContact: 0.6,
    avatarSpeakingEyeContact: 0.85,
    avatarIdleHeadMove: 0.5,
    avatarSpeakingHeadMove: 0.65,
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

// ── Body language ──────────────────────────────────────────────────────────
const TALK_GESTURES = ["index", "side", "shrug", "ok", "side"];
const pick = (list) => list[Math.floor(Math.random() * list.length)];

/** Natural hand movement while talking: IK "talking hands" plus the odd explicit gesture. */
function startTalkingBody(totalMs) {
  stopTalkingBody();
  const endAt = Date.now() + totalMs - 600;
  const step = () => {
    if (!head?.armature || Date.now() > endAt) return;
    const roll = Math.random();
    if (roll < 0.6) head.speakWithHands(0, 1);
    else if (roll < 0.88) head.playGesture(pick(TALK_GESTURES), 1.4 + Math.random() * 0.8, Math.random() < 0.5, 700);
    gestureTimer = setTimeout(step, 1900 + Math.random() * 1700);
  };
  gestureTimer = setTimeout(step, 350);
}

function stopTalkingBody() {
  clearTimeout(gestureTimer);
  gestureTimer = null;
}

function setSpeaking(value, totalMs = 0) {
  clearTimeout(speakingTimer);
  post({ type: "speaking", value });
  if (value) {
    engage(totalMs + 2500);
    startTalkingBody(totalMs);
    speakingTimer = setTimeout(() => { stopTalkingBody(); post({ type: "speaking", value: false }); }, totalMs);
  } else {
    stopTalkingBody();
  }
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

function smile(strong = false) {
  head?.playGesture(strong ? "😊" : "🙂", strong ? 2.2 : 1.8);
}

function nod() {
  const target = head?.mtAvatar?.headRotateX;
  if (!target) return;
  // Two small nods through TalkingHead's per-frame channel.
  const frames = [0.12, 0.02, 0.1, 0];
  frames.forEach((value, index) => setTimeout(() => {
    Object.assign(target, { realtime: index === frames.length - 1 ? null : value, needsUpdate: true });
  }, index * 230));
}

function wave() {
  engage(3500);
  head?.playGesture("handup", 2.4, true);
  head?.playGesture("👋", 2.2);
}

// ── Scenes: "laptop" (working at a desk), "desk" (seated interviewer) ─────
//
// The avatar stands behind a desk whose top sits at elbow height, so in the
// head-and-shoulders framing it reads as sitting at a table. Hands are placed
// with TalkingHead's IK solver: typing on the laptop keyboard, or resting on
// the desk. While a mentor talks, the hands are released to the gesture
// system and the head turns to the camera; work resumes a few seconds later.
let scene = { kind: "none", group: null, keyboard: null, screen: null, rest: null, timer: null, engagedUntil: 0 };

// Live voice (web): the host streams loudness ("level"); TalkingHead's own
// isSpeaking stays false, so track talking ourselves to drive face and body.
const voice = { active: false, lastLoudAt: 0, viseme: "aa", visemeAt: 0, swayPhase: Math.random() * 6, lastNodAt: 0, prev: 0, stopTimer: null };
const VISEMES = ["aa", "E", "I", "O", "U", "aa", "O"];

function setRealtime(mt, value) {
  const target = head?.mtAvatar?.[mt];
  if (target) Object.assign(target, { realtime: value, needsUpdate: true });
}

function voiceStart() {
  if (voice.active) return;
  voice.active = true;
  engage(4000);
  startTalkingBody(10 * 60_000);
}

function voiceStop() {
  if (!voice.active) return;
  voice.active = false;
  stopTalkingBody();
  for (const name of ["jawOpen", "mouthFunnel", "browInnerUp", "headRotateY", "headRotateZ", ...VISEMES.map((v) => `viseme_${v}`)]) setRealtime(name, null);
}

const ARM_LINKS = (side) => side === "Left"
  ? [
    { link: "LeftHand", minx: -0.6, maxx: 0.6, miny: -1, maxy: 1, minz: -0.6, maxz: 0.6 },
    { link: "LeftForeArm", minx: -0.5, maxx: 1.5, miny: -1.5, maxy: 1.5, minz: -0.5, maxz: 3 },
    { link: "LeftArm", minx: -1.5, maxx: 1.5, miny: -1.5, maxy: 1.5, minz: -1, maxz: 3 },
  ]
  : [
    { link: "RightHand", minx: -0.6, maxx: 0.6, miny: -1, maxy: 1, minz: -0.6, maxz: 0.6 },
    { link: "RightForeArm", minx: -0.5, maxx: 1.5, miny: -1.5, maxy: 1.5, minz: -3, maxz: 0.5 },
    { link: "RightArm" },
  ];

function bonePos(name) {
  const bone = head?.armature?.getObjectByName(name);
  return bone ? new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld) : null;
}

function placeHand(side, target, ms) {
  if (!head?.ikMesh || head.gesture) return;
  try {
    head.ikSolve({ root: `${side}Shoulder`, effector: `${side}HandMiddle1`, links: ARM_LINKS(side) }, target.clone(), false, ms);
  } catch { /* bone missing on this rig */ }
}

const material = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, ...extra });

function box(w, h, d, mat) {
  return new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
}

/** Coffee mug on a saucer with a gently rising wisp of steam. */
function coffeeCup(x, y, z) {
  const cup = new THREE.Group();
  const ceramic = material(0xf3eee8, { roughness: 0.35 });
  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.008, 32), ceramic);
  saucer.position.y = 0.004;
  cup.add(saucer);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.032, 0.085, 32, 1, true), material(0xc86d51, { roughness: 0.4, side: THREE.DoubleSide }));
  body.position.y = 0.0505;
  cup.add(body);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.032, 32), material(0xc86d51));
  bottom.rotation.x = -Math.PI / 2;
  bottom.position.y = 0.009;
  cup.add(bottom);
  const coffee = new THREE.Mesh(new THREE.CircleGeometry(0.035, 32), material(0x3b2416, { roughness: 0.2 }));
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.08;
  cup.add(coffee);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 12, 24, Math.PI * 1.25), material(0xc86d51, { roughness: 0.4 }));
  handle.position.set(0.04, 0.052, 0);
  handle.rotation.z = -Math.PI * 0.62;
  cup.add(handle);
  // Steam: two thin translucent wisps that drift up and fade.
  for (let i = 0; i < 2; i += 1) {
    const curve = new THREE.CatmullRomCurve3([0, 1, 2, 3].map((k) => new THREE.Vector3(Math.sin(k * 1.7 + i) * 0.008, k * 0.03, Math.cos(k * 1.3 + i) * 0.006)));
    const wisp = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0025, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.25, depthWrite: false }));
    const baseY = 0.09;
    wisp.position.set(i ? 0.01 : -0.01, baseY, 0);
    const offset = i * 1100;
    wisp.onBeforeRender = () => {
      const t = ((performance.now() + offset) % 2400) / 2400;
      wisp.position.y = baseY + t * 0.04;
      wisp.material.opacity = 0.28 * Math.sin(Math.PI * t);
    };
    cup.add(wisp);
  }
  cup.position.set(x, y, z);
  return cup;
}

/** Small potted plant: ceramic pot, soil and a cluster of leaves. */
function pottedPlant(x, y, z) {
  const plant = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.038, 0.09, 32), material(0xece6dd, { roughness: 0.55 }));
  pot.position.y = 0.045;
  plant.add(pot);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.005, 10, 32), material(0xe2dace));
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.09;
  plant.add(rim);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(0.046, 24), material(0x3d2b1f, { roughness: 1 }));
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.085;
  plant.add(soil);
  const leafLight = material(0x4f9463, { roughness: 0.5, side: THREE.DoubleSide });
  const leafDark = material(0x2e6f40, { roughness: 0.5, side: THREE.DoubleSide });
  const leaves = 11;
  for (let i = 0; i < leaves; i += 1) {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10), i % 2 ? leafLight : leafDark);
    const length = 1.6 + (i % 3) * 0.45;
    leaf.scale.set(0.42, length, 0.12);
    const angle = (i / leaves) * Math.PI * 2;
    const tilt = 0.35 + (i % 3) * 0.22;
    const holder = new THREE.Group();
    holder.position.y = 0.088;
    holder.rotation.y = angle;
    leaf.position.set(0, 0.03 * length, 0);
    const pivot = new THREE.Group();
    pivot.rotation.x = tilt;
    pivot.add(leaf);
    holder.add(pivot);
    // Barely-there sway so the plant feels alive.
    const phase = Math.random() * 6;
    leaf.onBeforeRender = () => { pivot.rotation.x = tilt + Math.sin(performance.now() / 1400 + phase) * 0.03; };
    plant.add(holder);
  }
  plant.position.set(x, y, z);
  return plant;
}

/** Two stacked books. */
function bookStack(x, y, z, turn = 0.2) {
  const stack = new THREE.Group();
  const specs = [
    { w: 0.17, d: 0.12, h: 0.022, cover: 0x2e6f40 },
    { w: 0.15, d: 0.11, h: 0.018, cover: 0x323232 },
  ];
  let top = 0;
  specs.forEach((spec, i) => {
    const cover = box(spec.w, spec.h, spec.d, material(spec.cover, { roughness: 0.7 }));
    cover.position.y = top + spec.h / 2;
    cover.rotation.y = i * 0.12;
    stack.add(cover);
    const pages = box(spec.w - 0.008, spec.h * 0.7, spec.d - 0.006, material(0xf7f4ef, { roughness: 0.9 }));
    pages.position.set(0.004, top + spec.h / 2, 0);
    pages.rotation.y = i * 0.12;
    stack.add(pages);
    top += spec.h;
  });
  stack.rotation.y = turn;
  stack.position.set(x, y, z);
  return stack;
}

function buildScene(kind) {
  clearScene();
  if (kind === "none" || !head?.armature) return;
  head.armature.updateMatrixWorld(true);
  const hips = bonePos("Hips");
  const neck = bonePos("Neck");
  const leftElbow = bonePos("LeftForeArm");
  const rightElbow = bonePos("RightForeArm");
  const leftShoulder = bonePos("LeftShoulder");
  const rightShoulder = bonePos("RightShoulder");
  if (!hips || !neck || !leftElbow || !rightElbow || !leftShoulder || !rightShoulder) return;

  const shoulderY = (leftShoulder.y + rightShoulder.y) / 2;
  const elbowY = (leftElbow.y + rightElbow.y) / 2;
  const deskY = elbowY - 0.02;
  const front = Math.max(leftShoulder.z, rightShoulder.z) + 0.2;
  const group = new THREE.Group();

  // Desk: light oak top (the stage stays beige; no heavy colours).
  const top = box(1.5, 0.04, 0.62, material(0x6e4c34, { roughness: 0.5 }));
  top.position.set(hips.x, deskY - 0.02, front + 0.27);
  group.add(top);
  const apron = box(1.5, 0.5, 0.02, material(0x573b28));
  apron.position.set(hips.x, deskY - 0.29, front + 0.57);
  group.add(apron);

  let keyboard = null;
  let screen = null;
  if (kind === "laptop") {
    // Open laptop facing the avatar; the camera sees the back of the lid.
    const aluminium = material(0xc9c9ce, { metalness: 0.55, roughness: 0.35 });
    const base = box(0.34, 0.018, 0.23, aluminium);
    base.position.set(hips.x, deskY + 0.009, front + 0.2);
    group.add(base);
    const keys = box(0.29, 0.002, 0.11, material(0x3a3a3c));
    keys.position.set(hips.x, deskY + 0.019, front + 0.17);
    group.add(keys);
    const hinge = new THREE.Group();
    hinge.position.set(hips.x, deskY + 0.018, front + 0.315);
    hinge.rotation.x = 0.32; // lid opened ~108°, leaning away from the avatar
    const lid = box(0.34, 0.225, 0.012, aluminium);
    lid.position.set(0, 0.1125, 0);
    hinge.add(lid);
    const display = new THREE.Mesh(new THREE.PlaneGeometry(0.31, 0.19), new THREE.MeshBasicMaterial({ color: 0xdfe9f2 }));
    display.position.set(0, 0.115, -0.0065);
    display.rotation.y = Math.PI;
    hinge.add(display);
    const logo = new THREE.Mesh(new THREE.CircleGeometry(0.018, 24), material(0xf5f1ec, { metalness: 0.2 }));
    logo.position.set(0, 0.115, 0.0065);
    hinge.add(logo);
    group.add(hinge);
    // Desk dressing, kept inside the portrait frame and clear of the typing hands.
    group.add(coffeeCup(hips.x - 0.27, deskY, front + 0.27));
    group.add(pottedPlant(hips.x + 0.29, deskY, front + 0.33));
    group.add(bookStack(hips.x + 0.27, deskY, front + 0.12, -0.35));
    keyboard = new THREE.Vector3(hips.x, deskY + 0.045, front + 0.16);
    screen = new THREE.Vector3(hips.x, deskY + 0.13, front + 0.3);
  } else {
    // Interview desk: notebook, pen and a mug; office chair back behind.
    const notebook = box(0.2, 0.012, 0.27, material(0xf7f4ef));
    notebook.position.set(hips.x + 0.28, deskY + 0.006, front + 0.22);
    notebook.rotation.y = -0.18;
    group.add(notebook);
    const pen = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.14, 8), material(0x323232));
    pen.rotation.z = Math.PI / 2;
    pen.rotation.y = 0.5;
    pen.position.set(hips.x + 0.3, deskY + 0.016, front + 0.2);
    group.add(pen);
    group.add(coffeeCup(hips.x - 0.28, deskY, front + 0.27));
    // Plant on the far side, behind the notebook, so it doesn't overlap the mug.
    group.add(pottedPlant(hips.x + 0.33, deskY, front + 0.03));
    // Office chair back: a soft rounded charcoal panel peeking out behind the shoulders.
    const shape = new THREE.Shape();
    const w = 0.6, h = 0.62, r = 0.12;
    shape.moveTo(-w / 2 + r, 0);
    shape.lineTo(w / 2 - r, 0);
    shape.quadraticCurveTo(w / 2, 0, w / 2, r);
    shape.lineTo(w / 2, h - r);
    shape.quadraticCurveTo(w / 2, h, w / 2 - r, h);
    shape.lineTo(-w / 2 + r, h);
    shape.quadraticCurveTo(-w / 2, h, -w / 2, h - r);
    shape.lineTo(-w / 2, r);
    shape.quadraticCurveTo(-w / 2, 0, -w / 2 + r, 0);
    const chair = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, { depth: 0.06, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelSegments: 3 }),
      material(0x48484b, { roughness: 0.85 }),
    );
    chair.position.set(hips.x, shoulderY + 0.13 - h, Math.min(leftShoulder.z, rightShoulder.z) - 0.2);
    group.add(chair);
  }

  head.scene.add(group);
  scene = { ...scene, kind, group, keyboard, screen, rest: { y: deskY + 0.03, z: front + 0.12, x: hips.x } };
  // Frame the desk edge at the bottom of the view.
  // Centre the view between the desk edge and just above the head.
  const viewTop = bonePos("Head").y + 0.42;
  const viewBottom = deskY - 0.07;
  const centre = (viewTop + viewBottom) / 2;
  const fovTan = Math.tan((head.camera.fov * Math.PI) / 360);
  const z = (viewTop - viewBottom) / 2 / fovTan;
  head.setView("upper", { cameraX: 0, cameraY: 1 - (centre - (2 * head.avatarHeight) / 3) / (fovTan * z), cameraDistance: z - 4.5 });
  scene.timer = setInterval(sceneTick, 180);
}

function clearScene() {
  clearInterval(scene.timer);
  if (scene.group && head?.scene) {
    head.scene.remove(scene.group);
    scene.group.traverse((object) => { object.geometry?.dispose?.(); object.material?.dispose?.(); });
  }
  scene = { kind: "none", group: null, keyboard: null, screen: null, rest: null, timer: null, engagedUntil: 0 };
}

/** Called when a mentor starts/stops talking or greets: hands free, eyes on the camera. */
function engage(ms) {
  scene.engagedUntil = Math.max(scene.engagedUntil, Date.now() + ms);
  head?.lookAtCamera?.(Math.min(ms, 3000));
}

function screenPointOf(world) {
  const rect = node.getBoundingClientRect();
  const p = world.clone().project(head.camera);
  return { x: ((p.x + 1) / 2) * rect.width + rect.left, y: ((1 - p.y) / 2) * rect.height + rect.top };
}

let tick = 0;
function sceneTick() {
  if (!head?.armature || scene.kind === "none" || document.hidden) return;
  tick += 1;
  const engaged = Date.now() < scene.engagedUntil || head.isSpeaking || voice.active;
  const { rest } = scene;
  if (scene.kind === "laptop" && !engaged && scene.keyboard) {
    // Typing: small alternating taps around the keyboard centre.
    const k = scene.keyboard;
    const tapL = tick % 2 === 0 ? 0.012 : 0;
    const tapR = tick % 2 === 1 ? 0.012 : 0;
    placeHand("Left", new THREE.Vector3(k.x + 0.075 + Math.random() * 0.03, k.y + tapL, k.z + (Math.random() - 0.5) * 0.03), 170);
    placeHand("Right", new THREE.Vector3(k.x - 0.075 - Math.random() * 0.03, k.y + tapR, k.z + (Math.random() - 0.5) * 0.03), 170);
    if (tick % 14 === 0) {
      const p = screenPointOf(scene.screen);
      head.lookAt(p.x, p.y, 2300);
    }
    // Now and then glance up at the user with a smile.
    if (tick % 70 === 0 && Math.random() < 0.5) { engage(2200); smile(); }
    return;
  }
  if (!engaged || scene.kind === "desk") {
    // Hands resting on the desk (re-asserted gently; gestures take over while talking).
    if (tick % 6 !== 0 || head.gesture || (engaged && (head.isSpeaking || voice.active))) return;
    placeHand("Left", new THREE.Vector3(rest.x + 0.16 + Math.random() * 0.02, rest.y, rest.z + Math.random() * 0.03), 900);
    placeHand("Right", new THREE.Vector3(rest.x - 0.16 - Math.random() * 0.02, rest.y, rest.z + Math.random() * 0.03), 900);
  }
}

// ── Model loading ──────────────────────────────────────────────────────────
function readFileUrl(url) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("GET", url, true);
    xhr.responseType = "arraybuffer";
    xhr.onprogress = (event) => event.lengthComputable && post({ type: "progress", pct: Math.round((event.loaded / event.total) * 100) });
    xhr.onload = () => (xhr.response && xhr.response.byteLength > 0 ? resolve(xhr.response) : reject(new Error(`empty model (${xhr.status})`)));
    xhr.onerror = () => reject(new Error("model file not readable"));
    xhr.send();
  });
}

const toBlobUrl = (buffer) => URL.createObjectURL(new Blob([buffer], { type: "model/gltf-binary" }));

function base64ToBytes(base64) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function resolveModelUrl(url) {
  if (!/^(file|content):/i.test(url)) return url;
  try {
    return toBlobUrl(await readFileUrl(url));
  } catch {
    return null; // ask the host for the bytes
  }
}

/** Sharpest texture sampling the GPU allows (the Tripo textures are soft). */
function sharpenMaterials() {
  const maxAniso = head?.renderer?.capabilities?.getMaxAnisotropy?.() || 1;
  head?.armature?.traverse((object) => {
    const materials = Array.isArray(object.material) ? object.material : object.material ? [object.material] : [];
    for (const mat of materials) {
      for (const key of ["map", "normalMap", "roughnessMap", "metalnessMap"]) {
        if (mat[key]) { mat[key].anisotropy = maxAniso; mat[key].needsUpdate = true; }
      }
      // Tripo exports a 0.8 base colour factor that greys the skin. Use 0.9:
      // full colour looked washed out on the light stage; this keeps skin and
      // clothes rich without the grey cast.
      if (mat.map && mat.color) mat.color.setScalar(0.9);
      if ("roughness" in mat && mat.roughness < 0.55) mat.roughness = 0.55;
    }
  });
}

async function showModel({ url, body, view, mood, framing, baseline, scene: sceneKind }) {
  if (!head) createHead(view);
  await head.showAvatar(
    {
      url,
      body: body === "F" ? "F" : "M",
      avatarMood: mood || "happy",
      lipsyncLang: "en",
      // Avik/Arvi (Tripo + generated face shapes): neutral head, eyes open,
      // a gentle resting smile so they look friendly, not blank.
      baseline: { headRotateX: 0, eyeBlinkLeft: 0, eyeBlinkRight: 0, mouthSmile: 0.22, ...(baseline || {}) },
    },
    (event) => {
      if (event?.lengthComputable) post({ type: "progress", pct: Math.round((event.loaded / event.total) * 100) });
    },
  );
  // Centre head-and-shoulders in a portrait frame (tuned for avik.glb / arvi.glb).
  head.setView(view || "upper", { cameraX: 0, cameraY: 0.1, cameraDistance: 0.9, ...(framing || {}) });
  sharpenMaterials();
  if (sceneKind && sceneKind !== "none") buildScene(sceneKind);
  post({ type: "loaded" });
  setTimeout(() => smile(), 500);
}

const handlers = {
  async load(message) {
    try {
      const url = await resolveModelUrl(message.url);
      if (url) {
        await showModel({ ...message, url });
      } else {
        pendingLoad = message;
        dataChunks = [];
        post({ type: "needData" });
      }
    } catch (error) {
      post({ type: "error", message: String(error?.message || error) });
    }
  },
  async data({ chunk, done }) {
    if (!pendingLoad) return;
    if (chunk) dataChunks.push(base64ToBytes(chunk));
    if (!done) return;
    const message = pendingLoad;
    pendingLoad = null;
    const url = toBlobUrl(new Blob(dataChunks));
    dataChunks = [];
    try {
      await showModel({ ...message, url });
    } catch (error) {
      post({ type: "error", message: String(error?.message || error) });
    }
  },
  speak: ({ text, rate }) => speak(text, rate),
  stop() {
    head?.stopSpeaking();
    setSpeaking(false);
    voiceStop();
  },
  mood: ({ mood }) => head?.setMood(mood),
  gesture: ({ name, mirror }) => head?.playGesture(name, 2.5, Boolean(mirror)),
  view: ({ view }) => head?.setView(view),
  level({ value }) {
    if (!head?.armature) return;
    const v = Math.max(0, Math.min(1, Number(value) || 0));
    const now = Date.now();
    if (v >= 0.05) {
      voice.lastLoudAt = now;
      voiceStart();
      clearTimeout(voice.stopTimer);
      voice.stopTimer = setTimeout(() => { if (Date.now() - voice.lastLoudAt >= 650) voiceStop(); }, 700);
    }
    if (!voice.active) return;
    if (v < 0.05) {
      // Short gap between words: close the mouth softly but stay "talking".
      setRealtime("jawOpen", 0.02);
      for (const name of VISEMES) setRealtime(`viseme_${name}`, 0);
      setRealtime("mouthFunnel", 0);
      voice.prev = v;
      return;
    }
    // Mouth: jaw follows loudness; the vowel shape changes every ~110 ms so it reads as words.
    if (now - voice.visemeAt > 90 + Math.random() * 60) {
      setRealtime(`viseme_${voice.viseme}`, 0);
      voice.viseme = pick(VISEMES);
      voice.visemeAt = now;
    }
    setRealtime("jawOpen", 0.06 + v * 0.42);
    setRealtime(`viseme_${voice.viseme}`, 0.35 + v * 0.6);
    setRealtime("mouthFunnel", voice.viseme === "O" || voice.viseme === "U" ? v * 0.35 : 0);
    // Face and head: eyebrows lift on emphasis, gentle sway, a nod on stressed syllables.
    setRealtime("browInnerUp", v > 0.55 ? (v - 0.55) * 0.9 : 0);
    voice.swayPhase += 0.09;
    setRealtime("headRotateY", Math.sin(voice.swayPhase) * 0.05);
    setRealtime("headRotateZ", Math.sin(voice.swayPhase * 0.7 + 1) * 0.025);
    if (v > 0.6 && voice.prev < 0.45 && now - voice.lastNodAt > 1600) {
      voice.lastNodAt = now;
      nod();
    }
    voice.prev = v;
  },
  listen() {
    engage(2500);
    head?.makeEyeContact(4000);
    if (Math.random() < 0.6) nod();
  },
  wave,
  greet() {
    engage(5000);
    wave();
    setTimeout(() => smile(true), 300);
  },
  smile: () => smile(true),
  nod,
  scene: ({ kind }) => buildScene(kind || "none"),
  engage: ({ ms }) => engage(Number(ms) || 3000),
  // A host that attached its listener after our initial "ready" (e.g. an
  // iframe in server-rendered HTML) asks again.
  ping: () => post({ type: "ready" }),
  pause: () => head?.stop(),
  resume: () => head?.start(),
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

// Occasional friendly idle smile so the face never looks frozen.
setInterval(() => {
  if (head?.armature && !head.isSpeaking && !document.hidden && Math.random() < 0.35) smile();
}, 9000);

post({ type: "ready" });
