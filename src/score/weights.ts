import type { Subject } from '../types';

/** How much each kind of subject matters when choosing what to keep. */
export const IMPORTANCE: Record<Subject['kind'], number> = {
  face: 1.0,
  person: 0.7,
  pet: 0.7,
  object: 0.4,
  focus: 1.0,
  salient: 0.3,
};

/** Points a layout loses when a penalty is at its worst (1). These are first guesses. */
export const PENALTY_WEIGHTS = {
  faceCut: 40,
  subjectCut: 25,
  cropLoss: 20,
  squeeze: 20,
  smallSubject: 10,
  imbalance: 5,
  blurFill: 80,
  narrow: 15,
  lookalikes: 8,
};

export type Penalty = keyof typeof PENALTY_WEIGHTS;

/**
 * cropLoss is an average, so one photo squeezed into a strip can hide behind two that
 * fit well. The most-cropped photo is charged for what it loses beyond `free`, in
 * full at `free + span`.
 */
export const SQUEEZE = { free: 0.4, span: 0.4 };

/** A subject smaller than this (side length as a share of the canvas) is hard to see. */
export const MIN_VISIBLE = { face: 0.08, other: 0.2 };

/** Extra claim on space for each head after the first, up to the limit. */
export const EXTRA_HEAD = { weight: 0.25, limit: 4 };

/**
 * A crop that cuts more than this share of one of these is given up, and the whole
 * photo is shown instead. Bodies, legs and arms may be trimmed.
 */
export const MAX_CUT = { face: 0.05, hair: 0.25, head: 0.15, pet: 0.25, focus: 0.05 };

/** Part of the blur penalty charged for any blurred cell, however thin the blur. */
export const BLUR_BASE = 0.7;

/**
 * A cropped photo in a cell whose short side is under `limit` of its long side looks
 * squeezed. Charged in full `span` below that.
 */
export const NARROW = { limit: 0.5, span: 0.2 };

/**
 * Photos that look alike should not be neighbors. Two group photos count as alike, as
 * do two whose thumbnails differ by less than `difference` (of 255) on average.
 * Neighbors of clearly different size count for `unequal` as much as twins.
 */
export const ALIKE = { groupFaces: 3, difference: 22, unequalRatio: 1.5, unequal: 0.4 };

/**
 * With more than three photos, uneven sizes are what spoils a collage, so imbalance
 * weighs more and also covers a cell far bigger than its photo deserves.
 */
export const CROWD = { imbalanceWeight: 20, allowedExcess: 2 };

/**
 * Scenery (no people, pets, objects or standout thing) has no one part to keep, so
 * cropping it away counts for more and it asks for more space.
 */
export const SCENERY = { cropLoss: 2, claim: 1.6 };
