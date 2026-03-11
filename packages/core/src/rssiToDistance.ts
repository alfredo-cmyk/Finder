import type { CalibrationModel } from "./types";

/**
 * Convert RSSI to estimated distance in meters using the log-distance path-loss model.
 *
 * Formula: distance = 10 ^ ((txPower - rssi) / (10 * n))
 *  - txPower: measured RSSI at 1 meter (typically -59 dBm for BLE)
 *  - n: path-loss exponent (2.0 free space, 3.0 indoor, up to 4.0 heavy obstruction)
 *
 * @param rssi - Current RSSI reading in dBm
 * @param calibration - Learned calibration model for this device type (optional)
 * @param baseTxPower - Default TxPower in dBm at 1m (device-class default)
 */
export function rssiToDistance(
  rssi: number,
  calibration: CalibrationModel | null = null,
  baseTxPower = -59
): number {
  if (rssi === 0) return -1;

  const txPower = baseTxPower + (calibration?.txPowerAdj ?? 0);
  const n = calibration?.pathLossN ?? 2.0;

  return Math.pow(10, (txPower - rssi) / (10 * n));
}

/**
 * Smooth RSSI over a rolling window using a weighted average.
 * More recent readings get higher weight.
 */
export function smoothRssi(history: number[]): number {
  if (history.length === 0) return -100;
  const weights = history.map((_, i) => i + 1);
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const weighted = history.reduce((sum, rssi, i) => sum + rssi * weights[i], 0);
  return weighted / totalWeight;
}

/**
 * Returns a 0–100 signal strength percentage from RSSI.
 * RSSI typically ranges from -30 (excellent) to -100 (unusable).
 */
export function rssiToSignalStrength(rssi: number): number {
  const min = -100;
  const max = -30;
  return Math.max(0, Math.min(100, ((rssi - min) / (max - min)) * 100));
}

/**
 * Classify proximity zone from estimated distance.
 */
export type ProximityZone = "immediate" | "near" | "far" | "unknown";

export function getProximityZone(distanceMeters: number): ProximityZone {
  if (distanceMeters < 0) return "unknown";
  if (distanceMeters <= 1) return "immediate";
  if (distanceMeters <= 5) return "near";
  return "far";
}

/**
 * Determine if a device is "in range" for display (within ~10m).
 * This corresponds to roughly RSSI >= -75 dBm in free space.
 */
export function isInRange(rssi: number): boolean {
  return rssi > -80;
}

/**
 * Base TxPower defaults by device type (dBm at 1m).
 * Used when no calibration data is available.
 */
export const DEFAULT_TX_POWER: Record<string, number> = {
  iphone: -59,
  ipad: -59,
  macbook: -59,
  airtag: -66,
  airpods: -66,
  appletv: -59,
  homepod: -59,
  applewatch: -66,
  android: -59,
  pixel: -59,
  samsung: -59,
  nest: -66,
  chromecast: -59,
  fitbit: -66,
  garmin: -66,
  tile: -70,
  unknown: -59,
};
