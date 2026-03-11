import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useState } from "react";
import { Text } from "react-native";
import type { ScannedDevice } from "@finder/core";
import { FavoritesScreen } from "@/screens/FavoritesScreen";
import { NavigateScreen } from "@/screens/NavigateScreen";
import { ScanScreen } from "@/screens/ScanScreen";
import type { UserSession } from "@/lib/auth";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

interface MainTabsProps {
  session: UserSession;
  onNavigate: (device: ScannedDevice) => void;
}

function MainTabs({ session, onNavigate }: MainTabsProps) {
  const [favoritesRefresh, setFavoritesRefresh] = useState(0);
  const [favorites, setFavorites] = useState<
    Array<{ deviceId: string; customName: string | null }>
  >([]);

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: { borderTopColor: "#f3f4f6" },
        tabBarActiveTintColor: "#0ea5e9",
        tabBarInactiveTintColor: "#9ca3af",
      }}
    >
      <Tab.Screen
        name="Nearby"
        options={{
          tabBarLabel: "Nearby",
          tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>📡</Text>,
        }}
      >
        {() => (
          <ScanScreen
            session={session}
            onNavigate={onNavigate}
            favorites={favorites}
            onFavoritesChange={(deviceId, isFav, customName) => {
              setFavorites((prev) =>
                isFav
                  ? [...prev.filter((f) => f.deviceId !== deviceId), { deviceId, customName: customName ?? null }]
                  : prev.filter((f) => f.deviceId !== deviceId)
              );
              setFavoritesRefresh((n) => n + 1);
            }}
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Favorites"
        options={{
          tabBarLabel: "Favorites",
          tabBarIcon: ({ color }) => <Text style={{ fontSize: 20, color }}>★</Text>,
        }}
      >
        {() => <FavoritesScreen refreshTrigger={favoritesRefresh} />}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

interface Props {
  session: UserSession;
}

export function RootNavigator({ session }: Props) {
  const [navigatingDevice, setNavigatingDevice] = useState<ScannedDevice | null>(null);

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {navigatingDevice ? (
          <Stack.Screen name="Navigate">
            {() => (
              <NavigateScreen
                device={navigatingDevice}
                onFoundIt={() => setNavigatingDevice(null)}
                onClose={() => setNavigatingDevice(null)}
              />
            )}
          </Stack.Screen>
        ) : (
          <Stack.Screen name="Main">
            {() => (
              <MainTabs session={session} onNavigate={setNavigatingDevice} />
            )}
          </Stack.Screen>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
