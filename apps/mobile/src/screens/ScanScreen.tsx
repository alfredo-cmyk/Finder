import { getDeviceDisplayName, getProximityZone, type ScannedDevice } from "@finder/core";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  FlatList,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { State } from "react-native-ble-plx";
import { useBluetooth } from "@/hooks/useBluetooth";
import { addFavorite, getCalibration, removeFavorite } from "@/lib/api";
import type { UserSession } from "@/lib/auth";
import { DeviceListItem } from "../components/DeviceListItem";

interface Props {
  session: UserSession;
  onNavigate: (device: ScannedDevice) => void;
  favorites: Array<{ deviceId: string; customName: string | null }>;
  onFavoritesChange: (deviceId: string, isFav: boolean, customName?: string) => void;
}

export function ScanScreen({ session, onNavigate, favorites, onFavoritesChange }: Props) {
  const [calibration, setCalibration] = useState<any[]>([]);
  const { devices, isScanning, bleState, startScan, stopScan, updateFavoriteStatus, readGattInfo } =
    useBluetooth(calibration);

  useEffect(() => {
    getCalibration().then(setCalibration).catch(() => {});
  }, []);

  // Sync favorite status into device list
  useEffect(() => {
    for (const fav of favorites) {
      updateFavoriteStatus(fav.deviceId, true, fav.customName ?? undefined);
    }
  }, [favorites]);

  const handleToggleFavorite = useCallback(
    async (device: ScannedDevice) => {
      try {
        if (device.isFavorite) {
          await removeFavorite(device.id);
          updateFavoriteStatus(device.id, false);
          onFavoritesChange(device.id, false);
        } else {
          await addFavorite(device.id, device.deviceModel.type, device.deviceModel.model);
          updateFavoriteStatus(device.id, true);
          onFavoritesChange(device.id, true);
          // Attempt GATT connection for model detail
          readGattInfo(device.id).catch(() => {});
        }
      } catch (err: any) {
        Alert.alert("Error", err?.message ?? "Failed to update favorite");
      }
    },
    [updateFavoriteStatus, onFavoritesChange, readGattInfo]
  );

  const bleReady = bleState === State.PoweredOn;

  return (
    <View className="flex-1 bg-gray-50">
      {/* Scan controls */}
      <View className="px-4 py-3 bg-white border-b border-gray-100">
        {!bleReady && (
          <View className="bg-amber-50 border border-amber-200 rounded-xl p-3 mb-3">
            <Text className="text-amber-700 text-sm">
              {bleState === State.PoweredOff
                ? "⚠️ Bluetooth is off. Please enable it in Settings."
                : "⚠️ Bluetooth unavailable."}
            </Text>
          </View>
        )}
        <TouchableOpacity
          onPress={isScanning ? stopScan : startScan}
          disabled={!bleReady}
          className={`flex-row items-center justify-center gap-2 rounded-xl py-3 ${
            isScanning
              ? "bg-red-500"
              : bleReady
              ? "bg-brand-500"
              : "bg-gray-200"
          }`}
        >
          <View
            className={`w-2 h-2 rounded-full ${isScanning ? "bg-white" : "bg-white/60"}`}
          />
          <Text className={`font-semibold ${bleReady ? "text-white" : "text-gray-400"}`}>
            {isScanning ? "Stop Scan" : "Start Scan"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Device list */}
      <FlatList
        data={devices}
        keyExtractor={(d) => d.id}
        contentContainerStyle={{ padding: 16, gap: 12 }}
        renderItem={({ item }) => (
          <DeviceListItem
            device={item}
            onFavorite={handleToggleFavorite}
            onNavigate={onNavigate}
          />
        )}
        ListEmptyComponent={
          <View className="items-center py-20">
            <Text className="text-5xl mb-4">📡</Text>
            <Text className="font-semibold text-gray-700 text-lg">No devices found</Text>
            <Text className="text-gray-400 text-sm mt-1">
              {isScanning ? "Searching for nearby devices…" : "Press Start Scan to begin"}
            </Text>
          </View>
        }
      />
    </View>
  );
}
