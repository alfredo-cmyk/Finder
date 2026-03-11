/**
 * Signal Fusion — combines BLE RSSI, Wi-Fi RSSI, and audio ranging
 * into a single best-estimate distance value.
 *
 * Weights: audio (if available) > BLE (primary) > Wi-Fi (weakest)
 */

import { rssiToDistance, type CalibrationModel, type DeviceType } from "@finder/core";
import { useMemo } from "react";

interface FusionInputs {
  bleRssi: number | null;
  wifiRssi?: number | null;
  audioDistance?: number | null;
  deviceType: DeviceType;
  calibration: CalibrationModel | null;
}

export function useSignalFusion({
  bleRssi,
  wifiRssi,
  audioDistance,
  deviceType,
  calibration,
}: FusionInputs) {
  const fusedDistance = useMemo(() => {
    const estimates: Array<{ value: number; weight: number }> = [];

    if (audioDistance !== null && audioDistance !== undefined) {
      estimates.push({ value: audioDistance, weight: 0.7 });
    }

    if (bleRssi !== null && bleRssi !== undefined) {
      const bleDist = rssiToDistance(bleRssi, calibration);
      estimates.push({ value: bleDist, weight: 0.5 });
    }

    if (wifiRssi !== null && wifiRssi !== undefined) {
      // Wi-Fi path loss: similar formula but typically 2.4GHz/5GHz
      // For now treat similarly to BLE
      const wifiDist = rssiToDistance(wifiRssi, null, -40);
      estimates.push({ value: wifiDist, weight: 0.2 });
    }

    if (estimates.length === 0) return null;

    const totalWeight = estimates.reduce((s, e) => s + e.weight, 0);
    const weightedSum = estimates.reduce((s, e) => s + e.value * e.weight, 0);
    return weightedSum / totalWeight;
  }, [bleRssi, wifiRssi, audioDistance, calibration]);

  return { fusedDistance };
}
