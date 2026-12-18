import type { FaceLandmarker as FaceLandmarkerType } from "@mediapipe/tasks-vision";

const WASM_BASE_URL = "/mediapipe/wasm";
const MODEL_URL = "/mediapipe/face_landmarker.task";

export interface LandmarkConnection {
  start: number;
  end: number;
}

let landmarkerPromise: Promise<FaceLandmarkerType> | null = null;
let connections: { contours: LandmarkConnection[]; iris: LandmarkConnection[] } | null = null;

async function create(): Promise<FaceLandmarkerType> {
  const { FilesetResolver, FaceLandmarker } = await import("@mediapipe/tasks-vision");
  const fileset = await FilesetResolver.forVisionTasks(WASM_BASE_URL);

  const options = {
    baseOptions: {
      modelAssetPath: MODEL_URL,
      delegate: "GPU" as const,
    },
    runningMode: "VIDEO" as const,
    numFaces: 1,
    outputFaceBlendshapes: true,
  };

  try {
    return await FaceLandmarker.createFromOptions(fileset, options);
  } catch {
    return FaceLandmarker.createFromOptions(fileset, {
      ...options,
      baseOptions: { ...options.baseOptions, delegate: "CPU" as const },
    });
  }
}

/** Shared across start/stop cycles so the ~3.7 MB model is only fetched once. */
export function getFaceLandmarker(): Promise<FaceLandmarkerType> {
  if (!landmarkerPromise) {
    landmarkerPromise = create().catch((error) => {
      landmarkerPromise = null;
      throw error;
    });
  }
  return landmarkerPromise;
}

export async function getLandmarkConnections() {
  if (!connections) {
    const { FaceLandmarker } = await import("@mediapipe/tasks-vision");
    connections = {
      contours: FaceLandmarker.FACE_LANDMARKS_CONTOURS,
      iris: [
        ...FaceLandmarker.FACE_LANDMARKS_LEFT_IRIS,
        ...FaceLandmarker.FACE_LANDMARKS_RIGHT_IRIS,
      ],
    };
  }
  return connections;
}
