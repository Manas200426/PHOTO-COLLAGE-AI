import type { LayoutPhoto } from '../layout/rankLayouts';
import type { Layout, Subject } from '../types';

export type AnalyzeRequest = {
  type: 'analyze';
  /** The downscaled copies, in the same order as `photos`. */
  bitmaps: ImageBitmap[];
  photos: Omit<LayoutPhoto, 'subjects'>[];
  /** Canvas width / height. */
  aspect: number;
};

/** Arranges already analyzed photos again, for another canvas shape. */
export type RankRequest = { type: 'rank'; photos: LayoutPhoto[]; aspect: number };

export type WorkerRequest = AnalyzeRequest | RankRequest;

export type WorkerMessage =
  | { type: 'progress'; message: string }
  | { type: 'done'; subjects: Subject[][]; looks?: number[][]; layouts: Layout[] }
  | { type: 'error'; message: string };
