"use client";

import { getDeviceDisplayName, getProximityZone, type ScannedDevice } from "@finder/core";
import { DeviceTypeIcon } from "./DeviceTypeIcon";

interface Props {
  device: ScannedDevice;
  onFavorite: (device: ScannedDevice) => void;
  onNavigate: (device: ScannedDevice) => void;
  onRename?: (device: ScannedDevice, newName: string) => void;
}

function DistanceBar({ distance }: { distance: number }) {
  const zone = getProximityZone(distance);
  const pct = Math.max(0, Math.min(100, ((10 - distance) / 10) * 100));
  const color =
    zone === "immediate"
      ? "bg-green-400"
      : zone === "near"
      ? "bg-yellow-400"
      : "bg-orange-400";

  return (
    <div className="flex items-center gap-2 mt-1">
      <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-gray-500 w-12 text-right tabular-nums">
        {distance < 1 ? `${Math.round(distance * 100)} cm` : `${distance.toFixed(1)} m`}
      </span>
    </div>
  );
}

function RSSIIndicator({ rssi }: { rssi: number }) {
  const bars = rssi > -55 ? 4 : rssi > -65 ? 3 : rssi > -75 ? 2 : 1;
  return (
    <div className="flex items-end gap-0.5 h-3" title={`RSSI: ${rssi} dBm`}>
      {[1, 2, 3, 4].map((b) => (
        <div
          key={b}
          className={`w-1 rounded-sm transition-all ${
            b <= bars ? "bg-brand-500" : "bg-gray-200"
          }`}
          style={{ height: `${b * 3}px` }}
        />
      ))}
    </div>
  );
}

export function DeviceCard({ device, onFavorite, onNavigate, onRename }: Props) {
  const displayName = getDeviceDisplayName(device.deviceModel, device.name, device.customName);
  const zone = getProximityZone(device.distance);
  const canNavigate = device.distance <= 5;

  return (
    <div className="bg-white border border-gray-100 rounded-2xl p-4 shadow-sm hover:shadow-md transition-shadow">
      <div className="flex items-start gap-3">
        {/* Icon */}
        <div className="mt-0.5 shrink-0">
          <DeviceTypeIcon type={device.deviceModel.type} size="md" />
        </div>

        {/* Main info */}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="font-semibold text-gray-900 truncate">{displayName}</p>
            {device.deviceModel.confidence >= 0.8 && (
              <span className="text-xs bg-gray-100 text-gray-500 rounded-full px-1.5 py-0.5 shrink-0">
                {device.deviceModel.manufacturer ?? device.deviceModel.type}
              </span>
            )}
          </div>

          {device.deviceModel.model && device.deviceModel.model !== displayName && (
            <p className="text-xs text-gray-400 truncate">{device.deviceModel.model}</p>
          )}

          <DistanceBar distance={device.distance} />

          <div className="flex items-center gap-3 mt-1.5">
            <RSSIIndicator rssi={device.rssi} />
            <span className="text-xs text-gray-400">{device.rssi} dBm</span>
            {zone === "immediate" && (
              <span className="text-xs font-medium text-green-600 animate-pulse">Very close!</span>
            )}
          </div>
        </div>

        {/* Action buttons */}
        <div className="flex flex-col items-end gap-2 shrink-0">
          <button
            onClick={() => onFavorite(device)}
            className={`text-xl transition-transform hover:scale-110 active:scale-95 ${
              device.isFavorite ? "opacity-100" : "opacity-30 hover:opacity-60"
            }`}
            title={device.isFavorite ? "Remove from favorites" : "Add to favorites"}
          >
            ★
          </button>
          <button
            onClick={() => onNavigate(device)}
            disabled={!canNavigate}
            className={`text-xs font-medium rounded-lg px-2.5 py-1.5 transition-all ${
              canNavigate
                ? "bg-brand-500 text-white hover:bg-brand-600 active:scale-95"
                : "bg-gray-100 text-gray-300 cursor-not-allowed"
            }`}
            title={canNavigate ? "Navigate to device" : "Move closer to navigate (needs ≤5m)"}
          >
            Find →
          </button>
        </div>
      </div>
    </div>
  );
}
