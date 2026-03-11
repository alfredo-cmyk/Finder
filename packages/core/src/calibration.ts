import type { CalibrationModel, DeviceType, FindFeedback } from "./types";

/**
 * Default calibration model — no learned adjustments.
 */
export function defaultCalibration(deviceType: DeviceType): CalibrationModel {
  return {
    deviceType,
    txPowerAdj: 0,
    pathLossN: 2.0,
    sampleCount: 0,
  };
}

/**
 * Compute an updated calibration model from a "Found It" feedback event.
 *
 * Uses incremental (online) learning:
 *  - If estimatedDist > actualDist: we overestimated, so txPower was too low → increase txPowerAdj
 *  - The learning rate decreases as sample count grows (confidence-weighted average)
 *
 * @param current - Existing calibration model (or default if none)
 * @param feedback - The feedback event with finalRssi and distances
 * @param baseTxPower - The base TxPower used during the estimate
 */
export function updateCalibration(
  current: CalibrationModel,
  feedback: FindFeedback,
  baseTxPower = -59
): CalibrationModel {
  const { finalRssi, estimatedDist, actualDist } = feedback;

  // Clamp actual distance to at least 0.1m to avoid log(0)
  const groundTruth = Math.max(0.1, actualDist);

  // Compute what TxPower would have produced the correct distance
  // distance = 10^((txPower - rssi) / (10 * n))
  // → txPower = rssi + 10 * n * log10(distance)
  const n = current.pathLossN;
  const idealTxPower = finalRssi + 10 * n * Math.log10(groundTruth);
  const currentTxPower = baseTxPower + current.txPowerAdj;

  const txError = idealTxPower - currentTxPower;

  // Learning rate: starts at 0.5, decays toward 0.05 as samples accumulate
  const alpha = Math.max(0.05, 0.5 / (1 + current.sampleCount * 0.1));

  const newTxPowerAdj = current.txPowerAdj + alpha * txError;

  // Optionally adjust path-loss exponent based on systematic over/under-estimation
  // If estimated > actual consistently → n is too high → reduce slightly
  const distError = estimatedDist - groundTruth;
  const nAdj = distError > 2 ? -0.02 : distError < -2 ? 0.02 : 0;
  const newN = Math.max(1.5, Math.min(4.5, current.pathLossN + alpha * nAdj));

  return {
    deviceType: current.deviceType,
    txPowerAdj: Math.max(-20, Math.min(20, newTxPowerAdj)), // clamp to ±20 dBm
    pathLossN: newN,
    sampleCount: current.sampleCount + 1,
  };
}

/**
 * Merge multiple calibration updates (e.g., batch processing).
 * Returns the model that best represents the combined feedback.
 */
export function mergeCalibrations(models: CalibrationModel[]): CalibrationModel {
  if (models.length === 0) throw new Error("No models to merge");
  if (models.length === 1) return models[0];

  const totalSamples = models.reduce((sum, m) => sum + m.sampleCount, 0);
  const weightedTxAdj = models.reduce(
    (sum, m) => sum + m.txPowerAdj * m.sampleCount,
    0
  );
  const weightedN = models.reduce(
    (sum, m) => sum + m.pathLossN * m.sampleCount,
    0
  );

  return {
    deviceType: models[0].deviceType,
    txPowerAdj: totalSamples > 0 ? weightedTxAdj / totalSamples : 0,
    pathLossN: totalSamples > 0 ? weightedN / totalSamples : 2.0,
    sampleCount: totalSamples,
  };
}
