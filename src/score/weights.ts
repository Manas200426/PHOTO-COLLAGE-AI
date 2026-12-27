import type { Subject } from '../types';

/** How much each kind of subject matters when choosing what to keep. */
export const IMPORTANCE: Record<Subject['kind'], number> = {
  face: 1.0,
  person: 0.7,
  pet: 0.7,
  object: 0.4,
  salient: 0.3,
};

/** Points a layout loses when a penalty is at its worst (1). These are first guesses. */
export const PENALTY_WEIGHTS = {
  faceCut: 40,
  subjectCut: 25,
  cropLoss: 20,
  smallSubject: 10,
  imbalance: 5,
};

export type Penalty = keyof typeof PENALTY_WEIGHTS;

/** A subject smaller than this (side length as a share of the canvas) is hard to see. */
export const MIN_VISIBLE = { face: 0.08, other: 0.2 };

/** Extra claim on space for each head after the first, up to the limit. */
export const EXTRA_HEAD = { weight: 0.25, limit: 4 };
