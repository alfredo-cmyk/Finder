import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import type { Favorite } from "@finder/core";
import { getFavorites, renameFavorite, removeFavorite } from "@/lib/api";

interface Props {
  refreshTrigger?: number;
}

export function FavoritesScreen({ refreshTrigger }: Props) {
  const [favorites, setFavorites] = useState<Favorite[]>([]);
  const [loading, setLoading] = useState(true);
  const [renaming, setRenaming] = useState<{ id: string; name: string } | null>(null);

  const loadFavorites = useCallback(async () => {
    setLoading(true);
    try {
      const favs = await getFavorites();
      setFavorites(favs);
    } catch {
      Alert.alert("Error", "Failed to load favorites");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites, refreshTrigger]);

  const handleRename = useCallback(async () => {
    if (!renaming) return;
    try {
      const updated = await renameFavorite(renaming.id, renaming.name);
      setFavorites((prev) => prev.map((f) => (f.deviceId === renaming.id ? updated : f)));
    } catch {
      Alert.alert("Error", "Failed to rename");
    }
    setRenaming(null);
  }, [renaming]);

  const handleRemove = useCallback(async (deviceId: string) => {
    Alert.alert("Remove Favorite", "Remove this device from favorites?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          await removeFavorite(deviceId).catch(() => {});
          setFavorites((prev) => prev.filter((f) => f.deviceId !== deviceId));
        },
      },
    ]);
  }, []);

  return (
    <View className="flex-1 bg-gray-50">
      {/* Rename modal */}
      {renaming && (
        <View className="absolute inset-0 bg-black/50 items-center justify-center z-50 px-6">
          <View className="w-full bg-white rounded-2xl p-6">
            <Text className="font-semibold text-gray-900 text-lg mb-4">Rename Device</Text>
            <TextInput
              className="border border-gray-200 rounded-xl px-4 py-3 text-gray-900 mb-4"
              value={renaming.name}
              onChangeText={(text) => setRenaming((r) => r && { ...r, name: text })}
              autoFocus
              maxLength={64}
              placeholder="Enter a name…"
              returnKeyType="done"
              onSubmitEditing={handleRename}
            />
            <View className="flex-row gap-2">
              <TouchableOpacity
                onPress={() => setRenaming(null)}
                className="flex-1 border border-gray-200 rounded-xl py-3 items-center"
              >
                <Text className="text-gray-600">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleRename}
                className="flex-1 bg-brand-500 rounded-xl py-3 items-center"
              >
                <Text className="text-white font-semibold">Save</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      <FlatList
        data={favorites}
        keyExtractor={(f) => f.deviceId}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        refreshing={loading}
        onRefresh={loadFavorites}
        renderItem={({ item }) => (
          <View className="bg-white rounded-2xl p-4 flex-row items-center gap-3 shadow-sm">
            <Text className="text-2xl">📡</Text>
            <View className="flex-1">
              <Text className="font-semibold text-gray-900">
                {item.customName ?? "Unnamed Device"}
              </Text>
              {item.deviceModel && (
                <Text className="text-xs text-gray-400">{item.deviceModel}</Text>
              )}
              <Text className="text-xs text-gray-400 mt-0.5">
                {item.deviceType ?? "Unknown type"} · Last seen{" "}
                {new Date(item.lastSeen).toLocaleDateString()}
              </Text>
            </View>
            <View className="gap-2">
              <TouchableOpacity
                onPress={() =>
                  setRenaming({ id: item.deviceId, name: item.customName ?? "" })
                }
                className="bg-gray-100 rounded-lg px-3 py-1.5"
              >
                <Text className="text-gray-600 text-xs">Rename</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleRemove(item.deviceId)}
                className="bg-red-50 rounded-lg px-3 py-1.5"
              >
                <Text className="text-red-500 text-xs">Remove</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
        ListEmptyComponent={
          !loading ? (
            <View className="items-center py-20">
              <Text className="text-5xl mb-4">★</Text>
              <Text className="font-semibold text-gray-700 text-lg">No favorites yet</Text>
              <Text className="text-gray-400 text-sm mt-1">
                Tap ★ on any nearby device to add it
              </Text>
            </View>
          ) : null
        }
      />
    </View>
  );
}
