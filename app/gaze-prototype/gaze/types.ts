export type GazeClassification = "camera" | "screen" | "away";

export type DetectorStatus =
  | "idle"
  | "loading-model"
  | "starting-camera"
  | "running"
  | "error";

/**
 * Head/gaze position expressed in unitless signal space, not degrees.
 * MediaPipe landmarks alone cannot give calibrated eye-tracking angles,
 * so all classification happens relative to a user calibration pass.
 */
export interface HeadSignals {
  yaw: number;
  pitch: number;
}

export interface FrameSample extends HeadSignals {
  gazeH: number;
  gazeV: number;
  blinkAmount: number;
}

export interface CalibrationData {
  neutral: HeadSignals;
  /** Head-rotation-only neutral captured during the center calibration step. */
  headNeutral: HeadSignals;
  xMin: number;
  xMax: number;
  yMin: number;
  yMax: number;
  /** Reference scale in signal units, derived from the calibration spread. */
  unit: number;
  /**
   * Per-axis natural spread observed across all calibration samples.
   * Used as a built-in buffer so that normal signal variation near a
   * calibrated boundary does not trigger a false deviation.
   */
  spreadX: number;
  spreadY: number;
  capturedAt: number;
}

export interface GazeSettings {
  /** Camera zone radius as a fraction of `unit`. */
  cameraTolerance: number;
  /** Extra slack added beyond the calibrated screen edges, fraction of `unit`. */
  screenTolerance: number;
  /** How long a candidate classification must hold before it is adopted. */
  dwellMs: number;
  /** EMA alpha applied to the raw signals (higher = snappier, noisier). */
  smoothing: number;
}

export const DEFAULT_SETTINGS: GazeSettings = {
  cameraTolerance: 0.6,
  screenTolerance: 0.6,
  dwellMs: 700,
  smoothing: 0.35,
};

export interface CalibrationStep {
  key: string;
  label: string;
  hint: string;
  /** Position of the target dot over the video stage, in fractions of width/height. */
  x: number;
  y: number;
}

export const CALIBRATION_STEPS: CalibrationStep[] = [
  {
    key: "center",
    label: "Camera lens",
    hint: "Look straight into the camera lens and keep your head still.",
    x: 0.5,
    y: 0.45,
  },
  {
    key: "left",
    label: "Screen left edge",
    hint: "Look at the far left edge of your screen. Move your eyes, and your head if needed.",
    x: 0.08,
    y: 0.5,
  },
  {
    key: "right",
    label: "Screen right edge",
    hint: "Look at the far right edge of your screen.",
    x: 0.92,
    y: 0.5,
  },
  {
    key: "up",
    label: "Screen top edge",
    hint: "Look at the top edge of your screen.",
    x: 0.5,
    y: 0.1,
  },
  {
    key: "down",
    label: "Screen bottom edge",
    hint: "Look at the bottom edge of your screen.",
    x: 0.5,
    y: 0.9,
  },
];

export const AIM_MS = 500;
export const CAPTURE_MS = 1300;
export const MIN_CAPTURE_SAMPLES = 6;
export const BLINK_THRESHOLD = 0.5;
