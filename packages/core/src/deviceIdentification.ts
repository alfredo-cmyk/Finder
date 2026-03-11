import type { DeviceModel, DeviceType } from "./types";

// ─── Apple Model Number → Human-Readable ─────────────────────────────────────
// Source: https://www.theiphonewiki.com/wiki/Models

const APPLE_MODEL_MAP: Record<string, string> = {
  // iPhones
  "iPhone15,4": "iPhone 15",
  "iPhone15,5": "iPhone 15 Plus",
  "iPhone16,1": "iPhone 15 Pro",
  "iPhone16,2": "iPhone 15 Pro Max",
  "iPhone14,4": "iPhone 13 mini",
  "iPhone14,5": "iPhone 13",
  "iPhone14,2": "iPhone 13 Pro",
  "iPhone14,3": "iPhone 13 Pro Max",
  "iPhone13,1": "iPhone 12 mini",
  "iPhone13,2": "iPhone 12",
  "iPhone13,3": "iPhone 12 Pro",
  "iPhone13,4": "iPhone 12 Pro Max",
  "iPhone12,8": "iPhone SE (2nd gen)",
  "iPhone12,1": "iPhone 11",
  "iPhone12,3": "iPhone 11 Pro",
  "iPhone12,5": "iPhone 11 Pro Max",
  "iPhone11,8": "iPhone XR",
  "iPhone11,2": "iPhone XS",
  "iPhone11,4": "iPhone XS Max",
  // iPads
  "iPad13,18": "iPad (10th gen)",
  "iPad13,1": "iPad Air (4th gen)",
  "iPad14,1": "iPad mini (6th gen)",
  "iPad13,8": "iPad Pro 12.9\" (5th gen)",
  // Apple Watch
  "Watch6,9": "Apple Watch Series 9 (41mm)",
  "Watch6,10": "Apple Watch Series 9 (45mm)",
  "Watch7,1": "Apple Watch Ultra 2",
  // AirPods
  "AirPods1,1": "AirPods (1st gen)",
  "AirPods1,2": "AirPods (2nd gen)",
  "AirPods1,3": "AirPods (3rd gen)",
  "AirPodsPro1,1": "AirPods Pro",
  "AirPodsPro1,2": "AirPods Pro (2nd gen)",
  "AirPodsMax1,1": "AirPods Max",
  // Mac
  "Mac14,2": "MacBook Air (M2)",
  "Mac14,7": "MacBook Pro 13\" (M2)",
  "Mac15,3": "MacBook Pro 14\" (M3)",
  "Mac15,6": "MacBook Pro 16\" (M3)",
};

// ─── Bluetooth Manufacturer IDs ───────────────────────────────────────────────
// Source: https://www.bluetooth.com/specifications/assigned-numbers/company-identifiers/

const MANUFACTURER_ID: Record<number, string> = {
  0x004c: "Apple",
  0x00e0: "Google",
  0x0087: "Garmin",
  0x0157: "Fitbit",
  0x0059: "Nordic Semiconductor",
  0x045e: "Microsoft",
  0x0499: "Ruuvi Innovations",
  0x0006: "Microsoft",
  0x0310: "Tile",
};

// Apple manufacturer data sub-type identifiers (byte index 2 in the data)
const APPLE_SUBTYPE: Record<number, DeviceType> = {
  0x12: "airtag",      // AirTag (FindMy)
  0x19: "airtag",      // FindMy item (3rd party)
  0x0f: "iphone",      // Proximity Pair / iPhone nearby
  0x05: "airpods",     // AirPods
  0x07: "airpods",     // AirPods Pro
  0x0e: "airpods",     // AirPods Max
  0x08: "appletv",     // Apple TV / HomePod
  0x0b: "applewatch",  // Apple Watch
  0x06: "homepod",     // HomePod
};

// ─── Bluetooth Service UUIDs ──────────────────────────────────────────────────

const SERVICE_UUID_MAP: Record<string, { type: DeviceType; label: string }> = {
  "0000fe9f-0000-1000-8000-00805f9b34fb": { type: "android", label: "Google Fast Pair" },
  "0000fd6f-0000-1000-8000-00805f9b34fb": { type: "iphone", label: "Apple Exposure Notification" },
  "0000fcd2-0000-1000-8000-00805f9b34fb": { type: "android", label: "Google Nearby" },
  "0000180a-0000-1000-8000-00805f9b34fb": { type: "unknown", label: "Device Information" },
  "0000180f-0000-1000-8000-00805f9b34fb": { type: "unknown", label: "Battery Service" },
  "7905f431-b5ce-4e99-a40f-4b1e122d00d0": { type: "airpods", label: "Apple Notification" },
  "89d3502b-0f36-433a-8ef4-c502ad55f8dc": { type: "iphone", label: "Apple MFi" },
};

// ─── Device Name Heuristics ───────────────────────────────────────────────────

const NAME_PATTERNS: Array<{ pattern: RegExp; type: DeviceType; label: string }> = [
  { pattern: /^iPhone/i, type: "iphone", label: "iPhone" },
  { pattern: /^iPad/i, type: "ipad", label: "iPad" },
  { pattern: /^MacBook/i, type: "macbook", label: "MacBook" },
  { pattern: /^AirTag/i, type: "airtag", label: "AirTag" },
  { pattern: /^AirPods/i, type: "airpods", label: "AirPods" },
  { pattern: /^Apple TV/i, type: "appletv", label: "Apple TV" },
  { pattern: /^HomePod/i, type: "homepod", label: "HomePod" },
  { pattern: /^Apple Watch/i, type: "applewatch", label: "Apple Watch" },
  { pattern: /Galaxy|Samsung/i, type: "samsung", label: "Samsung Galaxy" },
  { pattern: /Pixel/i, type: "pixel", label: "Google Pixel" },
  { pattern: /Nest|Google Home/i, type: "nest", label: "Nest/Google Home" },
  { pattern: /Chromecast/i, type: "chromecast", label: "Chromecast" },
  { pattern: /Fitbit/i, type: "fitbit", label: "Fitbit" },
  { pattern: /Garmin/i, type: "garmin", label: "Garmin" },
  { pattern: /Tile/i, type: "tile", label: "Tile" },
];

