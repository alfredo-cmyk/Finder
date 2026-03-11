import {
  getDeviceDisplayName,
  getProximityZone,
  type ScannedDevice,
} from "@finder/core";
import { Text, TouchableOpacity, View } from "react-native";

interface Props {
  device: ScannedDevice;
  onFavorite: (device: ScannedDevice) => void;
  onNavigate: (device: ScannedDevice) => void;
}

const TYPE_EMOJI: Record<string, string> = {
  iphone: "📱",
  ipad: "⬛",
  macbook: "💻",
  airtag: "🏷️",
  airpods: "🎧",
  appletv: "📺",
  homepod: "🔊",
  applewatch: "⌚",
  android: "🤖",
  pixel: "📱",
  samsung: "📱",
  nest: "🏠",
  chromecast: "📡",
  fitbit: "💪",
  garmin: "🏃",
  tile: "🔑",
  unknown: "❓",
};

export function DeviceListItem({ device, onFavorite, onNavigate }: Props) {
  const displayName = getDeviceDisplayName(device.deviceModel, device.name, device.customName);
  const zone = getProximityZone(device.distance);
  const canNavigate = device.distance <= 5;
  const bars = device.rssi > -55 ? 4 : device.rssi > -65 ? 3 : device.rssi > -75 ? 2 : 1;

  const zoneColor =
    zone === "immediate" ? "#22c55e" : zone === "near" ? "#eab308" : "#f97316";
  const fillPct = Math.max(0, Math.min(100, ((10 - device.distance) / 10) * 100));

  return (
    <View className="bg-white rounded-2xl p-4 shadow-sm flex-row items-start gap-3">
      {/* Icon */}
      <Text className="text-2xl mt-0.5">{TYPE_EMOJI[device.deviceModel.type] ?? "❓"}</Text>

      {/* Info */}
      <View className="flex-1">
        <View className="flex-row items-center gap-2">
          <Text className="font-semibold text-gray-900 flex-1" numberOfLines={1}>
            {displayName}
          </Text>
          {device.deviceModel.confidence >= 0.8 && device.deviceModel.manufacturer && (
            <View className="bg-gray-100 rounded-full px-2 py-0.5">
              <Text className="text-xs text-gray-500">{device.deviceModel.manufacturer}</Text>
            </View>
          )}
        </View>

        {device.deviceModel.model && device.deviceModel.model !== displayName && (
          <Text className="text-xs text-gray-400">{device.deviceModel.model}</Text>
        )}

        {/* Distance bar */}
        <View className="flex-row items-center gap-2 mt-2">
          <View className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <View
              style={{ width: `${fillPct}%`, backgroundColor: zoneColor }}
              className="h-full rounded-full"
            />
          </View>
          <Text className="text-xs text-gray-500 w-12 text-right">
            {device.distance < 1
              ? `${Math.round(device.distance * 100)}cm`
              : `${device.distance.toFixed(1)}m`}
          </Text>
        </View>

        {/* RSSI signal bars */}
        <View className="flex-row items-end gap-0.5 mt-1" style={{ height: 12 }}>
          {[1, 2, 3, 4].map((b) => (
            <View
              key={b}
              style={{
                width: 4,
                height: b * 3,
                borderRadius: 2,
                backgroundColor: b <= bars ? "#0ea5e9" : "#e5e7eb",
              }}
            />
          ))}
          <Text className="text-xs text-gray-400 ml-2">{device.rssi} dBm</Text>
          {zone === "immediate" && (
            <Text className="text-xs text-green-600 font-medium ml-1">Very close!</Text>
          )}
        </View>
      </View>

      {/* Actions */}
      <View className="items-end gap-2">
        <TouchableOpacity
          onPress={() => onFavorite(device)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        >
          <Text
            style={{
              fontSize: 22,
              opacity: device.isFavorite ? 1 : 0.3,
            }}
          >
            ★
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => canNavigate && onNavigate(device)}
          disabled={!canNavigate}
          className={`rounded-xl px-3 py-1.5 ${canNavigate ? "bg-brand-500" : "bg-gray-100"}`}
        >
          <Text
            className={`text-xs font-medium ${canNavigate ? "text-white" : "text-gray-300"}`}
          >
            Find →
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
