import { Redirect, Tabs } from "expo-router";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { tap } from "@/components/ui";
import { useAuth } from "@/contexts/AuthContext";
import { colors } from "@/theme";

const tabIcons: Record<string, string> = {
  dashboard: "⌂",
  mentor: "✦",
  history: "◷",
  profile: "◉",
};

export default function TabsLayout() {
  const { token, isLoading } = useAuth();
  const insets = useSafeAreaInsets();
  if (!isLoading && !token) return <Redirect href="/(auth)/login" />;
  return (
    <Tabs
      screenListeners={{ tabPress: () => tap() }}
      screenOptions={({ route }) => ({
        headerShown: false,
        sceneStyle: { backgroundColor: colors.background },
        // Docked (not floating) so it never covers page buttons.
        tabBarStyle: {
          height: 70 + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 8),
          backgroundColor: "#0E1428",
          borderTopColor: colors.border,
          borderTopWidth: 1,
          elevation: 0,
        },
        tabBarActiveTintColor: colors.text,
        tabBarInactiveTintColor: colors.faint,
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: "800", lineHeight: 14 },
        tabBarItemStyle: { paddingVertical: 2 },
        tabBarIcon: ({ focused, color }) => (
          <View style={{ width: 44, height: 26, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: focused ? colors.primarySoft : "transparent" }}>
            <Text style={{ color: focused ? "#C4B5FD" : color, fontSize: 17, fontWeight: focused ? "900" : "500" }}>{tabIcons[route.name] ?? "•"}</Text>
          </View>
        ),
      })}
    >
      <Tabs.Screen name="dashboard" options={{ title: "Home" }} />
      <Tabs.Screen name="mentor" options={{ title: "Mentor" }} />
      <Tabs.Screen name="history" options={{ title: "Sessions" }} />
      <Tabs.Screen name="profile" options={{ title: "Profile" }} />
    </Tabs>
  );
}
