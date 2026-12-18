import type { Classifications, NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { FrameSample, HeadSignals } from "./types";

/**
 * Approximate gaze-direction signals derived from FaceMesh landmark geometry.
 * These are ratios in normalized coordinate space — monotonic with head yaw /
 * pitch and eye gaze, but deliberately NOT presented as degrees.
 */
const LM = {
  noseTip: 4,
  chin: 152,
  leftOuter: 33,
  leftInner: 133,
  leftIris: 468,
  rightOuter: 263,
  rightInner: 362,
  rightIris: 473,
} as const;

function pt(landmarks: NormalizedLandmark[], index: number) {
  return landmarks[index];
}

export function extractSample(
  landmarks: NormalizedLandmark[],
  blendshapes?: Classifications,
): FrameSample | null {
  if (!landmarks || landmarks.length < 478) return null;

  const nose = pt(landmarks, LM.noseTip);
  const chin = pt(landmarks, LM.chin);
  const lOuter = pt(landmarks, LM.leftOuter);
  const lInner = pt(landmarks, LM.leftInner);
  const rOuter = pt(landmarks, LM.rightOuter);
  const rInner = pt(landmarks, LM.rightInner);

  const eyeSpan = Math.hypot(lOuter.x - rOuter.x, lOuter.y - rOuter.y);
  if (eyeSpan < 1e-4) return null;

  const eyeMidX = (lInner.x + rInner.x) / 2;
  const eyeMidY = (lInner.y + rInner.y) / 2;

  // Head rotation signals (self-normalizing ratios).
  const yaw = (nose.x - eyeMidX) / eyeSpan;
  const noseToEye = nose.y - eyeMidY;
  const noseToChin = chin.y - nose.y;
  const pitch = noseToEye / Math.max(Math.abs(noseToChin), 1e-4);

  // Eye-in-head gaze signals: iris offset inside each eye box, both
  // normalized by eye width so the axes share a scale.
  let gazeH = 0;
  let gazeV = 0;
  let eyes = 0;
  for (const [inner, outer, iris] of [
    [lInner, lOuter, LM.leftIris],
    [rInner, rOuter, LM.rightIris],
  ] as const) {
    const center = pt(landmarks, iris);
    const width = Math.hypot(inner.x - outer.x, inner.y - outer.y);
    if (width < 1e-4) continue;
    gazeH += (center.x - (inner.x + outer.x) / 2) / width;
    gazeV += (center.y - (inner.y + outer.y) / 2) / width;
    eyes += 1;
  }
  if (eyes === 0) return null;
  gazeH /= eyes;
  gazeV /= eyes;

  let blinkAmount = 0;
  const categories = blendshapes?.categories;
  if (categories) {
    let sum = 0;
    let n = 0;
    for (const name of ["eyeBlinkLeft", "eyeBlinkRight"]) {
      const c = categories.find((k) => k.categoryName === name);
      if (c) {
        sum += c.score;
        n += 1;
      }
    }
    if (n > 0) blinkAmount = sum / n;
  }

  return { yaw, pitch, gazeH, gazeV, blinkAmount };
}

/** Combine head rotation and eye-in-head offsets into one direction estimate. */
export function combinedSignals(sample: FrameSample): { yaw: number; pitch: number } {
  return {
    yaw: sample.yaw + 1.1 * sample.gazeH,
    pitch: sample.pitch + 1.6 * sample.gazeV,
  };
}

/**
 * Distance between the current head pose and the calibrated neutral pose,
 * expressed in calibration units. Uses head rotation only (not the
 * eye-in-head gaze offset) so the face overlay reflects how far the head has
 * turned rather than where the eyes are looking.
 */
export function headDeviation(
  neutral: HeadSignals,
  head: HeadSignals,
  unit: number,
): number {
  const dx = head.yaw - neutral.yaw;
  const dy = head.pitch - neutral.pitch;
  return Math.hypot(dx, dy) / Math.max(unit, 1e-4);
}

/**
 * Deviation of a combined (head + eye) gaze signal from the calibrated
 * acceptable viewing region, expressed in calibration units.
 *
 * Returns 0 when the gaze lands inside the region (the whole calibrated
 * screen area, plus optional slack). Returns a positive value that grows
 * with distance the moment the gaze exits the region.
 *
 * This is the correct signal for the face-mask colour: it stays neutral
 * (purple) for any part of the screen the user calibrated, and ramps to
 * yellow → orange → red only when gaze truly leaves the viewing region.
 *
 * @param xMin    calibration.xMin
 * @param xMax    calibration.xMax
 * @param yMin    calibration.yMin
 * @param yMax    calibration.yMax
 * @param slackX  per-axis X buffer in signal units (spreadX + user tolerance)
 * @param slackY  per-axis Y buffer in signal units (spreadY + user tolerance)
 * @param unit    calibration.unit  (the reference scale for normalisation)
 * @param gaze    combinedSignals(sample)  — same space as calibration records
 */
function boxDeviation(
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  unit: number,
  gaze: HeadSignals,
): number {
  const excessX = Math.max(0, xMin - gaze.yaw, gaze.yaw - xMax);
  const excessY = Math.max(0, yMin - gaze.pitch, gaze.pitch - yMax);
  return Math.hypot(excessX, excessY) / Math.max(unit, 1e-4);
}

export function gazeDeviationFromRegion(
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  slackX: number,
  slackY: number,
  unit: number,
  gaze: HeadSignals,
  cameraZone?: { neutral: HeadSignals; radius: number },
): number {
  const screenDev = boxDeviation(
    xMin - slackX,
    xMax + slackX,
    yMin - slackY,
    yMax + slackY,
    unit,
    gaze,
  );
  if (!cameraZone) return screenDev;

  const cameraDev = boxDeviation(
    cameraZone.neutral.yaw - cameraZone.radius,
    cameraZone.neutral.yaw + cameraZone.radius,
    cameraZone.neutral.pitch - cameraZone.radius,
    cameraZone.neutral.pitch + cameraZone.radius,
    unit,
    gaze,
  );
  return Math.min(screenDev, cameraDev);
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[mid - 1] + sorted[mid]) / 2 : sorted[mid];
}
