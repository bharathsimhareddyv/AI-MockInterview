import { Redirect, Tabs } from "expo-router";
import { Text } from "react-native";
import { useAuth } from "@/contexts/AuthContext";
import { colors } from "@/theme";

const tabIcons: Record<string, string> = {
  dashboard: "⌂",
  mentor: "✦",
  history: "◷",
  profile: "○",
};

export default function TabsLayout() {
  const { token, isLoading } = useAuth();
  if (!isLoading && !token) return <Redirect href="/(auth)/login" />;
  return (
    <Tabs
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          height: 69,
          paddingTop: 8,
          paddingBottom: 8,
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
        tabBarActiveTintColor: colors.copper,
        tabBarInactiveTintColor: colors.muted,
        tabBarLabelStyle: { fontSize: 10, fontWeight: "700" },
        tabBarIcon: ({ focused, color }) => (
          <Text style={{ color, fontSize: 19, fontWeight: focused ? "900" : "500" }}>{tabIcons[route.name] ?? "•"}</Text>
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
