"use client";

import {
  identifyDevice,
  isInRange,
  rssiToDistance,
  smoothRssi,
  type CalibrationModel,
  type DeviceType,
  type ScannedDevice,
} from "@finder/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { DeviceCard } from "./DeviceCard";
import { NavigationCompass } from "./NavigationCompass";

interface Favorite {
  deviceId: string;
  customName: string | null;
  deviceType: string | null;
  deviceModel: string | null;
}

interface Props {
  initialFavorites: Favorite[];
  userId: string;
}

export function BluetoothScanner({ initialFavorites, userId }: Props) {
  const [devices, setDevices] = useState<ScannedDevice[]>([]);
  const [favorites, setFavorites] = useState<Favorite[]>(initialFavorites);
  const [isScanning, setIsScanning] = useState(false);
  const [activeTab, setActiveTab] = useState<"nearby" | "favorites">("nearby");
  const [navigatingDevice, setNavigatingDevice] = useState<ScannedDevice | null>(null);
  const [calibration, setCalibration] = useState<CalibrationModel[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<{ deviceId: string; name: string } | null>(null);

  const scannerRef = useRef<AbortController | null>(null);
  const devicesRef = useRef<Map<string, ScannedDevice>>(new Map());

  const isWebBluetoothSupported =
    typeof navigator !== "undefined" && "bluetooth" in navigator;

  // Load calibration models on mount
  useEffect(() => {
    fetch("/api/feedback")
      .then((r) => r.json())
      .then((data) => setCalibration(data.calibration ?? []))
      .catch(() => {}); // non-critical
  }, []);

  function getCalibrationForType(type: DeviceType): CalibrationModel | null {
    return calibration.find((c) => c.deviceType === type) ?? null;
  }

  const updateDeviceRssi = useCallback(
    (id: string, name: string | null, rssi: number, manufacturerData: any, serviceUuids: string[]) => {
      setDevices((prev) => {
        const existing = prev.find((d) => d.id === id);
        const history = existing ? [...existing.rssiHistory.slice(-9), rssi] : [rssi];
        const smoothed = smoothRssi(history);

        const deviceModel = existing?.deviceModel ?? identifyDevice({ name, manufacturerData, serviceUuids });
        const cal = getCalibrationForType(deviceModel.type);
        const distance = rssiToDistance(smoothed, cal);

        if (!isInRange(smoothed)) {
          return prev.filter((d) => d.id !== id);
        }

        const fav = favorites.find((f) => f.deviceId === id);
        const updated: ScannedDevice = {
          id,
          name,
          rssi,
          distance,
          rssiHistory: history,
          deviceModel,
          isFavorite: !!fav,
          customName: fav?.customName ?? undefined,
          lastSeen: Date.now(),
        };

        const others = prev.filter((d) => d.id !== id);
        return [...others, updated].sort((a, b) => a.distance - b.distance);
      });
    },
    [favorites, calibration]
  );

  const startScan = useCallback(async () => {
    if (!isWebBluetoothSupported) return;
    setError(null);

    try {
      // Try continuous scan first (Chrome 79+ with experimental flag)
      if ("requestLEScan" in navigator.bluetooth) {
        const controller = new AbortController();
        scannerRef.current = controller;

        const scan = await (navigator.bluetooth as any).requestLEScan({
          acceptAllAdvertisements: true,
          signal: controller.signal,
        });

        navigator.addEventListener("advertisementreceived" as any, (event: any) => {
          updateDeviceRssi(
            event.device.id,
            event.device.name,
            event.rssi,
            event.manufacturerData,
            event.uuids ?? []
          );
        });

        setIsScanning(true);
      } else {
        // Fallback: requestDevice (user must select a device)
        setError("Continuous scanning requires Chrome with Bluetooth scanning enabled. You can still select a specific device.");
        const device = await navigator.bluetooth.requestDevice({
          acceptAllDevices: true,
          optionalServices: ["device_information", "battery_service"],
        });

        if (device) {
          updateDeviceRssi(device.id, device.name ?? null, -65, null, []);
          setIsScanning(true);

          // Try to connect and read GATT Device Information
          tryReadGattInfo(device).catch(() => {});
        }
      }
    } catch (err: any) {
      if (err.name !== "AbortError" && err.name !== "NotAllowedError") {
        setError(err.message ?? "Bluetooth scan failed");
      }
      setIsScanning(false);
    }
  }, [isWebBluetoothSupported, updateDeviceRssi]);

  const stopScan = useCallback(() => {
    scannerRef.current?.abort();
    scannerRef.current = null;
    setIsScanning(false);
  }, []);

  // Remove stale devices (not seen in 10s)
  useEffect(() => {
    const interval = setInterval(() => {
      const staleThreshold = Date.now() - 10000;
      setDevices((prev) => prev.filter((d) => d.lastSeen > staleThreshold));
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  async function tryReadGattInfo(device: BluetoothDevice) {
    const server = await device.gatt?.connect();
    if (!server) return;
    const service = await server.getPrimaryService("device_information");
    const modelChar = await service.getCharacteristic("model_number_string").catch(() => null);
    const mfrChar = await service.getCharacteristic("manufacturer_name_string").catch(() => null);
    const modelNumber = modelChar ? new TextDecoder().decode(await modelChar.readValue()) : null;
    const mfrName = mfrChar ? new TextDecoder().decode(await mfrChar.readValue()) : null;

    if (modelNumber || mfrName) {
      setDevices((prev) =>
        prev.map((d) => {
          if (d.id !== device.id) return d;
          const updatedModel = identifyDevice({
            name: d.name,
            manufacturerData: null,
            serviceUuids: [],
            gattInfo: { modelNumber, manufacturerName: mfrName },
          });
          return { ...d, deviceModel: updatedModel };
        })
      );
    }
    server.disconnect();
  }

  async function handleFavorite(device: ScannedDevice) {
    if (device.isFavorite) {
      // Remove
      await fetch(`/api/favorites?deviceId=${encodeURIComponent(device.id)}`, { method: "DELETE" });
      setFavorites((prev) => prev.filter((f) => f.deviceId !== device.id));
    } else {
      // Add
      const res = await fetch("/api/favorites", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: device.id,
          deviceType: device.deviceModel.type,
          deviceModel: device.deviceModel.model,
        }),
      });
      const data = await res.json();
      if (data.favorite) {
        setFavorites((prev) => [...prev, data.favorite]);
      }
    }
  }

  async function handleRename(deviceId: string, newName: string) {
    await fetch("/api/favorites", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ deviceId, customName: newName }),
    });
    setFavorites((prev) =>
      prev.map((f) => (f.deviceId === deviceId ? { ...f, customName: newName } : f))
    );
    setRenaming(null);
  }

  async function handleFoundIt() {
    if (!navigatingDevice) return;
    await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        deviceId: navigatingDevice.id,
        deviceType: navigatingDevice.deviceModel.type,
        finalRssi: navigatingDevice.rssi,
        estimatedDist: navigatingDevice.distance,
        actualDist: 0,
        signalSources: { ble: navigatingDevice.rssi },
      }),
    });
    setNavigatingDevice(null);
  }

  const favoriteDevices = devices.filter((d) => d.isFavorite);
  const displayDevices = activeTab === "favorites" ? favoriteDevices : devices;
  const favIds = new Set(favorites.map((f) => f.deviceId));
  const favOnlyList =
    activeTab === "favorites"
      ? favorites.filter((f) => !devices.find((d) => d.id === f.deviceId)).map((f) => ({
          id: f.deviceId,
          customName: f.customName,
          deviceType: f.deviceType,
          offline: true,
        }))
      : [];

  return (
    <>
      {/* Navigation compass overlay */}
      {navigatingDevice && (
        <NavigationCompass
          device={navigatingDevice}
          onFoundIt={handleFoundIt}
          onClose={() => setNavigatingDevice(null)}
        />
      )}

      {/* Rename modal */}
      {renaming && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-40 p-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-sm shadow-xl">
            <h3 className="font-semibold text-gray-900 mb-4">Rename Device</h3>
            <input
              className="w-full border border-gray-200 rounded-xl px-4 py-2.5 text-gray-900 focus:outline-none focus:ring-2 focus:ring-brand-500 mb-4"
              value={renaming.name}
              onChange={(e) => setRenaming((r) => r && { ...r, name: e.target.value })}
              onKeyDown={(e) => e.key === "Enter" && handleRename(renaming.deviceId, renaming.name)}
              autoFocus
              maxLength={64}
              placeholder="Enter a name..."
            />
            <div className="flex gap-2">
              <button
                onClick={() => setRenaming(null)}
                className="flex-1 border border-gray-200 rounded-xl py-2.5 text-gray-600 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => handleRename(renaming.deviceId, renaming.name)}
                className="flex-1 bg-brand-500 text-white rounded-xl py-2.5 font-medium hover:bg-brand-600 transition-colors"
              >
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Browser compatibility warning */}
      {!isWebBluetoothSupported && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-4">
          <p className="text-amber-800 text-sm font-medium">
            ⚠️ Web Bluetooth is not supported in this browser.
          </p>
          <p className="text-amber-700 text-xs mt-1">
            Use Chrome or Edge on desktop, or the Finder mobile app for full functionality.
          </p>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 rounded-xl p-1 mb-4">
        {(["nearby", "favorites"] as const).map((tab) => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`flex-1 py-2 rounded-lg text-sm font-medium transition-all capitalize ${
              activeTab === tab
                ? "bg-white text-gray-900 shadow-sm"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            {tab === "nearby" ? `Nearby (${devices.length})` : `Favorites (${favorites.length})`}
          </button>
        ))}
      </div>

      {/* Scan controls */}
      {activeTab === "nearby" && (
        <div className="flex items-center gap-3 mb-4">
          <button
            onClick={isScanning ? stopScan : startScan}
            disabled={!isWebBluetoothSupported}
            className={`flex items-center gap-2 rounded-xl px-5 py-2.5 font-medium text-sm transition-all active:scale-95 ${
              isScanning
                ? "bg-red-500 text-white hover:bg-red-600"
                : "bg-brand-500 text-white hover:bg-brand-600 disabled:bg-gray-200 disabled:text-gray-400"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${isScanning ? "bg-white animate-pulse" : "bg-white/60"}`}
            />
            {isScanning ? "Stop Scan" : "Start Scan"}
          </button>
          {isScanning && (
            <p className="text-sm text-gray-500 animate-pulse">Scanning for devices…</p>
          )}
        </div>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-xl p-3 mb-4 text-red-700 text-sm">
          {error}
        </div>
      )}

      {/* Device list */}
      <div className="space-y-3">
        {displayDevices.map((device) => (
          <DeviceCard
            key={device.id}
            device={device}
            onFavorite={handleFavorite}
            onNavigate={setNavigatingDevice}
            onRename={(d) =>
              setRenaming({ deviceId: d.id, name: d.customName ?? d.name ?? "" })
            }
          />
        ))}

        {/* Offline favorites */}
        {favOnlyList.map((f) => (
          <div
            key={f.id}
            className="bg-white border border-gray-100 rounded-2xl p-4 opacity-50 flex items-center gap-3"
          >
            <span className="text-2xl">📡</span>
            <div>
              <p className="font-medium text-gray-700">{f.customName ?? "Unnamed Device"}</p>
              <p className="text-xs text-gray-400">Not in range</p>
            </div>
          </div>
        ))}

        {displayDevices.length === 0 && favOnlyList.length === 0 && (
          <div className="text-center py-16 text-gray-400">
            {activeTab === "nearby" ? (
              <>
                <p className="text-4xl mb-3">📡</p>
                <p className="font-medium">No devices found</p>
                <p className="text-sm mt-1">
                  {isScanning ? "Searching…" : "Press Start Scan to begin"}
                </p>
              </>
            ) : (
              <>
                <p className="text-4xl mb-3">★</p>
                <p className="font-medium">No favorites yet</p>
                <p className="text-sm mt-1">Tap ★ on any nearby device to add it</p>
              </>
            )}
          </div>
        )}
      </div>
    </>
  );
}
