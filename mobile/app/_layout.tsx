import "react-native-gesture-handler";
import { Stack, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { FloatingMentor } from "@/components/FloatingMentor";
import { AuthProvider } from "@/contexts/AuthContext";
import { colors } from "@/theme";

function AppNavigator() {
  const segments = useSegments();
  const showMentor = segments[0] === "landing" || segments[0] === "(auth)" || segments[0] === "(tabs)";

  return (
    <View style={{ flex: 1 }}>
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: "fade_from_bottom",
        }}
      >
        <Stack.Screen name="index" />
        <Stack.Screen name="intro" />
        <Stack.Screen name="landing" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="setup" />
        <Stack.Screen name="session/[id]" />
        <Stack.Screen name="report/[interviewId]" />
      </Stack>
      {showMentor ? <FloatingMentor /> : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <StatusBar style="light" />
      <AppNavigator />
    </AuthProvider>
  );
}
