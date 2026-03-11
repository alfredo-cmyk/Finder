// ─── Device Types ────────────────────────────────────────────────────────────

export type DeviceType =
  | "iphone"
  | "ipad"
  | "macbook"
  | "airtag"
  | "airpods"
  | "appletv"
  | "homepod"
  | "applewatch"
  | "android"
  | "pixel"
  | "samsung"
  | "nest"
  | "chromecast"
  | "fitbit"
  | "garmin"
  | "tile"
  | "unknown";

export interface DeviceModel {
  type: DeviceType;
  /** Human-readable specific model, e.g. "iPhone 13 mini" */
  model: string | null;
  /** Manufacturer name, e.g. "Apple Inc." */
  manufacturer: string | null;
  /** Confidence score 0–1 for the type detection */
  confidence: number;
}

// ─── Scanned Device (shared between web and mobile) ─────────────────────────

export interface ScannedDevice {
  /** Platform-provided device ID (UUID in web, MAC on Android, UUID on iOS) */
  id: string;
  /** Raw Bluetooth device name */
  name: string | null;
  /** Current RSSI in dBm */
  rssi: number;
  /** Estimated distance in meters */
  distance: number;
  /** Ring buffer of last 10 RSSI readings for trend detection */
  rssiHistory: number[];
  /** Detected device type and model info */
  deviceModel: DeviceModel;
  /** Whether this device is in the user's favorites */
  isFavorite: boolean;
  /** User-assigned name (from favorites) */
  customName?: string;
  /** Timestamp of last advertisement received */
  lastSeen: number;
}

// ─── Signal Sources ───────────────────────────────────────────────────────────

export interface SignalSources {
  /** BLE RSSI in dBm (always present when from BLE scan) */
  ble?: number;
  /** Wi-Fi RSSI in dBm (Android only) */
  wifi?: number;
  /** Audio time-of-flight distance in meters (companion app required) */
  audio?: number;
}

// ─── Feedback / Found-It ─────────────────────────────────────────────────────

export interface FindFeedback {
  deviceId: string;
  deviceType: DeviceType;
  finalRssi: number;
  estimatedDist: number;
  /** 0 means "found it" (ground truth distance = ~0m) */
  actualDist: number;
  lat?: number;
  lng?: number;
  signalSources: SignalSources;
}

// ─── Calibration ─────────────────────────────────────────────────────────────

export interface CalibrationModel {
  deviceType: DeviceType;
  /** Learned adjustment to TxPower (dBm) */
  txPowerAdj: number;
  /** Learned path-loss exponent (default 2.0, indoors ~3.0) */
  pathLossN: number;
  /** Number of feedback samples used */
  sampleCount: number;
}

// ─── Favorites ────────────────────────────────────────────────────────────────

export interface Favorite {
  id: string;
  deviceId: string;
  customName: string | null;
  deviceType: DeviceType | null;
  deviceModel: string | null;
  lastSeen: string;
  createdAt: string;
}
