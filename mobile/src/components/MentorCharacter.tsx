import React, { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

export type MentorPerson = "male" | "female";
export type MentorMood = "idle" | "speaking" | "listening" | "thinking";

interface MentorCharacterProps {
  person: MentorPerson;
  mood: MentorMood;
  size: number;
  /** Raises a hand and waves (used for greetings). */
  waving?: boolean;
  /** Slightly dims and stills the character while the other mentor talks. */
  dimmed?: boolean;
  /** Static render (no timers) for small, repeated faces such as chat bubbles. */
  still?: boolean;
}

/** Native coordinate space of every layer. */
const VB_W = 200;
const VB_H = 260;
const VIEWBOX = `0 0 ${VB_W} ${VB_H}`;

const palette = {
  male: {
    skin: "#C8814F",
    skinShade: "#A9673E",
    hair: "#1B1412",
    suit: "#1E2A4A",
    suitDark: "#131C36",
    shirt: "#F1F5FF",
    accent: "#3B82F6",
    lip: "#7A3B2C",
    mouth: "#4A1518",
  },
  female: {
    skin: "#CC8A5C",
    skinShade: "#AF6F45",
    hair: "#2A1712",
    suit: "#2D2F5E",
    suitDark: "#1F2148",
    shirt: "#8E2F5A",
    accent: "#EC4899",
    lip: "#B4475E",
    mouth: "#5E1426",
  },
} as const;

const pct = (value: number, total: number) => `${(value / total) * 100}%`;

const MOUTH_TOP = 149;
const EYE_LINE = 110;
const NECK_PIVOT = 176;

function Layer({ children, style }: React.PropsWithChildren<{ style?: object }>) {
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, style]}>
      <Svg width="100%" height="100%" viewBox={VIEWBOX}>{children}</Svg>
    </Animated.View>
  );
}

function Body({ person }: { person: MentorPerson }) {
  const c = palette[person];
  if (person === "male") {
    return (
      <G>
        <Rect x={86} y={160} width={28} height={44} rx={10} fill={c.skinShade} />
        <Path d="M14 262 C16 222 46 198 100 194 C154 198 184 222 186 262 Z" fill={c.suit} />
        <Path d="M82 196 L100 240 L118 196 Z" fill={c.shirt} />
        <Path d="M96 204 L104 204 L107 232 L100 242 L93 232 Z" fill={c.accent} />
        <Path d="M82 196 L66 206 L92 252 L100 240 Z" fill={c.suitDark} />
        <Path d="M118 196 L134 206 L108 252 L100 240 Z" fill={c.suitDark} />
        <Path d="M84 194 L92 210 L100 200 L108 210 L116 194 L100 190 Z" fill={c.shirt} />
        <Rect x={134} y={226} width={18} height={4} rx={2} fill={c.shirt} opacity={0.85} />
      </G>
    );
  }
  return (
    <G>
      <Path d="M48 112 C44 150 40 190 44 222 Q70 230 84 212 L116 212 Q130 230 156 222 C160 190 156 150 152 112 Z" fill={c.hair} />
      <Rect x={87} y={160} width={26} height={44} rx={10} fill={c.skinShade} />
      <Path d="M18 262 C20 224 48 202 100 198 C152 202 180 224 182 262 Z" fill={c.suit} />
      <Path d="M80 200 L100 252 L120 200 Z" fill={c.shirt} />
      <Path d="M86 199 Q100 222 114 199 Z" fill={c.skinShade} />
      <Path d="M80 200 L64 210 L90 258 L100 252 Z" fill={c.suitDark} />
      <Path d="M120 200 L136 210 L110 258 L100 252 Z" fill={c.suitDark} />
      <Circle cx={100} cy={214} r={3.4} fill="#F5C451" />
      <Path d="M88 205 Q100 216 112 205" stroke="#F5C451" strokeWidth={1.6} fill="none" />
    </G>
  );
}

