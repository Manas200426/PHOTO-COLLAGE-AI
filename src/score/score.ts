import { mainHeads, type Head } from '../crop/chooseCrop';
import type { Box, Cell, Photo, Subject } from '../types';
import { ALIKE, BLUR_BASE, CROWD, EXTRA_HEAD, IMPORTANCE, MIN_VISIBLE, NARROW, PENALTY_WEIGHTS, SCENERY, SQUEEZE, type Penalty } from './weights';

// Ranking scores the same photos many thousands of times.
const headCache = new WeakMap<Subject[], Head[]>();
function headsOf(subjects: Subject[]): Head[] {
  let heads = headCache.get(subjects);
  if (!heads) headCache.set(subjects, (heads = mainHeads(subjects)));
  return heads;
}

export type ScoredPhoto = Pick<Photo, 'id' | 'subjects' | 'look'>;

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

/** The most squeezed-looking cell: long and thin, with its photo cropped to fit. */
function narrow(cells: Cell[], canvasAspect: number): number {
  const shortfalls = cells.map(({ rect, crop }) => {
    if (area(crop) > 0.95) return 0;
    const shape = (rect.w / rect.h) * canvasAspect;
    return (NARROW.limit - Math.min(shape, 1 / shape)) / NARROW.span;
  });
  return Math.min(1, Math.max(0, ...shortfalls));
}

const isGroup = (subjects: Subject[]) => headsOf(subjects).filter((h) => h.isFace).length >= ALIKE.groupFaces;

function alike(a: ScoredPhoto, b: ScoredPhoto): boolean {
  if (isGroup(a.subjects) && isGroup(b.subjects)) return true;
  if (!a.look || !b.look) return false;
  const difference = a.look.reduce((sum, value, i) => sum + Math.abs(value - b.look![i]), 0) / a.look.length;
  return difference < ALIKE.difference;
}

/** Whether two cells share a stretch of edge. */
function touching(a: Box, b: Box): boolean {
  const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return (Math.abs(overlapX) < 1e-6 && overlapY > 1e-6) || (Math.abs(overlapY) < 1e-6 && overlapX > 1e-6);
}

/** The worst pair of similar photos placed next to each other. */
function lookalikes(photos: ScoredPhoto[], cells: Cell[]): number {
  let worst = 0;
  for (let i = 0; i < cells.length; i++) {
    for (let j = i + 1; j < cells.length; j++) {
      if (!touching(cells[i].rect, cells[j].rect) || !alike(photos[i], photos[j])) continue;
      const [small, big] = [area(cells[i].rect), area(cells[j].rect)].sort((a, b) => a - b);
      worst = Math.max(worst, big / small >= ALIKE.unequalRatio ? ALIKE.unequal : 1);
    }
  }
  return worst;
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
export function scoreCells(photos: ScoredPhoto[], cells: Cell[], canvasAspect = 1) {
  const penalties: Record<Penalty, number> = {
    faceCut: faceCut(photos, cells),
    subjectCut: subjectCut(photos, cells),
    cropLoss: cropLoss(photos, cells),
    squeeze: squeeze(cells),
    smallSubject: smallSubject(photos, cells),
    imbalance: imbalance(photos, cells),
    blurFill: blurFill(cells),
    narrow: narrow(cells, canvasAspect),
    // With only two photos there is no keeping them apart.
    lookalikes: cells.length > 2 ? lookalikes(photos, cells) : 0,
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
