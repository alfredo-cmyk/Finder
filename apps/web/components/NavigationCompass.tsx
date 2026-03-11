"use client";

import { getDeviceDisplayName, getProximityZone, rssiToDistance, type ScannedDevice } from "@finder/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { DeviceTypeIcon } from "./DeviceTypeIcon";

interface Props {
  device: ScannedDevice;
  onFoundIt: () => void;
  onClose: () => void;
}

const HEADING_BUCKET = 10; // degrees per bucket
const NUM_BUCKETS = 360 / HEADING_BUCKET;

export function NavigationCompass({ device, onFoundIt, onClose }: Props) {
  const [compassHeading, setCompassHeading] = useState<number | null>(null);
  const [arrowAngle, setArrowAngle] = useState<number>(0);
  const [currentRssi, setCurrentRssi] = useState(device.rssi);
  const [rssiTrend, setRssiTrend] = useState<"warmer" | "colder" | "same">("same");
  const [orientationPermission, setOrientationPermission] = useState<"unknown" | "granted" | "denied">("unknown");
  const headingRSSI = useRef<Record<number, number[]>>({});
  const lastRssi = useRef(device.rssi);

  const displayName = getDeviceDisplayName(device.deviceModel, device.name, device.customName);
  const distance = rssiToDistance(currentRssi);
  const zone = getProximityZone(distance);

  // Request device orientation permission (iOS 13+ requires explicit permission)
  const requestOrientationPermission = useCallback(async () => {
    if (typeof DeviceOrientationEvent === "undefined") {
      setOrientationPermission("denied");
      return;
    }
    // @ts-ignore — requestPermission exists on iOS 13+
    if (typeof DeviceOrientationEvent.requestPermission === "function") {
      try {
        // @ts-ignore
        const result = await DeviceOrientationEvent.requestPermission();
        setOrientationPermission(result === "granted" ? "granted" : "denied");
      } catch {
        setOrientationPermission("denied");
      }
    } else {
      setOrientationPermission("granted");
    }
  }, []);

  // Listen to device orientation (compass)
  useEffect(() => {
    if (orientationPermission !== "granted") return;

    function handleOrientation(e: DeviceOrientationEvent) {
      // webkitCompassHeading is available on iOS, alpha on Android (needs correction)
      const heading =
        (e as any).webkitCompassHeading ??
        (e.alpha !== null ? (360 - e.alpha) % 360 : null);

      if (heading === null) return;
      setCompassHeading(heading);

      // Store current RSSI in heading bucket
      const bucket = Math.floor(heading / HEADING_BUCKET) * HEADING_BUCKET;
      if (!headingRSSI.current[bucket]) headingRSSI.current[bucket] = [];
      headingRSSI.current[bucket].push(currentRssi);
      // Keep only last 5 readings per bucket
      if (headingRSSI.current[bucket].length > 5) {
        headingRSSI.current[bucket].shift();
      }

      // Find heading with strongest average RSSI
      let bestHeading = 0;
      let bestRssi = -Infinity;
      for (const [h, readings] of Object.entries(headingRSSI.current)) {
        if (readings.length === 0) continue;
        const avg = readings.reduce((a, b) => a + b, 0) / readings.length;
        if (avg > bestRssi) {
          bestRssi = avg;
          bestHeading = Number(h);
        }
      }

      // Arrow should point toward bestHeading, relative to current heading
      const relativeAngle = ((bestHeading - heading) + 360) % 360;
      setArrowAngle(relativeAngle);
    }

    window.addEventListener("deviceorientationabsolute", handleOrientation as any, true);
    window.addEventListener("deviceorientation", handleOrientation as any, true);
    return () => {
      window.removeEventListener("deviceorientationabsolute", handleOrientation as any, true);
      window.removeEventListener("deviceorientation", handleOrientation as any, true);
    };
  }, [orientationPermission, currentRssi]);

  // Simulate RSSI updates (in real usage this comes from the scanner via props/context)
  useEffect(() => {
    const interval = setInterval(() => {
      // In production, device.rssi is live from the scanner; use it directly
      const newRssi = device.rssi;
      const diff = newRssi - lastRssi.current;
      setRssiTrend(diff > 2 ? "warmer" : diff < -2 ? "colder" : "same");
      lastRssi.current = newRssi;
      setCurrentRssi(newRssi);
    }, 500);
    return () => clearInterval(interval);
  }, [device.rssi]);

  const proximityRingSize = zone === "immediate" ? 80 : zone === "near" ? 120 : 160;
  const proximityColor =
    zone === "immediate" ? "#22c55e" : zone === "near" ? "#eab308" : "#f97316";

  return (
    <div className="fixed inset-0 bg-gray-950 flex flex-col items-center justify-between z-50 p-6">
      {/* Header */}
      <div className="w-full flex items-center justify-between pt-safe">
        <button
          onClick={onClose}
          className="text-gray-400 hover:text-white transition-colors p-2"
        >
          ✕ Close
        </button>
        <div className="text-center">
          <p className="text-white font-semibold text-lg">{displayName}</p>
          <p className="text-gray-400 text-sm">
            {distance < 1
              ? `${Math.round(distance * 100)} cm away`
              : `${distance.toFixed(1)} m away`}
          </p>
        </div>
        <DeviceTypeIcon type={device.deviceModel.type} size="md" />
      </div>

      {/* Compass / Arrow area */}
      <div className="flex-1 flex flex-col items-center justify-center gap-8">
        {orientationPermission === "unknown" && (
          <button
            onClick={requestOrientationPermission}
            className="bg-brand-500 text-white rounded-2xl px-6 py-3 font-semibold hover:bg-brand-600 transition-colors"
          >
            Enable Compass
          </button>
        )}

        {orientationPermission === "denied" && (
          <p className="text-gray-400 text-center max-w-xs">
            Compass not available. Rotate slowly in a circle — watch the signal strength below to find the direction.
          </p>
        )}

        {(orientationPermission === "granted" || orientationPermission === "denied") && (
          <>
            {/* Proximity ring */}
            <div className="relative flex items-center justify-center">
              {/* Outer pulsing ring */}
              <div
                className="absolute rounded-full animate-ping opacity-20"
                style={{
                  width: proximityRingSize * 1.5,
                  height: proximityRingSize * 1.5,
                  backgroundColor: proximityColor,
                }}
              />
              {/* Middle ring */}
              <div
                className="absolute rounded-full opacity-30"
                style={{
                  width: proximityRingSize * 1.2,
                  height: proximityRingSize * 1.2,
                  backgroundColor: proximityColor,
                }}
              />
              {/* Main ring */}
              <div
                className="rounded-full flex items-center justify-center transition-all duration-500"
                style={{
                  width: proximityRingSize,
                  height: proximityRingSize,
                  backgroundColor: proximityColor,
                }}
              >
                {/* Arrow SVG — rotates toward strongest signal direction */}
                {orientationPermission === "granted" ? (
                  <svg
                    viewBox="0 0 24 24"
                    className="w-12 h-12 text-white transition-transform duration-300"
                    style={{ transform: `rotate(${arrowAngle}deg)` }}
                    fill="currentColor"
                  >
                    <path d="M12 2L8 10h3v10h2V10h3L12 2z" />
                  </svg>
                ) : (
                  <span className="text-3xl">📶</span>
                )}
              </div>
            </div>

            {/* Signal trend */}
            <div className="text-center">
              <p
                className={`text-2xl font-bold transition-colors ${
                  rssiTrend === "warmer"
                    ? "text-green-400"
                    : rssiTrend === "colder"
                    ? "text-blue-400"
                    : "text-gray-400"
                }`}
              >
                {rssiTrend === "warmer" ? "Getting Warmer 🔥" : rssiTrend === "colder" ? "Getting Colder ❄️" : "Signal Stable"}
              </p>
              <p className="text-gray-500 text-sm mt-1">
                RSSI: {currentRssi} dBm
                {compassHeading !== null && ` · Heading: ${Math.round(compassHeading)}°`}
              </p>
            </div>

            {/* Instruction */}
            <p className="text-gray-500 text-sm text-center max-w-xs">
              {orientationPermission === "granted"
                ? "Rotate slowly — the arrow points toward the strongest signal direction"
                : "Move around to see 'warmer' / 'colder' signal strength changes"}
            </p>
          </>
        )}
      </div>

      {/* Found It button */}
      <div className="w-full pb-safe">
        <button
          onClick={onFoundIt}
          className="w-full bg-green-500 hover:bg-green-400 active:bg-green-600 text-white font-bold rounded-2xl py-4 text-lg transition-colors shadow-lg"
        >
          Found It! ✓
        </button>
        <p className="text-gray-600 text-xs text-center mt-2">
          Press when you've located the device to help Finder improve
        </p>
      </div>
    </div>
  );
}