function HeadBase({ person }: { person: MentorPerson }) {
  const c = palette[person];
  if (person === "male") {
    return (
      <G>
        <Ellipse cx={59} cy={122} rx={9} ry={14} fill={c.skinShade} />
        <Ellipse cx={141} cy={122} rx={9} ry={14} fill={c.skinShade} />
        <Path d="M60 106 C60 68 80 50 100 50 C120 50 140 68 140 106 C140 146 124 172 100 174 C76 172 60 146 60 106 Z" fill={c.skin} />
        <Path d="M72 156 C82 170 118 170 128 156 C122 168 112 174 100 174 C88 174 78 168 72 156 Z" fill={c.skinShade} opacity={0.55} />
        <Path d="M57 108 C52 66 70 36 100 34 C130 34 150 60 145 108 C141 90 136 78 128 72 C112 82 86 82 70 74 C64 84 60 96 57 108 Z" fill={c.hair} />
        <Circle cx={118} cy={36} r={13} fill={c.hair} />
        <Path d="M100 112 L94 134 Q100 139 106 134 Z" fill={c.skinShade} />
      </G>
    );
  }
  return (
    <G>
      <Ellipse cx={63} cy={124} rx={7} ry={11} fill={c.skinShade} />
      <Ellipse cx={137} cy={124} rx={7} ry={11} fill={c.skinShade} />
      <Path d="M64 108 C64 72 82 54 100 54 C118 54 136 72 136 108 C136 146 122 170 100 172 C78 170 64 146 64 108 Z" fill={c.skin} />
      <Ellipse cx={78} cy={134} rx={9} ry={5} fill="#E0857A" opacity={0.45} />
      <Ellipse cx={122} cy={134} rx={9} ry={5} fill="#E0857A" opacity={0.45} />
      <Path d="M59 118 C54 72 74 44 102 44 C130 44 150 70 144 118 C138 92 128 76 110 70 C98 84 80 92 66 96 C63 104 61 110 59 118 Z" fill={c.hair} />
      <Circle cx={100} cy={93} r={2.3} fill="#C2185B" />
      <Circle cx={63} cy={138} r={3.2} fill="#F5C451" />
      <Circle cx={137} cy={138} r={3.2} fill="#F5C451" />
      <Path d="M100 112 L95 132 Q100 136 105 132 Z" fill={c.skinShade} />
    </G>
  );
}

function Eyes({ person }: { person: MentorPerson }) {
  const female = person === "female";
  const eye = (cx: number) => (
    <G key={cx}>
      <Ellipse cx={cx} cy={EYE_LINE} rx={female ? 10 : 10} ry={female ? 6.5 : 6} fill="#FFFFFF" />
      <Circle cx={cx} cy={EYE_LINE + 0.5} r={4.7} fill="#2B1A12" />
      <Circle cx={cx + 1.6} cy={EYE_LINE - 1.2} r={1.4} fill="#FFFFFF" />
      {female ? <Path d={`M${cx - 11} ${EYE_LINE - 1} Q${cx} ${EYE_LINE - 10} ${cx + 11} ${EYE_LINE - 2}`} stroke="#1A0E0A" strokeWidth={2.4} fill="none" strokeLinecap="round" /> : null}
    </G>
  );
  return <G>{eye(82)}{eye(118)}</G>;
}

function Brows({ person }: { person: MentorPerson }) {
  const female = person === "female";
  const stroke = female ? "#24130E" : "#1B1412";
  const width = female ? 3 : 5;
  return (
    <G>
      <Path d={female ? "M70 97 Q82 89 93 95" : "M69 98 Q82 89 94 96"} stroke={stroke} strokeWidth={width} strokeLinecap="round" fill="none" />
      <Path d={female ? "M107 95 Q118 89 130 97" : "M106 96 Q118 89 131 98"} stroke={stroke} strokeWidth={width} strokeLinecap="round" fill="none" />
    </G>
  );
}

function MouthOpen({ person }: { person: MentorPerson }) {
  const c = palette[person];
  return (
    <G>
      <Path d="M86 149 Q100 146 114 149 Q112 167 100 168 Q88 167 86 149 Z" fill={c.mouth} />
      <Path d="M89 149.6 Q100 147.6 111 149.6 L110 153.4 Q100 152.4 90 153.4 Z" fill="#FFFFFF" />
      <Ellipse cx={100} cy={163} rx={7.5} ry={3.2} fill="#C0505A" />
    </G>
  );
}

function LipsFront({ person }: { person: MentorPerson }) {
  const c = palette[person];
  if (person === "male") {
    return (
      <G>
        <Path d="M86 149 Q100 146 114 149" stroke={c.lip} strokeWidth={2.4} fill="none" strokeLinecap="round" />
        <Path d="M80 146 Q91 137 100 142 Q109 137 120 146 Q109 144 100 146.5 Q91 144 80 146 Z" fill={c.hair} />
      </G>
    );
  }
  return <Path d="M87 149 Q94 145 100 147.5 Q106 145 113 149" stroke={c.lip} strokeWidth={3} fill="none" strokeLinecap="round" />;
}

