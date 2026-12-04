import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Animated, PanResponder, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { speakAsInterviewer } from "@/lib/speech";
import { colors } from "@/theme";

export function FloatingMentor() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const position = useRef(new Animated.ValueXY()).current;
  const positionRef = useRef({ x: 0, y: 0 });
  const dragStartRef = useRef({ x: 0, y: 0 });
  const movedRef = useRef(false);
  const activeRef = useRef(true);
  const bob = useRef(new Animated.Value(0)).current;
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const limitsRef = useRef({ width, height, top: insets.top, bottom: insets.bottom });
  limitsRef.current = { width, height, top: insets.top, bottom: insets.bottom };

  const sayHello = useCallback(() => {
    setBubbleVisible(true);
    setSpeaking(true);
    void speakAsInterviewer("Hi, I'm Bharath. Tap login or create an account to start practicing.", "male", {
      isActive: () => activeRef.current,
      onError: () => setBubbleVisible(true),
    }).finally(() => {
      if (activeRef.current) setSpeaking(false);
    });
  }, []);

  const responder = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => true,
    onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 3 || Math.abs(gesture.dy) > 3,
    onPanResponderGrant: () => {
      dragStartRef.current = positionRef.current;
      movedRef.current = false;
    },
    onPanResponderMove: (_, gesture) => {
      const bounds = limitsRef.current;
      const maxX = bounds.width - 104;
      const minY = -(bounds.height - bounds.top - bounds.bottom - 154);
      const x = Math.max(0, Math.min(maxX, dragStartRef.current.x + gesture.dx));
      const y = Math.max(minY, Math.min(0, dragStartRef.current.y + gesture.dy));
      positionRef.current = { x, y };
      position.setValue({ x, y });
      if (Math.abs(gesture.dx) > 6 || Math.abs(gesture.dy) > 6) movedRef.current = true;
    },
    onPanResponderRelease: (_, gesture) => {
      if (!movedRef.current && Math.abs(gesture.dx) < 8 && Math.abs(gesture.dy) < 8) sayHello();
    },
    onPanResponderTerminate: () => {
      dragStartRef.current = positionRef.current;
    },
  }), [position, sayHello]);

  useEffect(() => {
    activeRef.current = true;
    const idleAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(bob, { toValue: -5, duration: 760, useNativeDriver: true }),
        Animated.timing(bob, { toValue: 0, duration: 760, useNativeDriver: true }),
      ]),
    );
    idleAnimation.start();
    return () => {
      activeRef.current = false;
      idleAnimation.stop();
    };
  }, [bob]);

  useEffect(() => {
    if (!bubbleVisible) return;
    const timer = setTimeout(() => setBubbleVisible(false), 5500);
    return () => clearTimeout(timer);
  }, [bubbleVisible]);

  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 12, bottom: insets.bottom + 12, zIndex: 50 }}>
      {bubbleVisible ? (
        <View style={{ position: "absolute", left: 74, bottom: 76, width: 194, borderRadius: 16, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 9, elevation: 8 }}>
          <Text style={{ color: colors.text, fontSize: 11, lineHeight: 16, fontWeight: "700" }}>
            Hi, I’m Bharath. Tap login or create an account to start practicing.
          </Text>
        </View>
      ) : null}
      <Animated.View
        {...responder.panHandlers}
        accessibilityRole="button"
        accessibilityLabel={speaking ? "Bharath is speaking; drag to move" : "Bharath assistant; tap to hear a greeting or drag to move"}
        style={{
          width: 68,
          height: 118,
          borderRadius: 17,
          overflow: "hidden",
          borderWidth: 2,
          borderColor: speaking ? colors.green : colors.copper,
          backgroundColor: colors.surface,
          elevation: 10,
          transform: [
            { translateX: position.x },
            { translateY: position.y },
            { translateY: bob },
          ],
        }}
      >
        <Animated.Image
          source={require("../../assets/bharath-standing.png")}
          resizeMode="cover"
          style={{ width: "100%", height: "100%" }}
        />
        {speaking ? (
          <View style={{ position: "absolute", right: 5, top: 5, backgroundColor: "#151310E8", borderRadius: 12, paddingHorizontal: 6, paddingVertical: 3 }}>
            <Text style={{ color: colors.green, fontSize: 9, fontWeight: "900" }}>HI!</Text>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}
