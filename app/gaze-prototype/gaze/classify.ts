import type { CalibrationData, CalibrationStep, GazeClassification, GazeSettings, HeadSignals } from "./types";

/**
 * Interquartile range of a sorted array.
 * Used to measure per-axis spread of calibration samples robustly.
 */
function iqr(sorted: number[]): number {
  if (sorted.length < 2) return 0;
  const q1 = sorted[Math.floor(sorted.length * 0.25)];
  const q3 = sorted[Math.floor(sorted.length * 0.75)];
  return Math.max(0, (q3 ?? 0) - (q1 ?? 0));
}

export function buildCalibration(
  records: Record<string, HeadSignals>,
  steps: CalibrationStep[],
  /**
   * All raw (un-smoothed combined-signal) samples collected across every
   * calibration step, pooled together. Used to estimate the natural
   * per-axis signal spread so the acceptable region has a realistic buffer.
   */
  allSamples: HeadSignals[],
  headNeutral?: HeadSignals | null,
): CalibrationData | null {
  for (const step of steps) {
    if (!records[step.key]) return null;
  }
  const neutral = records.center!;
  const left    = records.left!;
  const right   = records.right!;
  const up      = records.up!;
  const down    = records.down!;

  const xMin = Math.min(neutral.yaw,   left.yaw,   right.yaw);
  const xMax = Math.max(neutral.yaw,   left.yaw,   right.yaw);
  const yMin = Math.min(neutral.pitch, up.pitch,   down.pitch);
  const yMax = Math.max(neutral.pitch, up.pitch,   down.pitch);

  const halfW = (xMax - xMin) / 2;
  const halfH = (yMax - yMin) / 2;
  const unit  = Math.min(Math.max(Math.min(halfW, halfH), 0.02), 1);

  // Per-axis spread: IQR across all calibration samples, clamped to a
  // reasonable range so we don't shrink or explode the region.
  const yawSorted   = [...allSamples].map(s => s.yaw).sort((a, b) => a - b);
  const pitchSorted = [...allSamples].map(s => s.pitch).sort((a, b) => a - b);
  const rawSpreadX  = allSamples.length >= 4 ? iqr(yawSorted)   : unit * 0.4;
  const rawSpreadY  = allSamples.length >= 4 ? iqr(pitchSorted) : unit * 0.4;

  // Clamp: at least 25% of unit (so we always have a buffer), at most
  // 60% of unit (so the region does not expand beyond meaning).
  const spreadX = Math.min(Math.max(rawSpreadX, unit * 0.25), unit * 0.6);
  const spreadY = Math.min(Math.max(rawSpreadY, unit * 0.25), unit * 0.6);

  return {
    neutral,
    headNeutral: headNeutral ?? neutral,
    xMin,
    xMax,
    yMin,
    yMax,
    unit,
    spreadX,
    spreadY,
    capturedAt: Date.now(),
  };
}

export function classify(
  cal: CalibrationData,
  settings: GazeSettings,
  signals: HeadSignals,
): GazeClassification {
  const dx = signals.yaw   - cal.neutral.yaw;
  const dy = signals.pitch - cal.neutral.pitch;

  const cameraZone = settings.cameraTolerance * cal.unit;
  if (Math.abs(dx) < cameraZone && Math.abs(dy) < cameraZone) {
    return "camera";
  }

  const slack = settings.screenTolerance * cal.unit;
  if (
    signals.yaw   >= cal.xMin - slack &&
    signals.yaw   <= cal.xMax + slack &&
    signals.pitch >= cal.yMin - slack &&
    signals.pitch <= cal.yMax + slack
  ) {
    return "screen";
  }

  return "away";
}
