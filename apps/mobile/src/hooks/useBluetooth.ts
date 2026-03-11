import {
  identifyDevice,
  isInRange,
  rssiToDistance,
  smoothRssi,
  type CalibrationModel,
  type ScannedDevice,
} from "@finder/core";
import { useCallback, useEffect, useRef, useState } from "react";
import { BleManager, Device, State } from "react-native-ble-plx";

const manager = new BleManager();

export function useBluetooth(calibration: CalibrationModel[] = []) {
  const [devices, setDevices] = useState<ScannedDevice[]>([]);
  const [isScanning, setIsScanning] = useState(false);
  const [bleState, setBleState] = useState<State>(State.Unknown);
  const rssiHistories = useRef<Map<string, number[]>>(new Map());
  const scanSub = useRef<ReturnType<BleManager["startDeviceScan"]> | null>(null);

  useEffect(() => {
    const sub = manager.onStateChange((state) => {
      setBleState(state);
    }, true);
    return () => sub.remove();
  }, []);

  function getCalibrationForType(type: string): CalibrationModel | null {
    return calibration.find((c) => c.deviceType === type) ?? null;
  }

  const processDevice = useCallback(
    (device: Device) => {
      if (!device.rssi) return;
      const rssi = device.rssi;

      const history = rssiHistories.current.get(device.id) ?? [];
      const newHistory = [...history.slice(-9), rssi];
      rssiHistories.current.set(device.id, newHistory);
      const smoothed = smoothRssi(newHistory);

      if (!isInRange(smoothed)) return;

      const deviceModel = identifyDevice({
        name: device.name ?? null,
        manufacturerData: device.manufacturerData
          ? parseManufacturerData(device.manufacturerData)
          : null,
        serviceUuids: device.serviceUUIDs ?? [],
      });

      const cal = getCalibrationForType(deviceModel.type);
      const distance = rssiToDistance(smoothed, cal);

      setDevices((prev) => {
        const others = prev.filter((d) => d.id !== device.id);
        const existing = prev.find((d) => d.id === device.id);
        const updated: ScannedDevice = {
          id: device.id,
          name: device.name ?? null,
          rssi,
          distance,
          rssiHistory: newHistory,
          deviceModel,
          isFavorite: existing?.isFavorite ?? false,
          customName: existing?.customName,
          lastSeen: Date.now(),
        };
        return [...others, updated].sort((a, b) => a.distance - b.distance);
      });
    },
    [calibration]
  );

  const startScan = useCallback(() => {
    if (bleState !== State.PoweredOn) return;
    setIsScanning(true);

    manager.startDeviceScan(
      null,
      { allowDuplicates: true, scanMode: 2 /* SCAN_MODE_LOW_LATENCY */ },
      (error, device) => {
        if (error) {
          console.warn("[BLE] Scan error:", error);
          setIsScanning(false);
          return;
        }
        if (device) processDevice(device);
      }
    );
  }, [bleState, processDevice]);

  const stopScan = useCallback(() => {
    manager.stopDeviceScan();
    setIsScanning(false);
  }, []);

  // Auto-remove stale devices (not seen in 10s)
  useEffect(() => {
    const interval = setInterval(() => {
      const staleThreshold = Date.now() - 10000;
      setDevices((prev) => prev.filter((d) => d.lastSeen > staleThreshold));
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const updateFavoriteStatus = useCallback(
    (deviceId: string, isFavorite: boolean, customName?: string) => {
      setDevices((prev) =>
        prev.map((d) =>
          d.id === deviceId ? { ...d, isFavorite, customName: customName ?? d.customName } : d
        )
      );
    },
    []
  );

  /** Attempt GATT connection to read Device Information Service for model detail */
  const readGattInfo = useCallback(async (deviceId: string) => {
    try {
      const connected = await manager.connectToDevice(deviceId, { autoConnect: false });
      await connected.discoverAllServicesAndCharacteristics();

      const modelChar = await connected
        .readCharacteristicForService("180a", "2a24")
        .catch(() => null);
      const mfrChar = await connected
        .readCharacteristicForService("180a", "2a29")
        .catch(() => null);

      const modelNumber = modelChar?.value
        ? Buffer.from(modelChar.value, "base64").toString("utf-8")
        : null;
      const mfrName = mfrChar?.value
        ? Buffer.from(mfrChar.value, "base64").toString("utf-8")
        : null;

      if (modelNumber || mfrName) {
        setDevices((prev) =>
          prev.map((d) => {
            if (d.id !== deviceId) return d;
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

      await manager.cancelDeviceConnection(deviceId).catch(() => {});
    } catch {
      // GATT connection rejected — normal for most Apple devices
    }
  }, []);

  return {
    devices,
    isScanning,
    bleState,
    startScan,
    stopScan,
    updateFavoriteStatus,
    readGattInfo,
  };
}

/** Parse manufacturer data from base64 string to a Map<companyId, DataView> */
function parseManufacturerData(base64: string): Map<number, DataView> {
  const map = new Map<number, DataView>();
  try {
    const bytes = Buffer.from(base64, "base64");
    if (bytes.length < 3) return map;
    const companyId = bytes[0] + (bytes[1] << 8);
    const data = new DataView(
      bytes.buffer.slice(bytes.byteOffset + 2, bytes.byteOffset + bytes.length)
    );
    map.set(companyId, data);
  } catch {}
  return map;
}
