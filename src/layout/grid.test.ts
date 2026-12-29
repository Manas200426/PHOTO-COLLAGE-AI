import { describe, expect, it } from 'vitest';
import type { Subject } from '../types';
import { generateCandidates } from './candidates';
import { place, shares, templates } from './grid';
import { rankLayouts, type LayoutPhoto } from './rankLayouts';

const face: Subject = { kind: 'face', box: { x: 0.4, y: 0.25, w: 0.2, h: 0.25 }, confidence: 0.9 };
const photos = (count: number): LayoutPhoto[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `p${i}`,
    width: i % 2 ? 3000 : 4000,
    height: i % 2 ? 4000 : 3000,
    subjects: i % 3 === 0 ? [face] : [],
  }));
const area = (rects: { w: number; h: number }[]) => rects.reduce((sum, r) => sum + r.w * r.h, 0);

describe('shares', () => {
  it('adds up to 1 and keeps everyone above the minimum', () => {
    const result = shares([10, 1, 1], 0.2);
    expect(result.reduce((a, b) => a + b)).toBeCloseTo(1);
    expect(result[1]).toBeCloseTo(0.2);
    expect(result[0]).toBeCloseTo(0.6);
  });
});

describe('templates for many photos', () => {
  it('fill the canvas exactly, whatever the sizing and shape', () => {
    const sized = Array.from({ length: 9 }, (_, i) => ({ aspect: i % 2 ? 0.5 : 2, claim: 1 + (i % 3) }));
    const order = sized.map((_, i) => i);
    for (const template of templates(9)) {
      for (const sizing of ['equal', 'weighted', 'fit'] as const) {
        const rects = place(template, order, sized, sizing, 9 / 16);
        expect(rects).toHaveLength(9);
        expect(area(rects)).toBeCloseTo(1);
        for (const r of rects) expect(Math.min(r.w, r.h)).toBeGreaterThan(0.08);
      }
    }
  });
});

describe('rankLayouts with 2 to 9 photos on each canvas', () => {
  for (const count of [2, 3, 4, 6, 9]) {
    for (const aspect of [1, 4 / 5, 9 / 16]) {
      it(`${count} photos, canvas ${aspect.toFixed(2)}`, () => {
        const top = rankLayouts(photos(count), aspect);
        expect(top.length).toBeGreaterThanOrEqual(2);
        for (const layout of top) {
          expect(layout.aspect).toBe(aspect);
          expect(new Set(layout.cells.map((c) => c.photoId)).size).toBe(count);
          expect(area(layout.cells.map((c) => c.rect))).toBeCloseTo(1);
          // Nothing is stretched: what is drawn has the shape of what is taken from the photo.
          for (const { photoId, rect, crop, image } of layout.cells) {
            const photo = photos(count).find((p) => p.id === photoId)!;
            const drawn = image ?? rect;
            expect((crop.w * photo.width) / (crop.h * photo.height)).toBeCloseTo((drawn.w / drawn.h) * aspect, 4);
          }
        }
      });
    }
  }

  it('gives the same result every time', () => {
    expect(rankLayouts(photos(6))).toEqual(rankLayouts(photos(6)));
  });

  it('keeps cells at least a quarter of the short side for three photos on a story', () => {
    for (const { rects } of generateCandidates(3, 9 / 16)) {
      for (const r of rects) {
        expect(r.w).toBeGreaterThanOrEqual(0.25);
        expect(r.h * (16 / 9)).toBeGreaterThanOrEqual(0.25);
      }
    }
  });
});
