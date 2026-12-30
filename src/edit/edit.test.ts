import { describe, expect, it } from 'vitest';
import { rankLayouts } from '../layout/rankLayouts';
import { applyFrame } from '../layout/border';
import type { Layout } from '../types';
import { cellAt, panPhoto, swapPhotos } from './edit';

const photos = [0, 1].map((i) => ({ id: `${i}`, width: 4000, height: 2000, subjects: [] }));
const crop = { x: 0.375, y: 0, w: 0.25, h: 1 };
const layout: Layout = {
  id: 'columns',
  aspect: 1,
  score: 90,
  breakdown: {},
  cells: [0, 1].map((i) => ({ photoId: `${i}`, rect: { x: i / 2, y: 0, w: 0.5, h: 1 }, crop })),
};

describe('swapPhotos', () => {
  it('exchanges the photos but not the frames', () => {
    const swapped = swapPhotos(layout, 0, 1, photos);
    expect(swapped.cells.map((c) => c.photoId)).toEqual(['1', '0']);
    expect(swapped.cells.map((c) => c.rect)).toEqual(layout.cells.map((c) => c.rect));
    expect(swapped.edited).toBe(true);
  });
});

describe('panPhoto', () => {
  it('moves the crop against the drag and stops at the photo edge', () => {
    expect(panPhoto(layout, 0, 0.1, 0).cells[0].crop.x).toBeCloseTo(0.325);
    expect(panPhoto(layout, 0, 5, 5).cells[0].crop).toEqual({ x: 0, y: 0, w: 0.25, h: 1 });
  });

  it('keeps the chosen spot when spacing is added', () => {
    const moved = panPhoto(layout, 0, 5, 0);
    const after = applyFrame(moved, photos, { gap: 0.025, side: 0 }).cells[0].crop;
    const before = moved.cells[0].crop;
    expect(after.x).toBeLessThan(0.02);
    expect(after.x + after.w / 2).toBeCloseTo(before.x + before.w / 2, 1);
  });
});

describe('cellAt', () => {
  it('finds the cell under a point', () => {
    expect(cellAt(layout, 0.75, 0.5)).toBe(1);
    expect(cellAt(layout, 2, 2)).toBe(-1);
  });

  it('works on a ranked layout', () => {
    expect(cellAt(rankLayouts(photos)[0], 0.01, 0.01)).toBeGreaterThanOrEqual(0);
  });
});
