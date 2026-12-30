import { describe, expect, it } from 'vitest';
import { borderFor, DEFAULT_BORDER } from './borders';
import { paletteFrom } from './palette';

const solid = (r: number, g: number, b: number, count: number) =>
  Uint8ClampedArray.from({ length: count * 4 }, (_, i) => [r, g, b, 255][i % 4]);

describe('paletteFrom', () => {
  it('takes the two main colors of the photos', () => {
    const { gradient } = paletteFrom([solid(20, 60, 220, 100), solid(20, 60, 220, 100), solid(230, 140, 20, 100)]);
    expect(gradient[0]).toMatch(/^hsl\(225,/); // blue first, two photos have it
    expect(gradient[1]).toMatch(/^hsl\(45,/);
  });

  it('stays neutral for grey photos', () => {
    expect(paletteFrom([solid(120, 120, 120, 100)]).soft).toContain('5%');
  });
});

describe('borderFor', () => {
  const palette = paletteFrom([solid(20, 60, 220, 10)]);

  it('adds nothing for no border', () => {
    expect(borderFor(DEFAULT_BORDER, palette).frame).toEqual({ gap: 0, side: 0 });
  });

  it('gives only Polaroid a print around each photo', () => {
    expect(borderFor({ ...DEFAULT_BORDER, style: 'clean' }, palette).frame.side).toBe(0);
    expect(borderFor({ ...DEFAULT_BORDER, style: 'polaroid' }, palette).frame.side).toBeGreaterThan(0);
  });
});
