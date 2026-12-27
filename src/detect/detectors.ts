import { FaceDetector, ObjectDetector } from '@mediapipe/tasks-vision';
// Bundled with the app, so nothing is fetched from a CDN.
import wasmLoaderPath from '@mediapipe/tasks-vision/vision_wasm_internal.js?url';
import wasmBinaryPath from '@mediapipe/tasks-vision/vision_wasm_internal.wasm?url';

const wasm = { wasmLoaderPath, wasmBinaryPath };
const modelPath = (name: string) => `${import.meta.env.BASE_URL}models/${name}.tflite`;

/** CPU gives the same result for the same photo; GPU results can vary by device. */
const base = (name: string) => ({ modelAssetPath: modelPath(name), delegate: 'CPU' as const });

export type Detectors = { faces: FaceDetector[]; objects: ObjectDetector };

async function createDetectors(): Promise<Detectors> {
  const face = (name: string) =>
    FaceDetector.createFromOptions(wasm, { baseOptions: base(name), runningMode: 'IMAGE' });

  // One at a time: MediaPipe's WASM loader is shared and not safe to start in parallel.
  // Short range finds large faces, full range finds smaller ones.
  const short = await face('blaze_face_short_range');
  const full = await face('blaze_face_full_range');
  const objects = await ObjectDetector.createFromOptions(wasm, {
    baseOptions: base('efficientdet_lite0'),
    runningMode: 'IMAGE',
    scoreThreshold: 0.4,
    maxResults: 15,
  });
  return { faces: [short, full], objects };
}

let pending: Promise<Detectors> | undefined;

/** Loads the models once. A failed load can be retried. */
export function getDetectors(): Promise<Detectors> {
  pending ??= createDetectors().catch((error) => {
    pending = undefined;
    throw error;
  });
  return pending;
}
