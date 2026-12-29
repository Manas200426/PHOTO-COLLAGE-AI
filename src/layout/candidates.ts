import type { Box } from '../types';

export type Candidate = {
  /** Unique, and the same from run to run. */
  id: string;
  /** Which photo (by index) goes in each rect. */
  order: number[];
  rects: Box[];
};

// Splits are counted in twentieths (steps of 0.05) so that no rounding errors build up.
const UNITS = 20;
const MIN_SIDE = 0.25; // of the canvas's shorter side

const rect = (x: number, y: number, w: number, h: number): Box => ({
  x: x / UNITS,
  y: y / UNITS,
  w: w / UNITS,
  h: h / UNITS,
});

const transpose = ({ x, y, w, h }: Box): Box => ({ x: y, y: x, w: h, h: w });

type Shape = { structure: string; splits: number[]; rects: Box[] };

function permutations(n: number): number[][] {
  if (n === 0) return [[]];
  return permutations(n - 1).flatMap((rest) =>
    Array.from({ length: n }, (_, at) => [...rest.slice(0, at), n - 1, ...rest.slice(at)]),
  );
}

/** Two cells side by side or stacked. `min` is the smallest side along the split. */
function halves(min: number): { splits: number[]; rects: Box[] }[] {
  const list = [];
  for (let a = min; a <= UNITS - min; a++) {
    list.push({ splits: [a], rects: [rect(0, 0, a, UNITS), rect(a, 0, UNITS - a, UNITS)] });
  }
  return list;
}

/** Three parallel strips. */
function strips(min: number) {
  const list = [];
  for (let a = min; a <= UNITS - 2 * min; a++) {
    for (let b = min; a + b <= UNITS - min; b++) {
      const rects = [rect(0, 0, a, UNITS), rect(a, 0, b, UNITS), rect(a + b, 0, UNITS - a - b, UNITS)];
      list.push({ splits: [a, b], rects });
    }
  }
  return list;
}

/** One big cell on one side, two on the other. The first rect is the big one. */
function bigAndTwo(minMain: number, minSub: number, bigFirst: boolean) {
  const list = [];
  for (let main = minMain; main <= UNITS - minMain; main++) {
    for (let sub = minSub; sub <= UNITS - minSub; sub++) {
      const rest = UNITS - main;
      const [bigX, smallX] = bigFirst ? [0, main] : [rest, 0];
      const rects = [rect(bigX, 0, main, UNITS), rect(smallX, 0, rest, sub), rect(smallX, sub, rest, UNITS - sub)];
      list.push({ splits: [main, sub], rects });
    }
  }
  return list;
}

function shapes(count: 2 | 3, canvasAspect: number): Shape[] {
  // The smallest width and height in units. They differ on a canvas that is not square.
  const minUnits = (shortOverAxis: number) => Math.ceil(MIN_SIDE * Math.min(1, shortOverAxis) * UNITS - 1e-9);
  const minX = minUnits(1 / canvasAspect);
  const minY = minUnits(canvasAspect);
  const named = (structure: string, list: { splits: number[]; rects: Box[] }[], turned = false): Shape[] =>
    list.map(({ splits, rects }) => ({ structure, splits, rects: turned ? rects.map(transpose) : rects }));

  if (count === 2) return [...named('columns', halves(minX)), ...named('rows', halves(minY), true)];
  return [
    ...named('columns', strips(minX)),
    ...named('rows', strips(minY), true),
    ...named('big-left', bigAndTwo(minX, minY, true)),
    ...named('big-right', bigAndTwo(minX, minY, false)),
    ...named('big-top', bigAndTwo(minY, minX, true), true),
    ...named('big-bottom', bigAndTwo(minY, minX, false), true),
  ];
}

/** For 2 or 3 photos: every structure and split, with every assignment of photos to cells. */
export function generateCandidates(count: 2 | 3, canvasAspect = 1): Candidate[] {
  const orders = permutations(count);
  return shapes(count, canvasAspect).flatMap(({ structure, splits, rects }) =>
    orders.map((order) => ({ id: `${structure}:${order.join('')}:${splits.join('-')}`, order, rects })),
  );
}
