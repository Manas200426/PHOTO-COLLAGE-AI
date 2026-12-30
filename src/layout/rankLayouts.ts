import { claimOnSpace, scoreCells } from '../score/score';
import type { Box, Layout, Photo } from '../types';
import { generateCandidates, type Candidate } from './candidates';
import { fitPhoto, placeCell, type Fit } from './fitCell';
import { bestForTemplate, templates } from './grid';

export type LayoutPhoto = Pick<Photo, 'id' | 'width' | 'height' | 'subjects' | 'look'>;

/** Scores candidates and returns the best ones that look different from each other. */
export function rankLayouts(photos: LayoutPhoto[], canvasAspect = 1, count = 3): Layout[] {
  // Many candidates share a photo and cell shape, so each crop is worked out once.
  const fits = new Map<string, Fit>();
  const fitFor = (index: number, rect: Box, decimals: number) => {
    const aspect = (rect.w / rect.h) * canvasAspect;
    const key = `${index}:${aspect.toFixed(decimals)}`;
    let fit = fits.get(key);
    if (!fit) {
      fit = fitPhoto(photos[index], aspect);
      fits.set(key, fit);
    }
    return fit;
  };

  const build = ({ id, order, rects }: Candidate, decimals: number): Layout => {
    const shown = order.map((index) => photos[index]);
    const cells = rects.map((rect, i) => placeCell(shown[i].id, rect, fitFor(order[i], rect, decimals)));
    return { id, aspect: canvasAspect, cells, ...scoreCells(shown, cells, canvasAspect) };
  };

  let scored: Layout[];
  if (photos.length <= 3) {
    scored = generateCandidates(photos.length as 2 | 3, canvasAspect).map((c) => build(c, 6));
  } else {
    const sized = photos.map((p) => ({ aspect: p.width / p.height, claim: claimOnSpace(p.subjects) }));
    // The search reuses crops of nearly the same shape; the winners are then redone exactly.
    scored = templates(photos.length).map((template) => {
      const { candidate } = bestForTemplate(template, sized, canvasAspect, (c) => build(c, 2).score);
      fits.clear();
      return build(candidate, 6);
    });
  }

  // Rounding first means tiny floating point differences count as ties, broken by id.
  const rounded = (score: number) => Math.round(score * 1e6);
  scored.sort((a, b) => rounded(b.score) - rounded(a.score) || (a.id < b.id ? -1 : 1));

  // Smaller cells on a busier canvas make smaller changes noticeable.
  return pickDifferent(scored, count, photos.length <= 3 ? 0.15 : 0.1);
}

/** A choice is only offered for its variety if it scores within this of the best one. */
const VARIETY_MARGIN = 12;
/** A photo with this much of the canvas reads as the main one. */
const MAIN_SHARE = 0.45;

/** Columns, rows, one big at the side, one big above or below, or a grid template. */
function family({ id }: Layout): string {
  const name = id.split(':')[0];
  if (name === 'big-left' || name === 'big-right') return 'big-side';
  if (name === 'big-top' || name === 'big-bottom') return 'big-stack';
  return name;
}

function mainPhoto({ cells }: Layout): string | undefined {
  return cells.find(({ rect }) => rect.w * rect.h >= MAIN_SHARE - 1e-9)?.photoId;
}

/**
 * The best layout, then others that are as unlike it as can be had without giving up
 * much score: first a different arrangement, then a different main photo, and at
 * least a clearly different size.
 */
function pickDifferent(scored: Layout[], count: number, change: number): Layout[] {
  const best = scored.slice(0, 1);
  if (best.length === 0) return best;
  const floor = best[0].score - VARIETY_MARGIN;
  const tiers: ((layout: Layout) => boolean)[] = [
    // One with a big main photo, if the best has none.
    (l) => l.score >= floor && mainPhoto(l) !== undefined && best.every((c) => mainPhoto(c) === undefined),
    (l) => l.score >= floor && best.every((c) => family(c) !== family(l)),
    (l) => l.score >= floor && best.every((c) => mainPhoto(c) !== mainPhoto(l)),
    () => true,
  ];
  while (best.length < count) {
    let next: Layout | undefined;
    for (const wanted of tiers) {
      next = scored.find((l) => wanted(l) && best.every((chosen) => looksDifferent(chosen, l, change)));
      if (next) break;
    }
    if (!next) break;
    best.push(next);
  }
  return best.sort((a, b) => scored.indexOf(a) - scored.indexOf(b));
}

/**
 * At least one photo has to get a clearly different cell shape or size. Mirrored
 * layouts and slightly moved splits look like the same collage.
 */
function looksDifferent(a: Layout, b: Layout, change: number): boolean {
  return a.cells.some((cell) => {
    const other = b.cells.find((c) => c.photoId === cell.photoId)!;
    return (
      Math.abs(cell.rect.w - other.rect.w) >= change - 1e-9 || Math.abs(cell.rect.h - other.rect.h) >= change - 1e-9
    );
  });
}
