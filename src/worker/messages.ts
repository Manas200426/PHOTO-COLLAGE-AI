import type { LayoutPhoto } from '../layout/rankLayouts';
import type { Layout, Subject } from '../types';

export type AnalyzeRequest = {
  /** The downscaled copies, in the same order as `photos`. */
  bitmaps: ImageBitmap[];
  photos: Omit<LayoutPhoto, 'subjects'>[];
};

export type WorkerMessage =
  | { type: 'progress'; message: string }
  | { type: 'done'; subjects: Subject[][]; layouts: Layout[] }
  | { type: 'error'; message: string };
