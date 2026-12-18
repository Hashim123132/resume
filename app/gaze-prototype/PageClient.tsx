"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Camera,
  CameraOff,
  CheckCircle2,
  ChevronRight,
  Clock,
  Crosshair,
  ListChecks,
  Loader2,
  Lock,
  Play,
  RefreshCw,
  Settings2,
  ShieldCheck,
  Video,
} from "lucide-react";
import { Badge } from "~/components/ui/badge";
import { Button } from "~/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "~/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "~/components/ui/dialog";
import { Label } from "~/components/ui/label";
import { useGazeDetector } from "./gaze/useGazeDetector";
import {
  CALIBRATION_STEPS,
  DEFAULT_SETTINGS,
  type CalibrationData,
  type GazeClassification,
  type GazeSettings,
  type HeadSignals,
} from "./gaze/types";

const CLASSIFICATION_STYLES: Record<
  GazeClassification,
  { label: string; className: string; dot: string }
> = {
  camera: {
    label: "Looking at camera",
    className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-400",
    dot: "bg-emerald-400",
  },
  screen: {
    label: "Looking at screen",
    className: "border-amber-500/40 bg-amber-500/15 text-amber-400",
    dot: "bg-amber-400",
  },
  away: {
    label: "Looking away",
    className: "border-red-500/40 bg-red-500/15 text-red-400",
    dot: "bg-red-400",
  },
};

const CLASSIFICATION_DESCRIPTIONS: Record<GazeClassification, string> = {
  camera: "Gaze is inside the calibrated camera zone.",
  screen: "Gaze is within the calibrated screen area, outside the camera zone.",
  away: "Gaze has left the calibrated screen area — e.g. looking off to the side, at a phone, or out a window.",
};

const INTERVIEW_QUESTIONS = [
  "Tell me about yourself and what led you to apply for this role.",
  "Walk me through a project you are proud of. What was your contribution?",
  "Describe a time you faced a difficult problem. How did you solve it?",
  "Tell me about a time you worked on a team. What was your role?",
  "What is a strength you would bring to this role, and why?",
  "Describe a time you received feedback. How did you respond?",
  "Tell me about a time you had to meet a tight deadline.",
  "How do you prioritize when you have multiple tasks due at once?",
  "Describe a time you disagreed with a teammate. How did you handle it?",
  "Why do you want this role, and what do you hope to learn?",
];

const DEFAULT_PREP_SECONDS = 5;
const DEFAULT_ANSWER_SECONDS = 50;

type InterviewPhase = "idle" | "preparing" | "answering" | "finished";

interface LiveMetrics {
  cameraMs: number;
  screenMs: number;
  awayMs: number;
  untrackedMs: number;
  blinks: number;
}

interface QuestionResult extends LiveMetrics {
  questionIndex: number;
  score: number | null;
}

const EMPTY_METRICS: LiveMetrics = {
  cameraMs: 0,
  screenMs: 0,
  awayMs: 0,
  untrackedMs: 0,
  blinks: 0,
};

function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function trackedMs(metrics: LiveMetrics): number {
  return metrics.cameraMs + metrics.screenMs + metrics.awayMs;
}

function gazeScore(metrics: LiveMetrics): number | null {
  const tracked = trackedMs(metrics);
  if (tracked < 1000) return null;
  // Camera gaze is full credit, screen gaze is partial credit, away is zero.
  return Math.round(((metrics.cameraMs + metrics.screenMs * 0.6) / tracked) * 100);
}

function percentLabel(part: number, whole: number): string {
  if (whole <= 0) return "—";
  return `${Math.round((part / whole) * 100)}%`;
}

function scoreTone(score: number | null): string {
  if (score === null) return "text-muted-foreground";
  if (score >= 75) return "text-emerald-400";
  if (score >= 50) return "text-amber-400";
  return "text-red-400";
}

