import { describe, expect, it, vi } from 'vitest';
import type { Box, Layout } from '../types';
import { drawCollage } from './drawCollage';

describe('drawCollage', () => {
  it('draws the same crops at any size, with cells that meet exactly', () => {
    const crop: Box = { x: 0.25, y: 0, w: 0.5, h: 1 };
    const layout: Layout = {
      id: 'test',
      score: 100,
      breakdown: {},
      aspect: 1,
      cells: [0, 1, 2].map((i) => ({ photoId: 'a', rect: { x: i / 3, y: 0, w: 1 / 3, h: 1 }, crop })),
    };
    const image = { width: 400, height: 200 } as ImageBitmap;
    const draw = vi.fn();
    drawCollage({ drawImage: draw, fillRect: vi.fn() } as unknown as CanvasRenderingContext2D, layout, new Map([['a', image]]), 2048, 2048);

    expect(draw.mock.calls.map((c) => c.slice(1, 5))).toEqual(Array(3).fill([100, 0, 200, 200]));
    expect(draw.mock.calls.map((c) => [c[5], c[7]])).toEqual([
      [0, 683],
      [683, 682],
      [1365, 683],
    ]);
  });
});
