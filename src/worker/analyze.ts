import type { LoadedPhoto } from '../load/loadPhotos';
import type { Layout, Subject } from '../types';
import type { WorkerMessage, WorkerRequest } from './messages';

/** Kept between runs, so the models load only once. */
let worker: Worker | undefined;

type Result = { subjects: Subject[][]; looks?: number[][]; layouts: Layout[] };

/** Runs one job off the main thread, so the page stays responsive. One job at a time. */
function run(request: WorkerRequest, onProgress: (message: string) => void): Promise<Result> {
  worker ??= new Worker(new URL('./analyze.worker.ts', import.meta.url), { type: 'module' });
  const current = worker;

  return new Promise((resolve, reject) => {
    current.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
      if (data.type === 'progress') onProgress(data.message);
      else if (data.type === 'done') resolve(data);
      else reject(new Error(data.message));
    };
    current.onerror = () => {
      // Start afresh next time.
      current.terminate();
      worker = undefined;
      reject(new Error('Could not analyze these photos.'));
    };
    // Bitmaps are copied to the worker. The page keeps its own for drawing.
    current.postMessage(request);
  });
}

const sizeOnly = ({ id, width, height }: LoadedPhoto) => ({ id, width, height });

/** Finds what is in each photo and ranks layouts for a canvas shape. */
export function analyze(photos: LoadedPhoto[], aspect: number, onProgress: (message: string) => void) {
  const bitmaps = photos.map((p) => p.detectionBitmap);
  return run({ type: 'analyze', bitmaps, photos: photos.map(sizeOnly), aspect }, onProgress);
}

/** Ranks layouts again without looking at the photos again. */
export function rearrange(photos: LoadedPhoto[], aspect: number, onProgress: (message: string) => void) {
  const analyzed = photos.map((p) => ({ ...sizeOnly(p), subjects: p.subjects, look: p.look }));
  return run({ type: 'rank', photos: analyzed, aspect }, onProgress);
}
