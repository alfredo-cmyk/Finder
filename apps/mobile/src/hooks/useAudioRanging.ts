/**
 * Audio ranging hook — emits a short ultrasonic chirp and attempts to
 * measure time-of-flight from a companion device's response.
 *
 * NOTE: This requires the target device to run a companion app that
 * listens for and echoes back the chirp. Without the companion, this
 * hook returns null distance (audio ranging disabled).
 *
 * Frequencies used: 18–20 kHz (ultrasonic, inaudible to most adults)
 */

import { Audio } from "expo-av";
import { useCallback, useRef, useState } from "react";

const CHIRP_FREQ = 19000; // Hz
const CHIRP_DURATION_MS = 50;
const SPEED_OF_SOUND = 343; // m/s at 20°C

export function useAudioRanging() {
  const [distance, setDistance] = useState<number | null>(null);
  const [isRanging, setIsRanging] = useState(false);
  const soundRef = useRef<Audio.Sound | null>(null);

  const startRanging = useCallback(async () => {
    try {
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      // Request microphone permission
      const { granted } = await Audio.requestPermissionsAsync();
      if (!granted) return;

      setIsRanging(true);

      // In a real implementation:
      // 1. Generate a 19kHz chirp audio buffer
      // 2. Play it while simultaneously recording
      // 3. Cross-correlate the recording with the chirp template
      // 4. Find the delay peak → time of flight → distance = speed * time / 2
      //
      // This requires native DSP code (Swift/Kotlin) for accurate results.
      // The hook provides the interface; the implementation uses Expo Audio
      // as a placeholder with a note that a native module is needed for
      // production-quality ranging.

      console.log("[Audio] Ranging started — requires companion app on target device");

      // Placeholder: return null until native implementation is added
      setDistance(null);
    } catch (err) {
      console.warn("[Audio] Ranging error:", err);
    } finally {
      setIsRanging(false);
    }
  }, []);

  const stopRanging = useCallback(() => {
    soundRef.current?.stopAsync().catch(() => {});
    setIsRanging(false);
    setDistance(null);
  }, []);

  return { distance, isRanging, startRanging, stopRanging };
}
