import type { DeviceType } from "@finder/core";

const ICONS: Record<DeviceType, { emoji: string; color: string }> = {
  iphone: { emoji: "📱", color: "text-gray-700" },
  ipad: { emoji: "⬛", color: "text-gray-600" },
  macbook: { emoji: "💻", color: "text-gray-700" },
  airtag: { emoji: "🏷️", color: "text-blue-500" },
  airpods: { emoji: "🎧", color: "text-gray-500" },
  appletv: { emoji: "📺", color: "text-gray-800" },
  homepod: { emoji: "🔊", color: "text-gray-600" },
  applewatch: { emoji: "⌚", color: "text-gray-700" },
  android: { emoji: "🤖", color: "text-green-500" },
  pixel: { emoji: "📱", color: "text-blue-400" },
  samsung: { emoji: "📱", color: "text-blue-600" },
  nest: { emoji: "🏠", color: "text-teal-500" },
  chromecast: { emoji: "📡", color: "text-yellow-500" },
  fitbit: { emoji: "💪", color: "text-green-400" },
  garmin: { emoji: "🏃", color: "text-blue-700" },
  tile: { emoji: "🔑", color: "text-indigo-500" },
  unknown: { emoji: "❓", color: "text-gray-400" },
};

interface Props {
  type: DeviceType;
  size?: "sm" | "md" | "lg";
}

export function DeviceTypeIcon({ type, size = "md" }: Props) {
  const { emoji, color } = ICONS[type] ?? ICONS.unknown;
  const sizeClass = size === "sm" ? "text-xl" : size === "lg" ? "text-4xl" : "text-2xl";
  return (
    <span className={`${sizeClass} ${color} select-none`} role="img" aria-label={type}>
      {emoji}
    </span>
  );
}
