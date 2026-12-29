import type { Box } from '../types';
import type { Candidate } from './candidates';

/**
 * For 4 or more photos there are too many arrangements to try them all. Layouts are
 * rows (or columns) of 1 to 4 photos each; the sizes follow one of three rules, and
 * the photos are swapped around for as long as that improves the score.
 */
export type Direction = 'rows' | 'columns';
export type Sizing = 'equal' | 'weighted' | 'fit';
export type Template = { direction: Direction; lines: number[] };
/** What sizing needs to know about a photo. */
export type Sized = { aspect: number; claim: number };

export const SIZINGS: Sizing[] = ['equal', 'weighted', 'fit'];
const MAX_PER_LINE = 4;
const MAX_LINES = 4;
const MIN_SIDE = 0.15; // of the canvas's shorter side
const MAX_PASSES = 4;

/** All ways to split `count` photos into lines, such as [2, 1, 1] for four. */
function compositions(count: number, lines: number): number[][] {
  if (count === 0) return [[]];
  if (lines === 0) return [];
  const list: number[][] = [];
  for (let first = 1; first <= Math.min(MAX_PER_LINE, count); first++) {
    for (const rest of compositions(count - first, lines - 1)) list.push([first, ...rest]);
  }
  return list;
}

export function templates(count: number): Template[] {
  return compositions(count, MAX_LINES).flatMap((lines) => [
    { direction: 'rows' as const, lines },
    { direction: 'columns' as const, lines },
  ]);
}

/** Turns weights into shares of 1, with none below `min`. */
export function shares(weights: number[], min: number): number[] {
  const pinned = new Set<number>();
  for (;;) {
    const free = weights.reduce((sum, w, i) => (pinned.has(i) ? sum : sum + w), 0);
    const room = 1 - pinned.size * min;
    const result = weights.map((w, i) => (pinned.has(i) ? min : (w / free) * room));
    const low = result.findIndex((share, i) => !pinned.has(i) && share < min - 1e-9);
    if (low === -1) return result;
    pinned.add(low);
  }
}

/** Cell rects for photos taken in `order`. */
export function place(
  { direction, lines }: Template,
  order: number[],
  photos: Sized[],
  sizing: Sizing,
  canvasAspect: number,
): Box[] {
  const rows = direction === 'rows';
  const groups: Sized[][] = [];
  let next = 0;
  for (const size of lines) {
    groups.push(order.slice(next, (next += size)).map((index) => photos[index]));
  }

  const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
  // How long a photo wants to be along its line, per unit of the line's thickness.
  const stretch = (p: Sized) => (rows ? p.aspect : 1 / p.aspect);
  const itemWeight = (p: Sized) => (sizing === 'equal' ? 1 : sizing === 'weighted' ? p.claim : stretch(p));
  const lineWeight = (group: Sized[]) =>
    sizing === 'equal' ? 1 : sizing === 'weighted' ? sum(group.map((p) => p.claim)) : 1 / sum(group.map(stretch));

  // The smallest share along x and along y, so that both are equal in pixels.
  const minX = MIN_SIDE * Math.min(1, 1 / canvasAspect);
  const minY = MIN_SIDE * Math.min(1, canvasAspect);

  const thickness = shares(groups.map(lineWeight), rows ? minY : minX);
  const rects: Box[] = [];
  let offset = 0;
  groups.forEach((group, line) => {
    let along = 0;
    for (const length of shares(group.map(itemWeight), rows ? minX : minY)) {
      rects.push(
        rows
          ? { x: along, y: offset, w: length, h: thickness[line] }
          : { x: offset, y: along, w: thickness[line], h: length },
      );
      along += length;
    }
    offset += thickness[line];
  });
  return rects;
}

/** The best order and sizing found for one template. */
export function bestForTemplate(
  template: Template,
  photos: Sized[],
  canvasAspect: number,
  score: (candidate: Candidate) => number,
): { candidate: Candidate; score: number } {
  let best: { candidate: Candidate; score: number } | undefined;

  for (const sizing of SIZINGS) {
    const make = (order: number[]): Candidate => ({
      id: `${template.direction}-${template.lines.join('')}:${order.join('')}:${sizing}`,
      order,
      rects: place(template, order, photos, sizing, canvasAspect),
    });
    let current = make(photos.map((_, i) => i));
    let currentScore = score(current);

    for (let pass = 0, improved = true; improved && pass < MAX_PASSES; pass++) {
      improved = false;
      for (let i = 0; i < photos.length; i++) {
        for (let j = i + 1; j < photos.length; j++) {
          const order = [...current.order];
          [order[i], order[j]] = [order[j], order[i]];
          const swapped = make(order);
          const value = score(swapped);
          if (value > currentScore + 1e-9) {
            current = swapped;
            currentScore = value;
            improved = true;
          }
        }
      }
    }
    if (!best || currentScore > best.score + 1e-9) best = { candidate: current, score: currentScore };
  }
  return best!;
}
