import { describe, expect, it } from 'vitest';
import type { Layout } from '../types';
import { applyFrame, NO_FRAME } from './border';

const photos = [0, 1, 2].map((i) => ({ id: `${i}`, width: 4000, height: 3000, subjects: [] }));
const full = { x: 0, y: 0, w: 1, h: 1 };
const layout: Layout = {
  id: 'columns',
  score: 90,
  breakdown: {},
  aspect: 1,
  cells: [0, 1, 2].map((i) => ({ photoId: `${i}`, rect: { x: i / 3, y: 0, w: 1 / 3, h: 1 }, crop: full })),
};
const notStretched = (result: Layout, aspect: number) => {
  for (const { rect, crop } of result.cells) {
    expect((crop.w * 4000) / (crop.h * 3000)).toBeCloseTo((rect.w / rect.h) * aspect);
  }
};

describe('applyFrame', () => {
  it('leaves the layout alone with no border', () => {
    expect(applyFrame(layout, photos, NO_FRAME)).toBe(layout);
  });

  it('puts equal gaps between cells and around the edge', () => {
    const [a, b, c] = applyFrame(layout, photos, { gap: 0.02, side: 0 }).cells.map((cell) => cell.rect);
    expect(a.x).toBeCloseTo(0.02);
    expect(a.y).toBeCloseTo(0.02);
    expect(b.x - (a.x + a.w)).toBeCloseTo(0.02);
    expect(c.x - (b.x + b.w)).toBeCloseTo(0.02);
    expect(c.x + c.w).toBeCloseTo(0.98);
    expect(a.y + a.h).toBeCloseTo(0.98);
  });

  it('gives each photo a print with a wider bottom edge, also on a tall canvas', () => {
    const tall = { ...layout, aspect: 9 / 16 };
    const result = applyFrame(tall, photos, { gap: 0.01, side: 0.012 });
    for (const { rect, print } of result.cells) {
      const side = rect.x - print!.x;
      // Compared in the same units: heights are converted to shares of the width.
      expect((rect.y - print!.y) / tall.aspect).toBeCloseTo(side);
      expect((print!.y + print!.h - (rect.y + rect.h)) / tall.aspect).toBeCloseTo(3.5 * side);
    }
    notStretched(result, tall.aspect);
  });

  it('leaves strips on the longer edges for sprocket holes', () => {
    for (const aspect of [1, 9 / 16]) {
      const result = applyFrame({ ...layout, aspect }, photos, { gap: 0.01, side: 0, band: 0.06 });
      for (const { rect } of result.cells) {
        // 0.06 of the shorter side, which is the width here.
        if (aspect < 1) expect(Math.min(rect.x, 1 - rect.x - rect.w)).toBeGreaterThanOrEqual(0.06);
        else expect(Math.min(rect.y, 1 - rect.y - rect.h)).toBeGreaterThanOrEqual(0.06);
      }
      notStretched(result, aspect);
    }
  });

  it('recrops to the new cell shape, so nothing is stretched', () => {
    notStretched(applyFrame(layout, photos, { gap: 0.025, side: 0 }), 1);
  });
});

describe('a border on a cell that only just fits', () => {
  // Two faces that fit a square, but not once a print makes the photo area wider.
  const face = (y: number) => ({ kind: 'face' as const, box: { x: 0.45, y, w: 0.1, h: 0.1 }, confidence: 0.9 });
  const tall = [{ id: 'p', width: 1000, height: 2000, subjects: [face(0.29), face(0.64)] }];
  const square: Layout = { ...layout, cells: [{ photoId: 'p', rect: full, crop: { x: 0, y: 0.25, w: 1, h: 0.5 } }] };

  it('adds border instead of blur', () => {
    const [cell] = applyFrame(square, tall, { gap: 0, side: 0.05 }).cells;
    expect(cell.image).toBeUndefined();
    // Somewhere between the old shape (1) and the print's much wider one.
    expect(cell.rect.w / cell.rect.h).toBeGreaterThanOrEqual(1);
    expect(cell.rect.w / cell.rect.h).toBeLessThan(1.2);
  });
});