function WavingArm({ person }: { person: MentorPerson }) {
  const c = palette[person];
  return (
    <G>
      <Path d="M150 262 L160 212 Q164 200 176 202 Q186 206 184 218 L176 262 Z" fill={c.suit} />
      <Rect x={164} y={196} width={22} height={8} rx={4} fill={c.shirt} />
      <Path d="M166 198 C160 186 162 170 170 164 C174 160 178 164 177 170 L178 160 C178 154 186 154 186 160 L186 170 L190 162 C192 156 199 158 197 165 L192 182 C192 194 186 200 176 200 Z" fill={c.skin} />
    </G>
  );
}

/**
 * Flat-illustrated mentor with layered, natively-driven animation:
 * breathing torso, head sway / nods, blinking, eyebrow raises, a
 * speech-driven jaw, listening tilt, thinking glance and an optional wave.
 */
export function MentorCharacter({ person, mood, size, waving = false, dimmed = false, still = false }: MentorCharacterProps) {
  const width = size;
  const height = size * (VB_H / VB_W);

  const breathe = useRef(new Animated.Value(0)).current;
  const sway = useRef(new Animated.Value(0)).current;
  const nod = useRef(new Animated.Value(0)).current;
  const blink = useRef(new Animated.Value(1)).current;
  const brow = useRef(new Animated.Value(0)).current;
  const mouth = useRef(new Animated.Value(0.1)).current;
  const gazeX = useRef(new Animated.Value(0)).current;
  const gazeY = useRef(new Animated.Value(0)).current;
  const tilt = useRef(new Animated.Value(0)).current;
  const wave = useRef(new Animated.Value(0)).current;
  const speaking = mood === "speaking" && !dimmed && !still;

  // Breathing + gentle idle sway, always on.
  useEffect(() => {
    if (still) return;
    const loops = [
      Animated.loop(Animated.sequence([
        Animated.timing(breathe, { toValue: 1, duration: 1900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(breathe, { toValue: 0, duration: 1900, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])),
      Animated.loop(Animated.sequence([
        Animated.timing(sway, { toValue: 1, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(sway, { toValue: -1, duration: 2600, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])),
    ];
    loops.forEach((loop) => loop.start());
    return () => loops.forEach((loop) => loop.stop());
  }, [breathe, sway, still]);

  // Natural, irregular blinking.
  useEffect(() => {
    if (still) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      timer = setTimeout(() => {
        if (!alive) return;
        const double = Math.random() < 0.18;
        const once = [
          Animated.timing(blink, { toValue: 0.08, duration: 70, useNativeDriver: true }),
          Animated.timing(blink, { toValue: 1, duration: 110, useNativeDriver: true }),
        ];
        Animated.sequence(double ? [...once, Animated.delay(90), ...once] : once).start(() => alive && schedule());
      }, 1800 + Math.random() * 3200);
    };
    schedule();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [blink, still]);

  // Jaw, nods and eyebrow emphasis while speaking.
  useEffect(() => {
    if (!speaking) {
      Animated.parallel([
        Animated.timing(mouth, { toValue: mood === "listening" ? 0.16 : 0.1, duration: 160, useNativeDriver: true }),
        Animated.timing(nod, { toValue: 0, duration: 300, useNativeDriver: true }),
        Animated.timing(brow, { toValue: 0, duration: 300, useNativeDriver: true }),
      ]).start();
      return;
    }
    let alive = true;
    let mouthTimer: ReturnType<typeof setTimeout>;
    let gestureTimer: ReturnType<typeof setTimeout>;
    let syllable = 0;
    const talk = () => {
      if (!alive) return;
      syllable += 1;
      // Short pauses between "words" make the jaw read as real speech.
      const pause = syllable % (4 + Math.floor(Math.random() * 3)) === 0;
      const target = pause ? 0.12 : 0.35 + Math.random() * 0.65;
      const duration = pause ? 140 : 70 + Math.random() * 70;
      Animated.timing(mouth, { toValue: target, duration, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
      mouthTimer = setTimeout(talk, duration + (pause ? 120 : 15));
    };
    const gesture = () => {
      if (!alive) return;
      Animated.parallel([
        Animated.sequence([
          Animated.timing(nod, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.timing(nod, { toValue: 0, duration: 340, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ]),
        Math.random() < 0.55
          ? Animated.sequence([
            Animated.timing(brow, { toValue: 1, duration: 180, useNativeDriver: true }),
            Animated.delay(320),
            Animated.timing(brow, { toValue: 0, duration: 260, useNativeDriver: true }),
          ])
          : Animated.delay(10),
      ]).start();
      gestureTimer = setTimeout(gesture, 1300 + Math.random() * 1500);
    };
    talk();
    gestureTimer = setTimeout(gesture, 500);
    return () => {
      alive = false;
      clearTimeout(mouthTimer);
      clearTimeout(gestureTimer);
    };
  }, [speaking, mood, mouth, nod, brow]);

  // Eye direction and head tilt follow the mood.
  useEffect(() => {
    if (still) return;
    const toGaze = (x: number, y: number, t: number) => Animated.parallel([
      Animated.timing(gazeX, { toValue: x, duration: 380, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(gazeY, { toValue: y, duration: 380, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(tilt, { toValue: t, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]);
    if (mood === "thinking") {
      const loop = Animated.loop(Animated.sequence([
        toGaze(2.6, -2.6, -1),
        Animated.delay(900),
        toGaze(-2.4, -2.2, -0.6),
        Animated.delay(900),
      ]));
      loop.start();
      return () => loop.stop();
    }
    if (mood === "listening") {
      toGaze(0, 0.6, person === "male" ? 1 : -1).start();
      return;
    }
    if (mood === "speaking") {
      const loop = Animated.loop(Animated.sequence([
        toGaze(-1.2, 0, 0),
        Animated.delay(1600),
        toGaze(1.2, 0.3, 0),
        Animated.delay(1600),
      ]));
      loop.start();
      return () => loop.stop();
    }
    toGaze(0, 0, 0).start();
  }, [mood, person, gazeX, gazeY, tilt, still]);

  useEffect(() => {
    if (!waving) {
      wave.setValue(0);
      return;
    }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(wave, { toValue: 1, duration: 260, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      Animated.timing(wave, { toValue: -1, duration: 300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
    ]), { iterations: 4 });
    loop.start(() => Animated.timing(wave, { toValue: 0, duration: 200, useNativeDriver: true }).start());
    return () => loop.stop();
  }, [waving, wave]);

  const pixel = width / VB_W;
  const headRotate = Animated.add(
    sway.interpolate({ inputRange: [-1, 1], outputRange: [-1.6, 1.6] }),
    tilt.interpolate({ inputRange: [-1, 1], outputRange: [-6, 6] }),
  ).interpolate({ inputRange: [-10, 10], outputRange: ["-10deg", "10deg"] });
  const headLift = Animated.add(
    breathe.interpolate({ inputRange: [0, 1], outputRange: [0, -1.4 * pixel] }),
    nod.interpolate({ inputRange: [0, 1], outputRange: [0, 3.2 * pixel] }),
  );

  return (
    <View style={{ width, height, opacity: dimmed ? 0.72 : 1 }}>
      <Layer style={{
        transformOrigin: ["50%", "100%", 0],
        transform: [{ scaleY: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.018] }) }, { scaleX: breathe.interpolate({ inputRange: [0, 1], outputRange: [1, 1.008] }) }],
      }}>
        <Body person={person} />
      </Layer>

      {waving ? (
        <Layer style={{
          transformOrigin: [pct(160, VB_W), pct(250, VB_H), 0],
          transform: [{ rotate: wave.interpolate({ inputRange: [-1, 1], outputRange: ["-9deg", "11deg"] }) }],
        }}>
          <WavingArm person={person} />
        </Layer>
      ) : null}

      <Animated.View
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, {
          transformOrigin: ["50%", pct(NECK_PIVOT, VB_H), 0],
          transform: [{ translateY: headLift }, { rotate: headRotate }],
        }]}
      >
        <Layer><HeadBase person={person} /></Layer>
        <Layer style={{
          transformOrigin: ["50%", pct(EYE_LINE, VB_H), 0],
          transform: [
            { translateX: Animated.multiply(gazeX, pixel) },
            { translateY: Animated.multiply(gazeY, pixel) },
            { scaleY: blink },
          ],
        }}>
          <Eyes person={person} />
        </Layer>
        <Layer style={{ transform: [{ translateY: brow.interpolate({ inputRange: [0, 1], outputRange: [0, -3.4 * pixel] }) }] }}>
          <Brows person={person} />
        </Layer>
        <Layer style={{
          transformOrigin: ["50%", pct(MOUTH_TOP, VB_H), 0],
          transform: [{ scaleY: mouth }, { scaleX: mouth.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1.02] }) }],
        }}>
          <MouthOpen person={person} />
        </Layer>
        <Layer><LipsFront person={person} /></Layer>
      </Animated.View>
    </View>
  );
}
