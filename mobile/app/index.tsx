import { Redirect } from "expo-router";
import { ActivityIndicator, View } from "react-native";
import { useAuth } from "@/contexts/AuthContext";
import { colors } from "@/theme";

export default function Index() {
  const { token, isLoading } = useAuth();
  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background }}>
        <ActivityIndicator size="large" color={colors.copper} />
      </View>
    );
  }
  return <Redirect href={token ? "/(tabs)/dashboard" : "/(auth)/login"} />;
}
