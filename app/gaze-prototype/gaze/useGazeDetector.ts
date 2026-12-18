"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { FaceLandmarker } from "@mediapipe/tasks-vision";
import { getFaceLandmarker, getLandmarkConnections, type LandmarkConnection } from "./landmarker";
import { combinedSignals, extractSample, gazeDeviationFromRegion, median } from "./gazeMath";
import { buildCalibration, classify } from "./classify";
import { drawOverlay } from "./draw";
import {
  AIM_MS,
  BLINK_THRESHOLD,
  CALIBRATION_STEPS,
  CAPTURE_MS,
  DEFAULT_SETTINGS,
  MIN_CAPTURE_SAMPLES,
  type CalibrationData,
  type DetectorStatus,
  type GazeClassification,
  type GazeSettings,
  type HeadSignals,
} from "./types";

export interface UiReadings {
  fps: number;
  faceDetected: boolean;
  blinking: boolean;
  signals: HeadSignals | null;
}

export interface CalibrationUi {
  stepIndex: number;
  phase: "aim" | "capture";
  progress: number;
}

interface CalibrationSession {
  stepIndex: number;
  phase: "aim" | "capture";
  phaseStart: number;
  samples: HeadSignals[];
  records: Record<string, HeadSignals>;
  /** All samples collected across every step — used to compute signal spread. */
  allSamples: HeadSignals[];
}

const EMPTY_READINGS: UiReadings = {
  fps: 0,
  faceDetected: false,
  blinking: false,
  signals: null,
};

/** Time constant (ms) for smoothing the gaze deviation that drives the mask color. */
const MASK_COLOR_SMOOTHING_MS = 300;
/** Hysteresis exit threshold so partially-closed eyelids stay marked as blinking. */
const BLINK_EXIT_THRESHOLD = 0.3;
/** Grace period (ms) after eyes reopen before iris-based gaze updates resume. */
const BLINK_RECOVERY_MS = 200;

function describeCameraError(error: unknown): string {
  const name = (error as { name?: string })?.name;
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "Camera permission was denied. Enable camera access for this site in your browser settings, then try again.";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "No camera device was found. Connect a webcam and reload this page.";
    case "NotReadableError":
    case "TrackStartError":
      return "The camera could not be started. It may be in use by another application.";
    case "OverconstrainedError":
      return "The camera does not support the requested settings.";
    default:
      return `Camera failed to start: ${(error as Error)?.message ?? "unknown error"}`;
  }
}

