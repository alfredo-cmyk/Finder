import {
  getDeviceDisplayName,
  getProximityZone,
  rssiToDistance,
  type ScannedDevice,
} from "@finder/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Animated, Easing, Text, TouchableOpacity, View } from "react-native";
import { submitFeedback } from "@/lib/api";
import { useAudioRanging } from "@/hooks/useAudioRanging";
import { useCompass } from "@/hooks/useCompass";
import { useSignalFusion } from "@/hooks/useSignalFusion";

interface Props {
  device: ScannedDevice;
  onFoundIt: () => void;
  onClose: () => void;
}

const HEADING_BUCKET = 10;

export function NavigateScreen({ device, onFoundIt, onClose }: Props) {
  const { heading, available: compassAvailable } = useCompass();
  const { distance: audioDistance } = useAudioRanging();
  const { fusedDistance } = useSignalFusion({
    bleRssi: device.rssi,
    audioDistance,
    deviceType: device.deviceModel.type,
    calibration: null,
  });

  const [arrowAngle, setArrowAngle] = useState(0);
  const [rssiTrend, setRssiTrend] = useState<"warmer" | "colder" | "same">("same");
  const lastRssi = useRef(device.rssi);
  const headingRSSI = useRef<Record<number, number[]>>({});
  const arrowAnim = useRef(new Animated.Value(0)).current;

  const displayName = getDeviceDisplayName(device.deviceModel, device.name, device.customName);
  const distance = fusedDistance ?? rssiToDistance(device.rssi);
  const zone = getProximityZone(distance);

  // Update RSSI trend
  useEffect(() => {
    const diff = device.rssi - lastRssi.current;
    setRssiTrend(diff > 2 ? "warmer" : diff < -2 ? "colder" : "same");
    lastRssi.current = device.rssi;
  }, [device.rssi]);

  // Compass-based arrow direction
  useEffect(() => {
    if (heading === null || !compassAvailable) return;

    const bucket = Math.floor(heading / HEADING_BUCKET) * HEADING_BUCKET;
    if (!headingRSSI.current[bucket]) headingRSSI.current[bucket] = [];
    headingRSSI.current[bucket].push(device.rssi);
    if (headingRSSI.current[bucket].length > 5) headingRSSI.current[bucket].shift();

    let bestHeading = 0;
    let bestRssi = -Infinity;
    for (const [h, readings] of Object.entries(headingRSSI.current)) {
      if (!readings.length) continue;
      const avg = readings.reduce((a, b) => a + b, 0) / readings.length;
      if (avg > bestRssi) {
        bestRssi = avg;
        bestHeading = Number(h);
      }
    }

    const targetAngle = ((bestHeading - heading) + 360) % 360;
    setArrowAngle(targetAngle);

    Animated.spring(arrowAnim, {
      toValue: targetAngle,
      useNativeDriver: true,
      friction: 8,
    }).start();
  }, [heading, device.rssi]);

  const arrowRotation = arrowAnim.interpolate({
    inputRange: [0, 360],
    outputRange: ["0deg", "360deg"],
  });

  const ringSize = zone === "immediate" ? 120 : zone === "near" ? 160 : 200;
  const ringColor = zone === "immediate" ? "#22c55e" : zone === "near" ? "#eab308" : "#f97316";

  const handleFoundIt = useCallback(async () => {
    try {
      await submitFeedback({
        deviceId: device.id,
        deviceType: device.deviceModel.type,
        finalRssi: device.rssi,
        estimatedDist: distance,
        actualDist: 0,
        signalSources: { ble: device.rssi, audio: audioDistance ?? undefined },
      });
    } catch {
      // Non-critical, don't block the user
    }
    onFoundIt();
  }, [device, distance, audioDistance, onFoundIt]);

  return (
    <View className="flex-1 bg-gray-950 items-center">
      {/* Header */}
      <View className="w-full flex-row items-center justify-between px-4 pt-12 pb-4">
        <TouchableOpacity onPress={onClose} className="p-2">
          <Text className="text-gray-400 text-base">✕ Close</Text>
        </TouchableOpacity>
        <View className="items-center">
          <Text className="text-white font-semibold text-lg">{displayName}</Text>
          <Text className="text-gray-400 text-sm">
            {distance < 1
              ? `${Math.round(distance * 100)} cm away`
              : `${distance.toFixed(1)} m away`}
          </Text>
        </View>
        <Text className="text-2xl">
          {device.deviceModel.type === "iphone" ? "📱" : "📡"}
        </Text>
      </View>

      {/* Compass area */}
      <View className="flex-1 items-center justify-center">
        {/* Pulsing proximity ring */}
        <View className="relative items-center justify-center">
          {/* Outer glow */}
          <View
            style={{
              position: "absolute",
              width: ringSize * 1.5,
              height: ringSize * 1.5,
              borderRadius: ringSize * 0.75,
              backgroundColor: ringColor,
              opacity: 0.1,
            }}
          />
          {/* Middle ring */}
          <View
            style={{
              position: "absolute",
              width: ringSize * 1.2,
              height: ringSize * 1.2,
              borderRadius: ringSize * 0.6,
              backgroundColor: ringColor,
              opacity: 0.2,
            }}
          />
          {/* Main ring with arrow */}
          <View
            style={{
              width: ringSize,
              height: ringSize,
              borderRadius: ringSize / 2,
              backgroundColor: ringColor,
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            {compassAvailable ? (
              <Animated.Text
                style={{
                  fontSize: 48,
                  transform: [{ rotate: arrowRotation }],
                }}
              >
                ↑
              </Animated.Text>
            ) : (
              <Text style={{ fontSize: 48 }}>📶</Text>
            )}
          </View>
        </View>

        {/* Signal trend */}
        <View className="mt-8 items-center">
          <Text
            className={`text-2xl font-bold ${
              rssiTrend === "warmer"
                ? "text-green-400"
                : rssiTrend === "colder"
                ? "text-blue-400"
                : "text-gray-400"
            }`}
          >
            {rssiTrend === "warmer"
              ? "Getting Warmer 🔥"
              : rssiTrend === "colder"
              ? "Getting Colder ❄️"
              : "Signal Stable"}
          </Text>
          <Text className="text-gray-500 text-sm mt-1">
            {device.rssi} dBm
            {heading !== null ? `  ·  ${Math.round(heading)}°` : ""}
            {audioDistance ? `  ·  Audio: ${audioDistance.toFixed(1)}m` : ""}
          </Text>
        </View>

        {!compassAvailable && (
          <Text className="text-gray-600 text-sm text-center px-8 mt-4">
            Compass not available — move around to see warmer/colder signal changes
          </Text>
        )}
      </View>

      {/* Found It button */}
      <View className="w-full px-6 pb-8">
        <TouchableOpacity
          onPress={handleFoundIt}
          className="w-full bg-green-500 rounded-2xl py-5 items-center"
          activeOpacity={0.8}
        >
          <Text className="text-white font-bold text-xl">Found It! ✓</Text>
        </TouchableOpacity>
        <Text className="text-gray-600 text-xs text-center mt-2">
          Press when located to help Finder improve accuracy
        </Text>
      </View>
    </View>
  );
}
