import type { NormalizedLandmark } from "@mediapipe/tasks-vision";
import type { LandmarkConnection } from "./landmarker";

/**
 * Gaze deviation is measured in calibration units (see `gazeDeviationFromRegion`).
 * Zero means the gaze is inside the calibrated viewing region (purple/indigo).
 * The gradient eases through yellow, then orange, then red as deviation grows.
 *
 * Thresholds are intentionally generous: a deviation of 1.0 means the live
 * gaze is one full calibration-unit outside the buffered region boundary,
 * which represents a noticeable and sustained departure from the screen.
 */
export const MASK_COLOR_DEADZONE  = 0.15;  // noise floor — tiny excursions stay purple
export const MASK_COLOR_YELLOW_AT = 0.8;   // clearly outside the region → yellow
export const MASK_COLOR_ORANGE_AT = 1.8;   // significant deviation → orange
export const MASK_COLOR_RED_AT    = 3.0;   // strong/sustained look-away → red

type Rgb = readonly [number, number, number];

const DEFAULT_DOTS:  Rgb = [129, 140, 248];   // indigo-400
const DEFAULT_LINES: Rgb = [165, 180, 252];   // indigo-300

const YELLOW_DOTS:   Rgb = [250, 204,  21];   // yellow-400
const YELLOW_LINES:  Rgb = [253, 224,  71];   // yellow-300

const ORANGE_DOTS:   Rgb = [249, 115,  22];   // orange-500
const ORANGE_LINES:  Rgb = [251, 146,  60];   // orange-400

const RED_DOTS:      Rgb = [239,  68,  68];   // red-500
const RED_LINES:     Rgb = [252, 165, 165];   // red-300

// Iris keeps its own base teal; it blends to the same orange/red at high deviation.
const DEFAULT_IRIS:  Rgb = [ 52, 211, 153];   // emerald-400
const ORANGE_IRIS:   Rgb = [251, 146,  60];   // orange-400
const RED_IRIS:      Rgb = [239,  68,  68];   // red-500

function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = Math.min(1, Math.max(0, (value - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function mixRgb(from: Rgb, to: Rgb, amount: number): Rgb {
  return [
    from[0] + (to[0] - from[0]) * amount,
    from[1] + (to[1] - from[1]) * amount,
    from[2] + (to[2] - from[2]) * amount,
  ];
}

function rgba(color: Rgb, alpha: number): string {
  return `rgba(${Math.round(color[0])}, ${Math.round(color[1])}, ${Math.round(color[2])}, ${alpha})`;
}

/**
 * Continuous indigo → yellow → orange → red gradient for the face-mask overlay.
 * `deviation` is 0 when gaze is inside the calibrated region, growing positive outside.
 */
export function maskColorsForDeviation(deviation: number): {
  dots: string;
  lines: string;
  iris: string;
} {
  const yellowMix = smoothstep(MASK_COLOR_DEADZONE, MASK_COLOR_YELLOW_AT, deviation);
  const orangeMix = smoothstep(MASK_COLOR_YELLOW_AT, MASK_COLOR_ORANGE_AT, deviation);
  const redMix    = smoothstep(MASK_COLOR_ORANGE_AT, MASK_COLOR_RED_AT,   deviation);

  const dots  = mixRgb(mixRgb(mixRgb(DEFAULT_DOTS,  YELLOW_DOTS,  yellowMix), ORANGE_DOTS,  orangeMix), RED_DOTS,  redMix);
  const lines = mixRgb(mixRgb(mixRgb(DEFAULT_LINES, YELLOW_LINES, yellowMix), ORANGE_LINES, orangeMix), RED_LINES, redMix);
  const iris  = mixRgb(mixRgb(DEFAULT_IRIS, ORANGE_IRIS, orangeMix), RED_IRIS, redMix);

  return {
    dots:  rgba(dots,  0.45),
    lines: rgba(lines, 0.55),
    iris:  rgba(iris,  deviation < MASK_COLOR_DEADZONE ? 0.95 : 0.85),
  };
}

export function drawOverlay(
  canvas: HTMLCanvasElement,
  landmarks: NormalizedLandmark[] | undefined,
  connections: { contours: LandmarkConnection[]; iris: LandmarkConnection[] },
  deviation = 0,
) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  if (!landmarks || landmarks.length === 0) return;

  const colors = maskColorsForDeviation(deviation);

  ctx.fillStyle = colors.dots;
  for (const lm of landmarks) {
    ctx.beginPath();
    ctx.arc(lm.x * w, lm.y * h, Math.max(1, w * 0.0018), 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.strokeStyle = colors.lines;
  ctx.lineWidth = Math.max(1, w * 0.0012);
  for (const c of connections.contours) {
    const a = landmarks[c.start];
    const b = landmarks[c.end];
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.stroke();
  }

  ctx.strokeStyle = colors.iris;
  ctx.lineWidth = Math.max(1.5, w * 0.002);
  for (const c of connections.iris) {
    const a = landmarks[c.start];
    const b = landmarks[c.end];
    if (!a || !b) continue;
    ctx.beginPath();
    ctx.moveTo(a.x * w, a.y * h);
    ctx.lineTo(b.x * w, b.y * h);
    ctx.stroke();
  }
}
