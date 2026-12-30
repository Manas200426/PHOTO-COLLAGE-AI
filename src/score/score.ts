import { mainHeads, type Head } from '../crop/chooseCrop';
import type { Box, Cell, Photo, Subject } from '../types';
import { BLUR_BASE, CROWD, EXTRA_HEAD, IMPORTANCE, MIN_VISIBLE, PENALTY_WEIGHTS, SCENERY, SQUEEZE, type Penalty } from './weights';

// Ranking scores the same photos many thousands of times.
const headCache = new WeakMap<Subject[], Head[]>();
function headsOf(subjects: Subject[]): Head[] {
  let heads = headCache.get(subjects);
  if (!heads) headCache.set(subjects, (heads = mainHeads(subjects)));
  return heads;
}

export type ScoredPhoto = Pick<Photo, 'id' | 'subjects'>;

export const area = (box: Box) => box.w * box.h;

/** The part of `box` that lies inside `crop`. */
function visible(box: Box, crop: Box): Box {
  const x = Math.max(box.x, crop.x);
  const y = Math.max(box.y, crop.y);
  return {
    x,
    y,
    w: Math.max(0, Math.min(box.x + box.w, crop.x + crop.w) - x),
    h: Math.max(0, Math.min(box.y + box.h, crop.y + crop.h) - y),
  };
}

export function cutShare(box: Box, crop: Box): number {
  const total = area(box);
  if (total === 0) return 0;
  const cut = 1 - area(visible(box, crop)) / total;
  return cut < 1e-9 ? 0 : cut;
}

/**
 * The worst-cut head, hair included, so one lost face in a group is not averaged away.
 * The square root makes even a small cut count.
 */
function faceCut(photos: ScoredPhoto[], cells: Cell[]): number {
  const cuts = cells.flatMap((cell, i) => headsOf(photos[i].subjects).map((head) => cutShare(head.withHair, cell.crop)));
  return Math.sqrt(Math.max(0, ...cuts));
}

/** Share of all person, pet and object area that is cropped out. */
function subjectCut(photos: ScoredPhoto[], cells: Cell[]): number {
  let total = 0;
  let cut = 0;
  cells.forEach((cell, i) => {
    for (const { kind, box } of photos[i].subjects) {
      if (kind !== 'person' && kind !== 'pet' && kind !== 'object') continue;
      total += area(box);
      cut += area(box) * cutShare(box, cell.crop);
    }
  });
  return total > 0 ? cut / total : 0;
}

/** Nothing in it was found: a view, rather than a picture of something. */
const isScenery = (subjects: Subject[]) => subjects.length > 0 && subjects.every((s) => s.kind === 'salient');

/** Average share of each photo that is thrown away, counting scenery for more. */
function cropLoss(photos: ScoredPhoto[], cells: Cell[]): number {
  const lost = cells.map(
    (cell, i) => Math.max(0, 1 - area(cell.crop)) * (isScenery(photos[i].subjects) ? SCENERY.cropLoss : 1),
  );
  return Math.min(1, lost.reduce((a, b) => a + b, 0) / cells.length);
}

/** How badly the most-cropped photo is cut down, whatever is left of its subject. */
function squeeze(cells: Cell[]): number {
  const worst = Math.max(0, ...cells.map((cell) => 1 - area(cell.crop)));
  return Math.min(1, Math.max(0, worst - SQUEEZE.free) / SQUEEZE.span);
}

/** Cells that show a blurred surround, charged more the more of the cell is blur. */
function blurFill(cells: Cell[]): number {
  const blurred = cells.map(({ rect, image }) =>
    image ? BLUR_BASE + (1 - BLUR_BASE) * (1 - area(image) / area(rect)) : 0,
  );
  // Not averaged over more than three cells: one blurred band is just as visible among nine.
  return Math.min(1, blurred.reduce((a, b) => a + b, 0) / Math.min(3, cells.length));
}

/** For each photo, how far its main subject falls short of being easy to see. Worst one counts. */
function smallSubject(photos: ScoredPhoto[], cells: Cell[]): number {
  const shortfalls = cells.map((cell, i) => {
    const real = photos[i].subjects.filter((s) => s.kind !== 'salient');
    const faces = real.filter((s) => s.kind === 'face');
    const candidates = faces.length > 0 ? faces : real;
    if (candidates.length === 0) return 0;

    // Side length on the canvas of the biggest one.
    const size = Math.max(
      ...candidates.map(({ box }) => {
        const shown = visible(box, cell.crop);
        const drawn = cell.image ?? cell.rect;
        return Math.sqrt((shown.w / cell.crop.w) * drawn.w * (shown.h / cell.crop.h) * drawn.h);
      }),
    );
    // With more than three photos every cell is smaller, so the bar drops with them.
    const crowding = Math.sqrt(Math.min(1, 3 / cells.length));
    return Math.max(0, 1 - size / (crowding * (faces.length > 0 ? MIN_VISIBLE.face : MIN_VISIBLE.other)));
  });
  return Math.max(0, ...shortfalls);
}

/** How strongly a photo deserves space: by what is in it, and how many heads. */
export function claimOnSpace(subjects: Subject[]): number {
  if (isScenery(subjects)) return SCENERY.claim;
  const best = Math.max(0, ...subjects.map((s) => IMPORTANCE[s.kind]));
  const heads = headsOf(subjects).length;
  return 1 + best + EXTRA_HEAD.weight * Math.min(EXTRA_HEAD.limit, Math.max(0, heads - 1));
}

/**
 * How far the most short-changed cell is below the share of canvas its photo deserves.
 * With many photos, also how far the greediest cell is above it.
 */
function imbalance(photos: ScoredPhoto[], cells: Cell[]): number {
  const claims = photos.map((photo) => claimOnSpace(photo.subjects));
  const total = claims.reduce((a, b) => a + b, 0);
  const ratios = cells.map((cell, i) => area(cell.rect) / (claims[i] / total));
  const shortfall = Math.max(0, ...ratios.map((ratio) => 1 - ratio));
  if (cells.length <= 3) return shortfall;
  const excess = Math.max(0, ...ratios.map((ratio) => ratio - CROWD.allowedExcess));
  return Math.min(1, Math.max(shortfall, excess));
}

/**
 * `photos[i]` is the photo shown in `cells[i]`.
 * The breakdown holds the points lost to each penalty.
 */
export function scoreCells(photos: ScoredPhoto[], cells: Cell[]) {
  const penalties: Record<Penalty, number> = {
    faceCut: faceCut(photos, cells),
    subjectCut: subjectCut(photos, cells),
    cropLoss: cropLoss(photos, cells),
    squeeze: squeeze(cells),
    smallSubject: smallSubject(photos, cells),
    imbalance: imbalance(photos, cells),
    blurFill: blurFill(cells),
  };

  const breakdown: Record<string, number> = {};
  let score = 100;
  for (const name of Object.keys(PENALTY_WEIGHTS) as Penalty[]) {
    const crowded = name === 'imbalance' && cells.length > 3;
    breakdown[name] = (crowded ? CROWD.imbalanceWeight : PENALTY_WEIGHTS[name]) * penalties[name];
    score -= breakdown[name];
  }
  return { score, breakdown };
}
