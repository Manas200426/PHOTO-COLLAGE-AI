import { describe, expect, it } from 'vitest';
import type { Subject } from '../types';
import { generateCandidates } from './candidates';
import { rankLayouts, type LayoutPhoto } from './rankLayouts';

const photo = (id: string, width: number, height: number, subjects: Subject[] = []): LayoutPhoto => ({
  id,
  width,
  height,
  subjects,
});

const face: Subject = { kind: 'face', box: { x: 0.4, y: 0.2, w: 0.2, h: 0.25 }, confidence: 0.9 };

const trio = [photo('a', 4000, 3000, [face]), photo('b', 3000, 4000, [face]), photo('c', 3000, 4000)];

describe('generateCandidates', () => {
  const candidates = generateCandidates(3);

  it('covers every structure, split and photo order, with unique ids', () => {
    // 21 column + 21 row splits, 121 splits for each "big" structure, times 6 orders.
    expect(candidates).toHaveLength((21 * 2 + 121 * 4) * 6);
    expect(new Set(candidates.map((c) => c.id)).size).toBe(candidates.length);
  });

  it('fills the canvas with no cell side below 0.25', () => {
    for (const { rects } of candidates) {
      expect(rects.reduce((sum, r) => sum + r.w * r.h, 0)).toBeCloseTo(1);
      for (const r of rects) {
        expect(Math.min(r.w, r.h)).toBeGreaterThanOrEqual(0.25);
        expect(Math.max(r.x + r.w, r.y + r.h)).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('rankLayouts', () => {
  const top = rankLayouts(trio);

  it('returns three layouts, best first, each using every photo once', () => {
    expect(top).toHaveLength(3);
    expect(top[0].score).toBeGreaterThanOrEqual(top[1].score);
    expect(top[1].score).toBeGreaterThanOrEqual(top[2].score);
    for (const layout of top) expect(layout.cells.map((c) => c.photoId).sort()).toEqual(['a', 'b', 'c']);
  });

  it('gives the same result every time', () => {
    expect(rankLayouts(trio)).toEqual(top);
  });

  it('does not offer mirrored or barely moved copies', () => {
    const shapes = top.map((layout) =>
      [...layout.cells]
        .sort((a, b) => a.photoId.localeCompare(b.photoId))
        .map(({ rect }) => [rect.w, rect.h]),
    );
    for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) {
      const changes = shapes[i].flatMap((sides, p) => sides.map((side, k) => Math.abs(side - shapes[j][p][k])));
      expect(Math.max(...changes)).toBeGreaterThan(0.14);
    }
  });

  it('gives a landscape photo the wide cell', () => {
    const [best] = rankLayouts([photo('wide', 2000, 1000), photo('p1', 1000, 2000), photo('p2', 1000, 2000)]);
    const cell = best.cells.find((c) => c.photoId === 'wide')!;
    expect(cell.rect.w).toBeGreaterThan(cell.rect.h);
  });
});