export function useGazeDetector() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [status, setStatus] = useState<DetectorStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<GazeSettings>(DEFAULT_SETTINGS);
  const [calibration, setCalibration] = useState<CalibrationData | null>(null);
  const [classification, setClassification] = useState<GazeClassification | null>(null);
  const [readings, setReadings] = useState<UiReadings>(EMPTY_READINGS);
  const [calibrationUi, setCalibrationUi] = useState<CalibrationUi | null>(null);

  const rafRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const landmarkerRef = useRef<FaceLandmarker | null>(null);
  const connectionsRef = useRef<{
    contours: LandmarkConnection[];
    iris: LandmarkConnection[];
  } | null>(null);

  const settingsRef = useRef(settings);
  const calibrationRef = useRef(calibration);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);
  useEffect(() => {
    calibrationRef.current = calibration;
  }, [calibration]);

  const smoothedRef = useRef<HeadSignals | null>(null);
  const maskDeviationRef = useRef(0);
  const lastMaskUpdateRef = useRef(0);
  const dwellRef = useRef<{
    stable: GazeClassification | null;
    candidate: GazeClassification | null;
    candidateSince: number;
  }>({ stable: null, candidate: null, candidateSince: 0 });
  const calSessionRef = useRef<CalibrationSession | null>(null);

  const lastVideoTimeRef = useRef(-1);
  const lastDetectAtRef = useRef(0);
  const lastTimestampRef = useRef(0);
  const faceLostSinceRef = useRef(0);
  const fpsRef = useRef(0);
  const blinkingRef = useRef(false);
  const blinkGraceUntilRef = useRef(0);
  const lastEyeOffsetRef = useRef<{ gazeH: number; gazeV: number } | null>(null);
  const uiTickRef = useRef(0);
  const calibrationUiRef = useRef<CalibrationUi | null>(null);
  useEffect(() => {
    calibrationUiRef.current = calibrationUi;
  }, [calibrationUi]);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    const video = videoRef.current;
    if (video) video.srcObject = null;
    lastVideoTimeRef.current = -1;
    smoothedRef.current = null;
    maskDeviationRef.current = 0;
    lastMaskUpdateRef.current = 0;
    dwellRef.current = { stable: null, candidate: null, candidateSince: 0 };
    calSessionRef.current = null;
    blinkingRef.current = false;
    blinkGraceUntilRef.current = 0;
    lastEyeOffsetRef.current = null;
    setCalibrationUi(null);
    setClassification(null);
    setReadings(EMPTY_READINGS);
  }, []);

  const updateCalibration = useCallback((now: number) => {
    const session = calSessionRef.current;
    if (!session || !smoothedRef.current) return;

    const elapsed = now - session.phaseStart;
    if (session.phase === "aim") {
      if (elapsed >= AIM_MS) {
        session.phase = "capture";
        session.phaseStart = now;
        session.samples = [];
      }
      return;
    }

    if (!blinkingRef.current && now >= blinkGraceUntilRef.current) {
      const snap = { ...smoothedRef.current };
      session.samples.push(snap);
      session.allSamples.push(snap);
    }

    if (now - session.phaseStart >= CAPTURE_MS) {
      if (session.samples.length < MIN_CAPTURE_SAMPLES) {
        session.samples = [];
        session.phaseStart = now;
        return;
      }
      const step = CALIBRATION_STEPS[session.stepIndex];
      session.records[step.key] = {
        yaw:   median(session.samples.map((s) => s.yaw)),
        pitch: median(session.samples.map((s) => s.pitch)),
      };

      if (session.stepIndex >= CALIBRATION_STEPS.length - 1) {
        const data = buildCalibration(session.records, CALIBRATION_STEPS, session.allSamples);
        calSessionRef.current = null;
        setCalibrationUi(null);
        if (data) setCalibration(data);
      } else {
        session.stepIndex += 1;
        session.phase = "aim";
        session.phaseStart = now;
        session.samples = [];
      }
    }
  }, []);

  const updateDwell = useCallback(
    (now: number) => {
      const cal = calibrationRef.current;
      const smoothed = smoothedRef.current;
      const dwell = dwellRef.current;
      if (!cal || !smoothed || blinkingRef.current) return;

      const raw = classify(cal, settingsRef.current, smoothed);
      if (dwell.stable === null) {
        dwell.stable = raw;
        dwell.candidate = null;
      } else if (raw !== dwell.stable) {
        if (dwell.candidate === null) {
          dwell.candidate = raw;
          dwell.candidateSince = now;
        } else if (
          dwell.candidate === raw &&
          now - dwell.candidateSince >= settingsRef.current.dwellMs
        ) {
          dwell.stable = raw;
          dwell.candidate = null;
        }
      } else {
        dwell.candidate = null;
      }
    },
    [],
  );

  const updateMaskDeviation = useCallback((now: number, target: number) => {
    const previous = maskDeviationRef.current;
    const last = lastMaskUpdateRef.current;
    const dt = last === 0 ? 0 : Math.min(Math.max(now - last, 0), 100);
    lastMaskUpdateRef.current = now;

    const alpha = 1 - Math.exp(-dt / MASK_COLOR_SMOOTHING_MS);
    let next = previous + alpha * (target - previous);
    if (Math.abs(next - target) < 1e-3) next = target;
    maskDeviationRef.current = next;
  }, []);

  const loop = useCallback(() => {
    rafRef.current = requestAnimationFrame(loop);

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const landmarker = landmarkerRef.current;
    if (!video || !streamRef.current || video.readyState < 2 || video.videoWidth === 0) return;

    if (canvas && (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight)) {
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
    }
    if (video.currentTime === lastVideoTimeRef.current) return;
    lastVideoTimeRef.current = video.currentTime;

    const now = performance.now();
    if (landmarker) {
      let timestamp = now;
      if (timestamp <= lastTimestampRef.current) timestamp = lastTimestampRef.current + 1;
      lastTimestampRef.current = timestamp;

      let result;
      try {
        result = landmarker.detectForVideo(video, timestamp);
      } catch {
        return;
      }

      const dt = now - lastDetectAtRef.current;
      if (dt > 0) {
        const instant = 1000 / dt;
        fpsRef.current = fpsRef.current === 0 ? instant : fpsRef.current * 0.9 + instant * 0.1;
      }
      lastDetectAtRef.current = now;

      const landmarks = result.faceLandmarks[0];
      const sample = landmarks
        ? extractSample(landmarks, result.faceBlendshapes[0])
        : null;

      const cal = calibrationRef.current;

      if (landmarks) {
        faceLostSinceRef.current = 0;
        if (sample) {
          // 1. Detect blinking (with hysteresis) before any gaze or mask update.
          const wasBlinking = blinkingRef.current;
          const isBlinking = wasBlinking
            ? sample.blinkAmount > BLINK_EXIT_THRESHOLD
            : sample.blinkAmount > BLINK_THRESHOLD;
          blinkingRef.current = isBlinking;
          if (wasBlinking && !isBlinking) {
            blinkGraceUntilRef.current = now + BLINK_RECOVERY_MS;
          }
          const eyesStable = !isBlinking && now >= blinkGraceUntilRef.current;

          // 2. Update gaze signals. When eyes are blinking or recovering,
          //    preserve head tracking using live yaw/pitch with the last valid
          //    eye-in-head offset frozen so iris noise cannot corrupt signals.
          let combined: HeadSignals | null = null;
          if (eyesStable) {
            lastEyeOffsetRef.current = { gazeH: sample.gazeH, gazeV: sample.gazeV };
            combined = combinedSignals(sample);
          } else if (lastEyeOffsetRef.current) {
            combined = combinedSignals({
              ...sample,
              gazeH: lastEyeOffsetRef.current.gazeH,
              gazeV: lastEyeOffsetRef.current.gazeV,
            });
          }

          if (combined) {
            const alpha = settingsRef.current.smoothing;
            const smoothed = smoothedRef.current;
            if (!smoothed) {
              smoothedRef.current = combined;
            } else {
              smoothed.yaw += alpha * (combined.yaw - smoothed.yaw);
              smoothed.pitch += alpha * (combined.pitch - smoothed.pitch);
            }
          }

          // 3. Evaluate mask deviation only when eye landmarks are stable.
          //    During a blink and the recovery grace period, freeze the last
          //    valid deviation and keep lastMaskUpdateRef current so resuming
          //    uses a normal frame dt instead of jumping.
          if (eyesStable && smoothedRef.current) {
            const maskTarget =
              cal && !calSessionRef.current
                ? gazeDeviationFromRegion(
                    cal.xMin,
                    cal.xMax,
                    cal.yMin,
                    cal.yMax,
                    // spreadX/spreadY are the natural per-axis signal variation
                    // measured during calibration; they form the core buffer.
                    // screenTolerance adds an extra user-adjustable margin on top.
                    Math.max(cal.spreadX, settingsRef.current.screenTolerance * cal.unit),
                    Math.max(cal.spreadY, settingsRef.current.screenTolerance * cal.unit),
                    cal.unit,
                    smoothedRef.current,
                    {
                      neutral: cal.neutral,
                      radius: Math.max(
                        settingsRef.current.cameraTolerance * cal.unit,
                        Math.min(cal.spreadX, cal.spreadY),
                      ),
                    },
                  )
                : 0;
            updateMaskDeviation(now, maskTarget);
          } else {
            lastMaskUpdateRef.current = now;
          }

          if (smoothedRef.current) {
            if (calSessionRef.current) {
              updateCalibration(now);
            } else if (eyesStable) {
              updateDwell(now);
            }
          }
        }
      } else {
        if (faceLostSinceRef.current === 0) faceLostSinceRef.current = now;
        const lost = now - faceLostSinceRef.current > 400;
        if (lost) {
          blinkingRef.current = false;
          blinkGraceUntilRef.current = 0;
          lastEyeOffsetRef.current = null;
          smoothedRef.current = null;
          maskDeviationRef.current = 0;
          lastMaskUpdateRef.current = 0;
          dwellRef.current.stable = null;
          dwellRef.current.candidate = null;
          calSessionRef.current = null;
          setCalibrationUi(null);
        }
      }

      if (canvas && connectionsRef.current) {
        drawOverlay(canvas, landmarks, connectionsRef.current, maskDeviationRef.current);
      }
    }

    if (now - uiTickRef.current >= 100) {
      uiTickRef.current = now;
      const lost = faceLostSinceRef.current !== 0 && now - faceLostSinceRef.current > 400;
      setReadings({
        fps: Math.round(fpsRef.current),
        faceDetected: !lost,
        blinking: blinkingRef.current,
        signals: smoothedRef.current ? { ...smoothedRef.current } : null,
      });
      setClassification(calSessionRef.current ? null : dwellRef.current.stable);
      const session = calSessionRef.current;
      if (session) {
        const total = session.phase === "aim" ? AIM_MS : CAPTURE_MS;
        setCalibrationUi({
          stepIndex: session.stepIndex,
          phase: session.phase,
          progress: Math.min(1, (now - session.phaseStart) / total),
        });
      } else if (calibrationUiRef.current) {
        setCalibrationUi(null);
      }
    }
  }, [updateCalibration, updateDwell, updateMaskDeviation]);

  const start = useCallback(async () => {
    if (streamRef.current || status === "loading-model" || status === "starting-camera") return;
    setError(null);
    setStatus("loading-model");

    try {
      landmarkerRef.current = await getFaceLandmarker();
      connectionsRef.current = await getLandmarkConnections();
    } catch {
      setStatus("error");
      setError(
        "Failed to load the face landmark model. This prototype needs a browser with WebAssembly support.",
      );
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia) {
      setStatus("error");
      setError("This browser does not support camera access via getUserMedia.");
      return;
    }

    setStatus("starting-camera");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: "user",
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stopCamera();
        setStatus("idle");
        return;
      }
      video.srcObject = stream;
      await video.play();
      setStatus("running");
      rafRef.current = requestAnimationFrame(loop);
    } catch (cameraError) {
      stopCamera();
      setStatus("error");
      setError(describeCameraError(cameraError));
    }
  }, [loop, status, stopCamera]);

  const stop = useCallback(() => {
    stopCamera();
    setStatus("idle");
  }, [stopCamera]);

  const startCalibration = useCallback(() => {
    if (!streamRef.current || calSessionRef.current) return;
    smoothedRef.current = null;
    maskDeviationRef.current = 0;
    lastMaskUpdateRef.current = 0;
    blinkingRef.current = false;
    blinkGraceUntilRef.current = 0;
    lastEyeOffsetRef.current = null;
    dwellRef.current = { stable: null, candidate: null, candidateSince: 0 };
    setClassification(null);
    calSessionRef.current = {
      stepIndex: 0,
      phase: "aim",
      phaseStart: performance.now(),
      samples: [],
      records: {},
      allSamples: [],
    };
  }, []);

  const cancelCalibration = useCallback(() => {
    calSessionRef.current = null;
    setCalibrationUi(null);
  }, []);

  useEffect(() => stopCamera, [stopCamera]);

  return {
    videoRef,
    canvasRef,
    status,
    error,
    settings,
    setSettings,
    calibration,
    calibrationUi,
    classification,
    readings,
    start,
    stop,
    startCalibration,
    cancelCalibration,
  };
}
