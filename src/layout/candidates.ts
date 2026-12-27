import type { Box } from '../types';

export type Structure = 'columns' | 'rows' | 'big-left' | 'big-right' | 'big-top' | 'big-bottom';

export type Candidate = {
  /** Unique, and the same from run to run. */
  id: string;
  structure: Structure;
  /** Which photo (by index) goes in each rect. */
  order: number[];
  rects: Box[];
};

// Splits are counted in twentieths (steps of 0.05) so that no rounding errors build up.
const UNITS = 20;
const MIN_UNITS = 5; // no cell side below 0.25

const ORDERS = [
  [0, 1, 2],
  [0, 2, 1],
  [1, 0, 2],
  [1, 2, 0],
  [2, 0, 1],
  [2, 1, 0],
];

const rect = (x: number, y: number, w: number, h: number): Box => ({
  x: x / UNITS,
  y: y / UNITS,
  w: w / UNITS,
  h: h / UNITS,
});

const transpose = ({ x, y, w, h }: Box): Box => ({ x: y, y: x, w: h, h: w });

type Shape = { structure: Structure; splits: [number, number]; rects: Box[] };

function shapes(): Shape[] {
  const list: Shape[] = [];

  for (let a = MIN_UNITS; a <= UNITS - 2 * MIN_UNITS; a++) {
    for (let b = MIN_UNITS; a + b <= UNITS - MIN_UNITS; b++) {
      const columns = [rect(0, 0, a, UNITS), rect(a, 0, b, UNITS), rect(a + b, 0, UNITS - a - b, UNITS)];
      list.push({ structure: 'columns', splits: [a, b], rects: columns });
      list.push({ structure: 'rows', splits: [a, b], rects: columns.map(transpose) });
    }
  }

  // The first rect is the big one, spanning the whole canvas in one direction.
  for (let main = MIN_UNITS; main <= UNITS - MIN_UNITS; main++) {
    for (let sub = MIN_UNITS; sub <= UNITS - MIN_UNITS; sub++) {
      const rest = UNITS - main;
      const left = [rect(0, 0, main, UNITS), rect(main, 0, rest, sub), rect(main, sub, rest, UNITS - sub)];
      const right = [rect(rest, 0, main, UNITS), rect(0, 0, rest, sub), rect(0, sub, rest, UNITS - sub)];
      list.push({ structure: 'big-left', splits: [main, sub], rects: left });
      list.push({ structure: 'big-right', splits: [main, sub], rects: right });
      list.push({ structure: 'big-top', splits: [main, sub], rects: left.map(transpose) });
      list.push({ structure: 'big-bottom', splits: [main, sub], rects: right.map(transpose) });
    }
  }

  return list;
}

/** Every structure and split, with every assignment of the three photos to cells. */
export function generateCandidates(): Candidate[] {
  return shapes().flatMap(({ structure, splits, rects }) =>
    ORDERS.map((order) => ({
      id: `${structure}:${order.join('')}:${splits.join('-')}`,
      structure,
      order,
      rects,
    })),
  );
}
