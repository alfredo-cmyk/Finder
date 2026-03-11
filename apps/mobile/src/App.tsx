import { useEffect, useState } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { getStoredSession, type UserSession } from "@/lib/auth";
import { RootNavigator } from "@/navigation/RootNavigator";
import { SignInScreen } from "@/screens/SignInScreen";

export default function App() {
  const [session, setSession] = useState<UserSession | null>(null);
  const [loading, setLoading] = useState(true);

  // Restore persisted session on app launch
  useEffect(() => {
    getStoredSession()
      .then(setSession)
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <SafeAreaProvider>
        <View className="flex-1 bg-white" />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      {session ? (
        <RootNavigator session={session} />
      ) : (
        <SignInScreen onSignIn={setSession} />
      )}
    </SafeAreaProvider>
  );
}