function SignalMap({
  calibration,
  settings,
  signals,
}: {
  calibration: CalibrationData;
  settings: GazeSettings;
  signals: HeadSignals | null;
}) {
  const w = 240;
  const h = 170;
  const pad = 16;

  const slack = settings.screenTolerance * calibration.unit;
  const cameraZone = settings.cameraTolerance * calibration.unit;
  const cx = calibration.neutral.yaw;
  const cy = calibration.neutral.pitch;
  const spanX = Math.max((calibration.xMax - calibration.xMin) / 2 + slack, cameraZone) * 1.35;
  const spanY = Math.max((calibration.yMax - calibration.yMin) / 2 + slack, cameraZone) * 1.35;

  const sx = (x: number) => pad + ((x - cx + spanX) / (2 * spanX)) * (w - 2 * pad);
  const sy = (y: number) => pad + ((y - cy + spanY) / (2 * spanY)) * (h - 2 * pad);

  const clampX = (x: number) => Math.min(Math.max(x, cx - spanX), cx + spanX);
  const clampY = (y: number) => Math.min(Math.max(y, cy - spanY), cy + spanY);

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-full max-w-md rounded-lg border bg-background/50"
    >
      <rect
        x={sx(calibration.xMin - slack)}
        y={sy(calibration.yMin - slack)}
        width={sx(calibration.xMax + slack) - sx(calibration.xMin - slack)}
        height={sy(calibration.yMax + slack) - sy(calibration.yMin - slack)}
        fill="rgba(245, 158, 11, 0.08)"
        stroke="rgba(245, 158, 11, 0.5)"
        strokeWidth={1}
        rx={6}
      />
      <rect
        x={sx(cx - cameraZone)}
        y={sy(cy - cameraZone)}
        width={sx(cx + cameraZone) - sx(cx - cameraZone)}
        height={sy(cy + cameraZone) - sy(cy - cameraZone)}
        fill="rgba(16, 185, 129, 0.12)"
        stroke="rgba(16, 185, 129, 0.7)"
        strokeWidth={1}
        rx={4}
      />
      <line x1={sx(cx)} y1={pad} x2={sx(cx)} y2={h - pad} stroke="rgba(255,255,255,0.08)" />
      <line x1={pad} y1={sy(cy)} x2={w - pad} y2={sy(cy)} stroke="rgba(255,255,255,0.08)" />
      {signals && (
        <circle
          cx={sx(clampX(signals.yaw))}
          cy={sy(clampY(signals.pitch))}
          r={5}
          fill="#818cf8"
          stroke="#e0e7ff"
          strokeWidth={1.5}
        />
      )}
    </svg>
  );
}

function SettingSlider({
  label,
  valueLabel,
  min,
  max,
  step,
  value,
  onChange,
}: {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <Label className="text-xs text-muted-foreground">{label}</Label>
        <span className="text-xs tabular-nums text-muted-foreground">{valueLabel}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-2 w-full cursor-pointer appearance-none rounded-full bg-secondary accent-primary"
      />
    </div>
  );
}

