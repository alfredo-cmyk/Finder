import { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { configureGoogleSignIn, signInWithGoogle, type UserSession } from "@/lib/auth";

configureGoogleSignIn();

interface Props {
  onSignIn: (session: UserSession) => void;
}

export function SignInScreen({ onSignIn }: Props) {
  const [loading, setLoading] = useState(false);

  const handleSignIn = useCallback(async () => {
    setLoading(true);
    try {
      const session = await signInWithGoogle();
      onSignIn(session);
    } catch (err: any) {
      if (err?.code !== "SIGN_IN_CANCELLED") {
        Alert.alert("Sign In Failed", err?.message ?? "Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }, [onSignIn]);

  return (
    <View className="flex-1 bg-gradient-to-b from-brand-50 to-gray-100 items-center justify-center px-6">
      {/* Logo */}
      <Text className="text-7xl mb-4">📡</Text>
      <Text className="text-3xl font-bold text-gray-900 mb-2">Finder</Text>
      <Text className="text-gray-500 text-center mb-10">
        Find your Bluetooth devices — fast
      </Text>

      {/* Feature list */}
      <View className="w-full bg-white rounded-3xl p-6 mb-8 shadow-sm">
        {[
          { icon: "📶", text: "Scan for nearby BLE devices in real time" },
          { icon: "🧭", text: "Navigate the last meters with signal compass" },
          { icon: "🏷️", text: "Identify iPhones, AirTags, Android devices & more" },
          { icon: "★", text: "Save favorites with custom names" },
          { icon: "🧠", text: "Learns from your finds to improve accuracy" },
        ].map(({ icon, text }) => (
          <View key={text} className="flex-row items-center gap-3 mb-3 last:mb-0">
            <Text className="text-xl">{icon}</Text>
            <Text className="text-gray-600 text-sm flex-1">{text}</Text>
          </View>
        ))}
      </View>

      {/* Google Sign In */}
      <TouchableOpacity
        onPress={handleSignIn}
        disabled={loading}
        className="w-full bg-white border-2 border-gray-200 rounded-2xl py-4 flex-row items-center justify-center gap-3 shadow-sm active:opacity-80"
      >
        {loading ? (
          <ActivityIndicator size="small" color="#6b7280" />
        ) : (
          <Text className="text-xl">G</Text>
        )}
        <Text className="font-semibold text-gray-700 text-base">
          {loading ? "Signing in…" : "Continue with Google"}
        </Text>
      </TouchableOpacity>

      <Text className="text-xs text-gray-400 text-center mt-4 px-4">
        By signing in you agree to our Privacy Policy and Terms of Service
      </Text>
    </View>
  );
}
