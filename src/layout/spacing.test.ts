import { describe, expect, it } from 'vitest';
import type { Layout } from '../types';
import { applySpacing } from './spacing';

const photos = [0, 1, 2].map((i) => ({ id: `${i}`, width: 4000, height: 3000, subjects: [] }));
const full = { x: 0, y: 0, w: 1, h: 1 };
const layout: Layout = {
  id: 'columns',
  score: 90,
  breakdown: {},
  aspect: 1,
  cells: [0, 1, 2].map((i) => ({ photoId: `${i}`, rect: { x: i / 3, y: 0, w: 1 / 3, h: 1 }, crop: full })),
};

describe('applySpacing', () => {
  it('leaves the layout alone with no gap', () => {
    expect(applySpacing(layout, photos, 0)).toBe(layout);
  });

  it('puts equal gaps between cells and around the edge', () => {
    const [a, b, c] = applySpacing(layout, photos, 0.02).cells.map((cell) => cell.rect);
    expect(a.x).toBeCloseTo(0.02);
    expect(a.y).toBeCloseTo(0.02);
    expect(b.x - (a.x + a.w)).toBeCloseTo(0.02);
    expect(c.x - (b.x + b.w)).toBeCloseTo(0.02);
    expect(c.x + c.w).toBeCloseTo(0.98);
    expect(a.y + a.h).toBeCloseTo(0.98);
  });

  it('recrops to the new cell shape, so nothing is stretched', () => {
    for (const { rect, crop } of applySpacing(layout, photos, 0.025).cells) {
      expect((crop.w * 4000) / (crop.h * 3000)).toBeCloseTo(rect.w / rect.h);
    }
  });
});