export default function PageClient() {
  const {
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
  } = useGazeDetector();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [phase, setPhase] = useState<InterviewPhase>("idle");
  const [questionIndex, setQuestionIndex] = useState(0);
  const [phaseEndsAt, setPhaseEndsAt] = useState<number | null>(null);
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [prepSeconds, setPrepSeconds] = useState(DEFAULT_PREP_SECONDS);
  const [answerSeconds, setAnswerSeconds] = useState(DEFAULT_ANSWER_SECONDS);
  const [liveMetrics, setLiveMetrics] = useState<LiveMetrics>({ ...EMPTY_METRICS });
  const [results, setResults] = useState<QuestionResult[]>([]);

  const liveMetricsRef = useRef<LiveMetrics>({ ...EMPTY_METRICS });
  const phaseRef = useRef<InterviewPhase>("idle");
  const gazeRef = useRef({
    classification,
    faceDetected: readings.faceDetected,
    blinking: readings.blinking,
  });

  useEffect(() => {
    gazeRef.current = {
      classification,
      faceDetected: readings.faceDetected,
      blinking: readings.blinking,
    };
  }, [classification, readings.faceDetected, readings.blinking]);

  const running = status === "running";
  const busy = status === "loading-model" || status === "starting-camera";
  const interviewActive = phase === "preparing" || phase === "answering";
  const canStartInterview = running && !!calibration && !calibrationUi;
  const activeStep = calibrationUi ? CALIBRATION_STEPS[calibrationUi.stepIndex] : null;
  const shown = classification && readings.faceDetected ? classification : null;
  const style = shown ? CLASSIFICATION_STYLES[shown] : null;

  const question = INTERVIEW_QUESTIONS[questionIndex] ?? INTERVIEW_QUESTIONS[0];
  const questionNumber = questionIndex + 1;
  const remainingMs = phaseEndsAt === null ? 0 : Math.max(0, phaseEndsAt - clockNow);
  const tracked = trackedMs(liveMetrics);
  const liveScore = gazeScore(liveMetrics);

  const scoredResults = results.filter((result) => result.score !== null);
  const averageScore =
    scoredResults.length > 0
      ? Math.round(
          scoredResults.reduce((sum, result) => sum + (result.score ?? 0), 0) /
            scoredResults.length,
        )
      : null;
  const totalBlinks = results.reduce((sum, result) => sum + result.blinks, 0);

  const startBlockedReason = !running
    ? "Start the camera first."
    : calibrationUi
      ? "Finish the calibration first."
      : !calibration
        ? "Run the five-point calibration first."
        : null;

  const timerLabel =
    phase === "preparing"
      ? `Starts in ${formatClock(remainingMs)}`
      : phase === "answering"
        ? `${formatClock(remainingMs)} left`
        : phase === "finished"
          ? "Complete"
          : `Prep ${prepSeconds}s · Answer ${answerSeconds}s`;

  const statusText =
    phase === "idle"
      ? "Start when you are ready. The prep countdown runs before each question."
      : phase === "preparing"
        ? "Read the question and get ready. Answer tracking begins when the countdown ends."
        : phase === "answering"
          ? "Answer naturally. Gaze is analyzed on-device; video and audio are never recorded."
          : "Interview complete. Review your gaze metrics below.";

  const resetLiveMetrics = useCallback(() => {
    const empty = { ...EMPTY_METRICS };
    liveMetricsRef.current = empty;
    setLiveMetrics(empty);
  }, []);

  const startPrep = useCallback(() => {
    resetLiveMetrics();
    phaseRef.current = "preparing";
    setPhase("preparing");
    const now = Date.now();
    setPhaseEndsAt(now + prepSeconds * 1000);
    setClockNow(now);
  }, [prepSeconds, resetLiveMetrics]);

  const startAnswering = useCallback(() => {
    resetLiveMetrics();
    phaseRef.current = "answering";
    setPhase("answering");
    const now = Date.now();
    setPhaseEndsAt(now + answerSeconds * 1000);
    setClockNow(now);
  }, [answerSeconds, resetLiveMetrics]);

  const finishQuestion = useCallback(() => {
    if (phaseRef.current !== "answering") return;

    const metrics = liveMetricsRef.current;
    const result: QuestionResult = {
      questionIndex,
      cameraMs: Math.round(metrics.cameraMs),
      screenMs: Math.round(metrics.screenMs),
      awayMs: Math.round(metrics.awayMs),
      untrackedMs: Math.round(metrics.untrackedMs),
      blinks: metrics.blinks,
      score: gazeScore(metrics),
    };

    setResults((previous) => [...previous, result]);

    const nextIndex = questionIndex + 1;
    if (nextIndex >= INTERVIEW_QUESTIONS.length) {
      phaseRef.current = "finished";
      setPhase("finished");
      setPhaseEndsAt(null);
    } else {
      setQuestionIndex(nextIndex);
      startPrep();
    }
  }, [questionIndex, startPrep]);

  const startInterview = useCallback(() => {
    if (!running || !calibration || calibrationUi) return;
    setResults([]);
    setQuestionIndex(0);
    startPrep();
  }, [running, calibration, calibrationUi, startPrep]);

  const resetAllSettings = () => {
    setSettings(DEFAULT_SETTINGS);
    setPrepSeconds(DEFAULT_PREP_SECONDS);
    setAnswerSeconds(DEFAULT_ANSWER_SECONDS);
  };

  const beginCalibration = () => {
    if (interviewActive) return;
    startCalibration();
    setSettingsOpen(false);
  };

  useEffect(() => {
    if (phase !== "preparing" && phase !== "answering") return;
    setClockNow(Date.now());
    const id = window.setInterval(() => setClockNow(Date.now()), 200);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phaseEndsAt === null) return;
    if (phase !== "preparing" && phase !== "answering") return;
    if (clockNow < phaseEndsAt) return;

    if (phase === "preparing") {
      startAnswering();
    } else {
      finishQuestion();
    }
  }, [clockNow, phase, phaseEndsAt, startAnswering, finishQuestion]);

  useEffect(() => {
    if (phase !== "answering") return;

    let last = performance.now();
    let wasBlinking = gazeRef.current.blinking;

    const tick = () => {
      const now = performance.now();
      const delta = Math.min(Math.max(now - last, 0), 1000);
      last = now;

      const gaze = gazeRef.current;
      const next = { ...liveMetricsRef.current };

      if (gaze.faceDetected && gaze.classification) {
        if (gaze.classification === "camera") next.cameraMs += delta;
        else if (gaze.classification === "screen") next.screenMs += delta;
        else next.awayMs += delta;
      } else {
        next.untrackedMs += delta;
      }

      if (gaze.blinking && !wasBlinking) next.blinks += 1;
      wasBlinking = gaze.blinking;

      liveMetricsRef.current = next;
      setLiveMetrics(next);
    };

    const id = window.setInterval(tick, 200);
    return () => window.clearInterval(id);
  }, [phase]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        <header className="mb-6 flex flex-wrap items-center gap-3">
          <Link
            href="/"
            className="text-sm text-muted-foreground underline-offset-4 hover:underline"
          >
            ← RezLens
          </Link>
          <h1 className="text-xl font-semibold tracking-tight">Gaze Detection Prototype</h1>
          <Badge variant="secondary" className="gap-1">
            <Crosshair className="h-3 w-3" />
            Experimental
          </Badge>
          <Badge variant="secondary" className="gap-1">
            <Lock className="h-3 w-3" />
            100% on-device
          </Badge>

          <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="ml-auto">
                <Settings2 className="h-4 w-4" />
                Settings
              </Button>
            </DialogTrigger>
            <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
              <DialogHeader>
                <DialogTitle>Gaze & interview settings</DialogTitle>
                <DialogDescription>
                  Privacy details, calibration, interview timing, and classification tuning.
                  Timing changes take effect on the next question.
                </DialogDescription>
              </DialogHeader>

              <div className="space-y-6">
                <section className="space-y-2 rounded-lg border bg-muted/30 p-4">
                  <h3 className="flex items-center gap-2 text-sm font-semibold">
                    <ShieldCheck className="h-4 w-4" />
                    Privacy
                  </h3>
                  <div className="space-y-1.5 text-sm text-muted-foreground">
                    <p>Video frames are processed entirely in this browser tab.</p>
                    <p>No webcam footage, landmarks, or facial data leave your device.</p>
                    <p>Video and audio are never recorded or uploaded.</p>
                    <p>The MediaPipe model and WASM runtime are served locally from this site.</p>
                  </div>
                </section>

                <section className="space-y-3">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold">Calibration</h3>
                    <p className="text-sm text-muted-foreground">
                      Five gaze targets define your neutral (camera) point and screen edges. Takes
                      about 10 seconds.
                    </p>
                  </div>

                  {calibrationUi && activeStep ? (
                    <>
                      <p className="text-sm font-medium">
                        Target {calibrationUi.stepIndex + 1}/{CALIBRATION_STEPS.length}:{" "}
                        {activeStep.label}
                      </p>
                      <p className="text-sm text-muted-foreground">{activeStep.hint}</p>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                        <div
                          className={`h-full rounded-full transition-[width] duration-100 ${
                            calibrationUi.phase === "capture"
                              ? "bg-emerald-400"
                              : "bg-indigo-400"
                          }`}
                          style={{ width: `${calibrationUi.progress * 100}%` }}
                        />
                      </div>
                      <Button variant="ghost" size="sm" onClick={cancelCalibration}>
                        Cancel calibration
                      </Button>
                    </>
                  ) : (
                    <>
                      <p className="text-sm text-muted-foreground">
                        {calibration
                          ? "Calibrated. Redo after moving closer to or further from the screen."
                          : "Gaze classification is unavailable until calibration runs."}
                      </p>
                      <Button
                        size="sm"
                        variant={calibration ? "secondary" : "default"}
                        onClick={beginCalibration}
                        disabled={!running || interviewActive}
                      >
                        <RefreshCw className="h-4 w-4" />
                        {calibration ? "Redo calibration" : "Start calibration"}
                      </Button>
                      {!running && (
                        <p className="text-xs text-muted-foreground">
                          Start the camera before calibrating.
                        </p>
                      )}
                      {interviewActive && (
                        <p className="text-xs text-muted-foreground">
                          Finish the interview before recalibrating.
                        </p>
                      )}
                    </>
                  )}
                </section>

                <section className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold">Interview timing</h3>
                    <p className="text-sm text-muted-foreground">
                      The prep countdown runs before each question. The answer timer advances
                      automatically when it reaches zero.
                    </p>
                  </div>
                  <SettingSlider
                    label="Preparation countdown"
                    valueLabel={`${prepSeconds}s`}
                    min={3}
                    max={15}
                    step={1}
                    value={prepSeconds}
                    onChange={setPrepSeconds}
                  />
                  <SettingSlider
                    label="Answer time"
                    valueLabel={`${answerSeconds}s`}
                    min={20}
                    max={120}
                    step={5}
                    value={answerSeconds}
                    onChange={setAnswerSeconds}
                  />
                  {interviewActive && (
                    <p className="text-xs text-muted-foreground">
                      Timing changes apply to the next question.
                    </p>
                  )}
                </section>

                <section className="space-y-4">
                  <div className="space-y-1">
                    <h3 className="text-sm font-semibold">Classification zones</h3>
                    <p className="text-sm text-muted-foreground">
                      Tune what counts as “camera”, how generous the screen area is, and how long a
                      gaze must hold to change state.
                    </p>
                  </div>
                  <SettingSlider
                    label="Camera zone tolerance"
                    valueLabel={`${Math.round(settings.cameraTolerance * 100)}%`}
                    min={0.15}
                    max={0.6}
                    step={0.05}
                    value={settings.cameraTolerance}
                    onChange={(v) => setSettings((s) => ({ ...s, cameraTolerance: v }))}
                  />
                  <SettingSlider
                    label="Screen area slack"
                    valueLabel={`${Math.round(settings.screenTolerance * 100)}%`}
                    min={0.1}
                    max={0.8}
                    step={0.05}
                    value={settings.screenTolerance}
                    onChange={(v) => setSettings((s) => ({ ...s, screenTolerance: v }))}
                  />
                  <SettingSlider
                    label="Hold time before switching"
                    valueLabel={`${settings.dwellMs} ms`}
                    min={300}
                    max={1600}
                    step={100}
                    value={settings.dwellMs}
                    onChange={(v) => setSettings((s) => ({ ...s, dwellMs: v }))}
                  />
                  <SettingSlider
                    label="Responsiveness"
                    valueLabel={settings.smoothing.toFixed(2)}
                    min={0.1}
                    max={0.8}
                    step={0.05}
                    value={settings.smoothing}
                    onChange={(v) => setSettings((s) => ({ ...s, smoothing: v }))}
                  />
                  <Button variant="ghost" size="sm" onClick={resetAllSettings}>
                    Reset all settings
                  </Button>
                </section>

                <section className="space-y-3">
                  <h3 className="text-sm font-semibold">What each state means</h3>
                  <div className="space-y-3">
                    {(Object.keys(CLASSIFICATION_STYLES) as GazeClassification[]).map((key) => (
                      <div key={key} className="flex gap-2.5">
                        <span
                          className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${CLASSIFICATION_STYLES[key].dot}`}
                        />
                        <div className="space-y-0.5">
                          <p className="text-sm font-medium">{CLASSIFICATION_STYLES[key].label}</p>
                          <p className="text-xs text-muted-foreground">
                            {CLASSIFICATION_DESCRIPTIONS[key]}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setSettingsOpen(false)}>
                  Done
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </header>

        <div className="space-y-6">
          <Card>
            <CardContent className="space-y-4 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="gap-1">
                    <ListChecks className="h-3 w-3" />
                    {phase === "idle"
                      ? `${INTERVIEW_QUESTIONS.length} questions`
                      : `Question ${questionNumber} of ${INTERVIEW_QUESTIONS.length}`}
                  </Badge>
                  {phase === "preparing" && (
                    <Badge
                      variant="secondary"
                      className="border-indigo-500/40 bg-indigo-500/15 text-indigo-400"
                    >
                      Preparation
                    </Badge>
                  )}
                  {phase === "answering" && (
                    <Badge
                      variant="secondary"
                      className="border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                    >
                      <span className="mr-1 h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                      Analysis live
                    </Badge>
                  )}
                  {phase === "finished" && (
                    <Badge
                      variant="secondary"
                      className="gap-1 border-emerald-500/40 bg-emerald-500/15 text-emerald-400"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      Complete
                    </Badge>
                  )}
                </div>
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span className="min-w-[7rem] text-right tabular-nums">{timerLabel}</span>
                </div>
              </div>

              <div className="min-h-[5rem]">
                {phase === "idle" ? (
                  <>
                    <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
                      Mock interview practice
                    </h2>
                    <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
                      Answer one question at a time. A short prep countdown runs before each
                      answer, then gaze is analyzed on-device for up to {answerSeconds} seconds.
                    </p>
                  </>
                ) : phase === "finished" ? (
                  <>
                    <h2 className="text-lg font-semibold tracking-tight sm:text-xl">
                      Interview complete
                    </h2>
                    <p className="mt-1 max-w-3xl text-sm text-muted-foreground">
                      You completed all {INTERVIEW_QUESTIONS.length} questions. Review your gaze
                      metrics below.
                    </p>
                    <ol className="mt-4 grid gap-1.5 text-sm sm:grid-cols-2">
                      {INTERVIEW_QUESTIONS.map((q, index) => (
                        <li
                          key={index}
                          className="rounded-md border bg-muted/30 px-3 py-2 text-foreground"
                        >
                          <span className="font-medium text-muted-foreground">
                            Q{index + 1}.
                          </span>{" "}
                          {q}
                        </li>
                      ))}
                    </ol>
                  </>
                ) : (
                  <p className="text-lg font-semibold leading-snug tracking-tight sm:text-xl">
                    {question}
                  </p>
                )}
              </div>

              <div className="flex gap-1" aria-hidden="true">
                {INTERVIEW_QUESTIONS.map((_, index) => {
                  const completed = index < questionIndex || phase === "finished";
                  const active =
                    index === questionIndex && phase !== "idle" && phase !== "finished";
                  return (
                    <span
                      key={index}
                      className={`h-1.5 flex-1 rounded-full ${
                        completed ? "bg-primary" : active ? "bg-primary/50" : "bg-secondary"
                      }`}
                    />
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className="text-sm text-muted-foreground">{statusText}</p>
                  {phase === "idle" && startBlockedReason && (
                    <p className="text-xs text-muted-foreground">{startBlockedReason}</p>
                  )}
                  {interviewActive && (!running || !readings.faceDetected) && (
                    <p className="text-xs text-amber-500">
                      {!running
                        ? "Camera is off — gaze time is counted as untracked."
                        : "No face detected — this time is counted as untracked."}
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  {phase === "idle" && (
                    <Button onClick={startInterview} disabled={!canStartInterview}>
                      <Play className="h-4 w-4" />
                      Start mock interview
                    </Button>
                  )}
                  {phase === "preparing" && (
                    <Button onClick={startAnswering}>
                      <Play className="h-4 w-4" />
                      Start answering now
                    </Button>
                  )}
                  {phase === "answering" && (
                    <Button onClick={finishQuestion}>
                      {questionIndex === INTERVIEW_QUESTIONS.length - 1
                        ? "Finish interview"
                        : "Next Question"}
                      <ChevronRight className="h-4 w-4" />
                    </Button>
                  )}
                  {phase === "finished" && (
                    <Button
                      variant="outline"
                      onClick={startInterview}
                      disabled={!canStartInterview}
                    >
                      <RefreshCw className="h-4 w-4" />
                      Restart interview
                    </Button>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-hidden">
            <div className="relative aspect-video bg-black">
              <div className="absolute inset-0" style={{ transform: "scaleX(-1)" }}>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="absolute inset-0 h-full w-full object-cover"
                />
                <canvas
                  ref={canvasRef}
                  className="absolute inset-0 h-full w-full object-cover"
                />
              </div>

              {!running && !busy && (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 text-muted-foreground">
                  <Video className="h-10 w-10" />
                  <p className="max-w-xs text-center text-sm">
                    {status === "error"
                      ? "Camera stopped."
                      : "Start the camera to run landmark detection in your browser."}
                  </p>
                </div>
              )}
              {busy && (
                <div className="absolute inset-0 flex items-center justify-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-5 w-5 animate-spin" />
                  {status === "loading-model"
                    ? "Loading face landmarker model…"
                    : "Waiting for camera permission…"}
                </div>
              )}

              {phase === "preparing" && running && (
                <div className="absolute inset-0 flex items-center justify-center bg-black/40">
                  <div className="rounded-2xl border border-white/15 bg-black/60 px-6 py-5 text-center backdrop-blur">
                    <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/60">
                      Get ready
                    </p>
                    <p className="mt-1 text-4xl font-semibold tabular-nums text-white">
                      {Math.max(1, Math.ceil(remainingMs / 1000))}
                    </p>
                    <p className="mt-1 text-xs text-white/60">
                      Gaze scoring starts after the countdown
                    </p>
                  </div>
                </div>
              )}

              {calibrationUi && activeStep && running && (
                <div
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                  style={{ left: `${activeStep.x * 100}%`, top: `${activeStep.y * 100}%` }}
                >
                  <span
                    className={`absolute -inset-3 animate-ping rounded-full opacity-60 ${
                      calibrationUi.phase === "capture" ? "bg-emerald-400/40" : "bg-indigo-400/40"
                    }`}
                  />
                  <span
                    className={`relative block h-4 w-4 rounded-full border-2 ${
                      calibrationUi.phase === "capture"
                        ? "border-emerald-300 bg-emerald-400"
                        : "border-indigo-300 bg-indigo-400"
                    }`}
                  />
                </div>
              )}

              {running && (
                <div className="absolute left-3 top-3 flex items-center gap-2">
                  {style ? (
                    <span
                      className={`flex items-center gap-2 rounded-full border px-3 py-1 text-sm font-medium backdrop-blur ${style.className}`}
                    >
                      <span className={`h-2 w-2 rounded-full ${style.dot}`} />
                      {style.label}
                    </span>
                  ) : (
                    <Badge variant="secondary" className="backdrop-blur">
                      {readings.faceDetected
                        ? calibration
                          ? "Stabilizing…"
                          : "Needs calibration"
                        : "No face detected"}
                    </Badge>
                  )}
                </div>
              )}

              {phase === "answering" && running && (
                <div className="absolute right-3 top-3 hidden sm:block">
                  <span className="flex items-center gap-2 rounded-full border border-indigo-500/40 bg-indigo-500/15 px-3 py-1 text-sm font-medium text-indigo-300 backdrop-blur">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-indigo-400" />
                    Analyzing
                  </span>
                </div>
              )}

              {running && (
                <div className="absolute bottom-3 left-3 flex gap-2 text-[11px] text-white/70">
                  <span className="rounded bg-black/50 px-2 py-0.5 tabular-nums">
                    {readings.fps} fps
                  </span>
                  <span className="rounded bg-black/50 px-2 py-0.5">
                    {readings.faceDetected ? "face ✓" : "no face"}
                  </span>
                  <span className="rounded bg-black/50 px-2 py-0.5">
                    {readings.blinking ? "blink" : "eyes open"}
                  </span>
                </div>
              )}
            </div>

            <CardHeader className="pt-4">
              <CardTitle className="text-base">Approximate gaze direction</CardTitle>
              <CardDescription className="text-sm">
                Classifications are estimates from facial landmark geometry (head pose + iris
                offset), not calibrated eye tracking. Brief glances and blinks are ignored.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-2">
              {error && (
                <p className="rounded-md border border-red-500/40 bg-red-500/10 px-3 py-2 text-sm text-red-400">
                  {error}
                </p>
              )}
              {calibrationUi && activeStep && (
                <p className="text-sm text-muted-foreground">
                  Target {calibrationUi.stepIndex + 1}/{CALIBRATION_STEPS.length}:{" "}
                  <span className="font-medium text-foreground">{activeStep.label}</span>
                </p>
              )}
              <div className="flex flex-wrap items-center gap-2">
                {!running ? (
                  <Button onClick={start} disabled={busy}>
                    {busy ? (
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    ) : (
                      <Camera className="mr-2 h-4 w-4" />
                    )}
                    {status === "error" ? "Retry camera" : "Start camera"}
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={stop}>
                    <CameraOff className="mr-2 h-4 w-4" />
                    Stop camera
                  </Button>
                )}
                {calibrationUi ? (
                  <Button variant="outline" onClick={cancelCalibration}>
                    Cancel calibration
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    onClick={startCalibration}
                    disabled={!running || interviewActive}
                    title={
                      interviewActive
                        ? "Finish the interview before recalibrating"
                        : !running
                          ? "Start the camera first"
                          : undefined
                    }
                  >
                    <RefreshCw className="mr-2 h-4 w-4" />
                    {calibration ? "Recalibrate" : "Calibrate"}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">Live signals</CardTitle>
              <CardDescription className="text-sm">
                Unitless signal space (monotonic with direction, calibrated in settings).
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] md:items-center">
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-xs text-muted-foreground">Yaw signal</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums">
                      {readings.signals ? readings.signals.yaw.toFixed(3) : "—"}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-xs text-muted-foreground">Pitch signal</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums">
                      {readings.signals ? readings.signals.pitch.toFixed(3) : "—"}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col items-center md:items-end">
                  {calibration && readings.signals ? (
                    <>
                      <SignalMap
                        calibration={calibration}
                        settings={settings}
                        signals={readings.signals}
                      />
                      <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-sm border border-emerald-500/70 bg-emerald-500/20" />
                          Camera zone
                        </span>
                        <span className="flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-sm border border-amber-500/70 bg-amber-500/20" />
                          Screen area
                        </span>
                      </div>
                    </>
                  ) : (
                    <div className="flex min-h-[180px] w-full items-center justify-center rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
                      Run calibration to visualize the camera / screen zones.
                    </div>
                  )}
                </div>
              </div>

              {phase === "answering" && (
                <div className="mt-6 border-t pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-sm font-medium">This question</p>
                    <p className="text-xs text-muted-foreground">
                      {tracked > 0 ? `${formatClock(tracked)} tracked` : "Waiting for gaze data…"}
                    </p>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">Camera</p>
                      <p className="mt-1 text-lg font-semibold tabular-nums text-emerald-400">
                        {percentLabel(liveMetrics.cameraMs, tracked)}
                      </p>
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">Screen</p>
                      <p className="mt-1 text-lg font-semibold tabular-nums text-amber-400">
                        {percentLabel(liveMetrics.screenMs, tracked)}
                      </p>
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">Away</p>
                      <p className="mt-1 text-lg font-semibold tabular-nums text-red-400">
                        {percentLabel(liveMetrics.awayMs, tracked)}
                      </p>
                    </div>
                    <div className="rounded-lg border p-3">
                      <p className="text-xs text-muted-foreground">Blinks</p>
                      <p className="mt-1 text-lg font-semibold tabular-nums">
                        {liveMetrics.blinks}
                      </p>
                    </div>
                  </div>
                  <p className="mt-3 text-xs text-muted-foreground">
                    Live gaze score:{" "}
                    <span className={`font-medium ${scoreTone(liveScore)}`}>
                      {liveScore !== null ? `${liveScore}%` : "—"}
                    </span>{" "}
                    (camera 100%, screen 60%, away 0%)
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {phase === "finished" && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base">
                  <BarChart3 className="h-4 w-4" />
                  Interview results
                </CardTitle>
                <CardDescription className="text-sm">
                  Gaze score weights camera 100%, screen 60%, and away 0%, based on tracked time.
                  Results are kept in this tab only and are not saved; video and audio are never
                  recorded or uploaded.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-xs text-muted-foreground">Overall gaze score</p>
                    <p
                      className={`mt-1 text-2xl font-semibold tabular-nums ${scoreTone(
                        averageScore,
                      )}`}
                    >
                      {averageScore !== null ? `${averageScore}%` : "—"}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-xs text-muted-foreground">Questions completed</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums">
                      {results.length} / {INTERVIEW_QUESTIONS.length}
                    </p>
                  </div>
                  <div className="rounded-lg border bg-muted/30 p-4">
                    <p className="text-xs text-muted-foreground">Blinks counted</p>
                    <p className="mt-1 text-2xl font-semibold tabular-nums">{totalBlinks}</p>
                  </div>
                </div>

                <div className="space-y-2">
                  {results.map((result) => {
                    const resultTracked = trackedMs(result);
                    const resultTotal =
                      result.cameraMs +
                      result.screenMs +
                      result.awayMs +
                      result.untrackedMs;

                    return (
                      <div key={result.questionIndex} className="rounded-lg border p-3">
                        <div className="flex items-start justify-between gap-3">
                          <p className="text-sm font-medium">
                            <span className="text-muted-foreground">
                              Q{result.questionIndex + 1}.
                            </span>{" "}
                            {INTERVIEW_QUESTIONS[result.questionIndex]}
                          </p>
                          <span
                            className={`shrink-0 rounded-full border px-2 py-0.5 text-xs font-medium tabular-nums ${scoreTone(
                              result.score,
                            )}`}
                          >
                            {result.score !== null ? `${result.score}%` : "No data"}
                          </span>
                        </div>
                        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                          <span>Camera {percentLabel(result.cameraMs, resultTracked)}</span>
                          <span>Screen {percentLabel(result.screenMs, resultTracked)}</span>
                          <span>Away {percentLabel(result.awayMs, resultTracked)}</span>
                          <span>Tracked {percentLabel(resultTracked, resultTotal)}</span>
                          <span>Blinks {result.blinks}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <Button variant="outline" onClick={startInterview} disabled={!canStartInterview}>
                  <RefreshCw className="h-4 w-4" />
                  Restart interview
                </Button>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
