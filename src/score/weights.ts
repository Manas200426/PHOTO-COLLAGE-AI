import type { Subject } from '../types';

/** How much each kind of subject matters when choosing what to keep. */
export const IMPORTANCE: Record<Subject['kind'], number> = {
  face: 1.0,
  person: 0.7,
  pet: 0.7,
  object: 0.4,
  salient: 0.3,
};
