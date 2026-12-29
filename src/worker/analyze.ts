import type { LoadedPhoto } from '../load/loadPhotos';
import type { Layout, Subject } from '../types';
import type { AnalyzeRequest, WorkerMessage } from './messages';

/** Kept between runs, so the models load only once. */
let worker: Worker | undefined;

/** Detects and ranks layouts off the main thread, so the page stays responsive. One run at a time. */
export function analyze(
  photos: LoadedPhoto[],
  onProgress: (message: string) => void,
): Promise<{ subjects: Subject[][]; layouts: Layout[] }> {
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

    const request: AnalyzeRequest = {
      // The bitmaps are copied to the worker. The page keeps its own for drawing.
      bitmaps: photos.map((p) => p.detectionBitmap),
      photos: photos.map(({ id, width, height }) => ({ id, width, height })),
    };
    current.postMessage(request);
  });
}
