import { Magnetometer } from "expo-sensors";
import { useEffect, useRef, useState } from "react";

export function useCompass() {
  const [heading, setHeading] = useState<number | null>(null);
  const [available, setAvailable] = useState(false);
  const subRef = useRef<ReturnType<typeof Magnetometer.addListener> | null>(null);

  useEffect(() => {
    Magnetometer.isAvailableAsync().then((avail) => {
      setAvailable(avail);
      if (!avail) return;

      Magnetometer.setUpdateInterval(100); // 10 Hz

      subRef.current = Magnetometer.addListener(({ x, y }) => {
        // Calculate heading from magnetometer x/y components
        let angle = Math.atan2(y, x) * (180 / Math.PI);
        // Convert to 0–360 compass heading (0 = North)
        angle = (angle + 360 + 90) % 360;
        setHeading(angle);
      });
    });

    return () => {
      subRef.current?.remove();
    };
  }, []);

  return { heading, available };
}