// ─── Main Identification Function ─────────────────────────────────────────────

export interface IdentificationInput {
  name: string | null;
  /** Map from company ID (number) to DataView of manufacturer-specific data */
  manufacturerData?: Map<number, DataView> | null;
  /** Array of service UUID strings */
  serviceUuids?: string[] | null;
  /** GATT Device Information Service data (requires connection) */
  gattInfo?: {
    modelNumber?: string | null;
    manufacturerName?: string | null;
  } | null;
}

export function identifyDevice(input: IdentificationInput): DeviceModel {
  let type: DeviceType = "unknown";
  let model: string | null = null;
  let manufacturer: string | null = null;
  let confidence = 0;

  // ── Layer 1: GATT Device Information (highest confidence, requires connection)
  if (input.gattInfo?.modelNumber) {
    const modelNum = input.gattInfo.modelNumber.trim();
    const mapped = APPLE_MODEL_MAP[modelNum];
    if (mapped) {
      model = mapped;
      manufacturer = "Apple Inc.";
      type = inferTypeFromModelName(mapped);
      confidence = 0.95;
    }
  }
  if (input.gattInfo?.manufacturerName && !manufacturer) {
    manufacturer = input.gattInfo.manufacturerName;
  }

  if (confidence >= 0.9) {
    return { type, model, manufacturer, confidence };
  }

  // ── Layer 2: Manufacturer-specific data
  if (input.manufacturerData) {
    for (const [companyId, dataView] of input.manufacturerData.entries()) {
      const mfrName = MANUFACTURER_ID[companyId];

      if (companyId === 0x004c) {
        // Apple device
        manufacturer = "Apple Inc.";
        const subtype = dataView.byteLength > 0 ? dataView.getUint8(0) : -1;
        const detectedType = APPLE_SUBTYPE[subtype];
        if (detectedType) {
          type = detectedType;
          confidence = 0.85;
        } else {
          type = "iphone"; // default Apple assumption
          confidence = 0.5;
        }
      } else if (companyId === 0x00e0) {
        manufacturer = "Google";
        type = "android";
        confidence = 0.75;
      } else if (companyId === 0x0310) {
        manufacturer = "Tile Inc.";
        type = "tile";
        confidence = 0.9;
      } else if (companyId === 0x0087) {
        manufacturer = "Garmin";
        type = "garmin";
        confidence = 0.9;
      } else if (companyId === 0x0157) {
        manufacturer = "Fitbit";
        type = "fitbit";
        confidence = 0.9;
      } else if (mfrName) {
        manufacturer = mfrName;
        confidence = Math.max(confidence, 0.4);
      }
    }
  }

  if (confidence >= 0.8) {
    return { type, model, manufacturer, confidence };
  }

  // ── Layer 3: Service UUIDs
  if (input.serviceUuids) {
    for (const uuid of input.serviceUuids) {
      const match = SERVICE_UUID_MAP[uuid.toLowerCase()];
      if (match && match.type !== "unknown") {
        type = match.type;
        confidence = Math.max(confidence, 0.7);
        break;
      }
    }
  }

  if (confidence >= 0.6) {
    return { type, model, manufacturer, confidence };
  }

  // ── Layer 4: Device name heuristics (lowest confidence)
  if (input.name) {
    for (const { pattern, type: t } of NAME_PATTERNS) {
      if (pattern.test(input.name)) {
        type = t;
        model = input.name;
        confidence = Math.max(confidence, 0.5);
        break;
      }
    }
  }

  return { type, model, manufacturer, confidence };
}

function inferTypeFromModelName(modelName: string): DeviceType {
  if (modelName.startsWith("iPhone")) return "iphone";
  if (modelName.startsWith("iPad")) return "ipad";
  if (modelName.startsWith("MacBook")) return "macbook";
  if (modelName.startsWith("AirTag")) return "airtag";
  if (modelName.startsWith("AirPods")) return "airpods";
  if (modelName.startsWith("Apple TV")) return "appletv";
  if (modelName.startsWith("HomePod")) return "homepod";
  if (modelName.startsWith("Apple Watch")) return "applewatch";
  return "unknown";
}

/**
 * Returns a display-friendly label for the device.
 * Prefers GATT model > custom name > Bluetooth name > type label.
 */
export function getDeviceDisplayName(
  deviceModel: DeviceModel,
  bluetoothName: string | null,
  customName?: string | null
): string {
  if (customName) return customName;
  if (deviceModel.model) return deviceModel.model;
  if (bluetoothName) return bluetoothName;
  return getTypeLabel(deviceModel.type);
}

export function getTypeLabel(type: DeviceType): string {
  const labels: Record<DeviceType, string> = {
    iphone: "iPhone",
    ipad: "iPad",
    macbook: "MacBook",
    airtag: "AirTag",
    airpods: "AirPods",
    appletv: "Apple TV",
    homepod: "HomePod",
    applewatch: "Apple Watch",
    android: "Android Phone",
    pixel: "Google Pixel",
    samsung: "Samsung Galaxy",
    nest: "Nest / Google Home",
    chromecast: "Chromecast",
    fitbit: "Fitbit",
    garmin: "Garmin",
    tile: "Tile",
    unknown: "Unknown Device",
  };
  return labels[type] ?? "Unknown Device";
}
