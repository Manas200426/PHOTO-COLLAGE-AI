import { chooseCrop } from '../crop/chooseCrop';
import { scoreCells } from '../score/score';
import type { Box, Layout, Photo } from '../types';
import { generateCandidates } from './candidates';

export type LayoutPhoto = Pick<Photo, 'id' | 'width' | 'height' | 'subjects'>;

/** Scores every candidate and returns the best ones that look different from each other. */
export function rankLayouts(photos: LayoutPhoto[], count = 3): Layout[] {
  // Many candidates share a photo and cell shape, so each crop is worked out once.
  const crops = new Map<string, Box>();
  const cropFor = (index: number, rect: Box) => {
    const { width, height, subjects } = photos[index];
    const aspect = rect.w / rect.h; // the canvas is square
    const key = `${index}:${aspect.toFixed(6)}`;
    let crop = crops.get(key);
    if (!crop) {
      crop = chooseCrop(width / height, aspect, subjects);
      crops.set(key, crop);
    }
    return crop;
  };

  const scored: Layout[] = generateCandidates().map((candidate) => {
    const shown = candidate.order.map((index) => photos[index]);
    const cells = candidate.rects.map((rect, i) => ({
      photoId: shown[i].id,
      rect,
      crop: cropFor(candidate.order[i], rect),
    }));
    return { id: candidate.id, cells, ...scoreCells(shown, cells) };
  });

  // Rounding first means tiny floating point differences count as ties, broken by id.
  const rounded = (score: number) => Math.round(score * 1e6);
  scored.sort((a, b) => rounded(b.score) - rounded(a.score) || (a.id < b.id ? -1 : 1));

  const best: Layout[] = [];
  for (const layout of scored) {
    if (best.length === count) break;
    if (best.every((chosen) => looksDifferent(chosen, layout))) best.push(layout);
  }
  return best;
}

/** How much a cell side has to change to be noticed, as a share of the canvas. */
const VISIBLE_CHANGE = 0.15;

/**
 * At least one photo has to get a clearly different cell shape or size. Mirrored
 * layouts and slightly moved splits look like the same collage.
 */
function looksDifferent(a: Layout, b: Layout): boolean {
  return a.cells.some((cell) => {
    const other = b.cells.find((c) => c.photoId === cell.photoId)!;
    return (
      Math.abs(cell.rect.w - other.rect.w) >= VISIBLE_CHANGE - 1e-9 ||
      Math.abs(cell.rect.h - other.rect.h) >= VISIBLE_CHANGE - 1e-9
    );
  });
}
