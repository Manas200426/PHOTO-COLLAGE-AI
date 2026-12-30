/** Border colors taken from the photos themselves. */
export type Palette = { gradient: [string, string]; soft: string; deep: string };

const HUES = 12;

/** Hue in 0..1 and how colorful the pixel is, 0..1. */
function hueOf(r: number, g: number, b: number): [number, number] {
  const max = Math.max(r, g, b);
  const range = max - Math.min(r, g, b);
  if (range === 0) return [0, 0];
  const hue = max === r ? (g - b) / range : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return [((hue + 6) % 6) / 6, range / 255];
}

const hsl = (hue: number, saturation: number, lightness: number) =>
  `hsl(${Math.round(hue * 360)}, ${Math.round(saturation * 100)}%, ${Math.round(lightness * 100)}%)`;

/**
 * The two most present colors across the photos, toned to work as a background.
 * `pixels` holds the RGBA data of a small copy of each photo.
 */
export function paletteFrom(pixels: Uint8ClampedArray[]): Palette {
  const weight = new Array<number>(HUES).fill(0);
  for (const data of pixels) {
    for (let i = 0; i < data.length; i += 4) {
      const [hue, color] = hueOf(data[i], data[i + 1], data[i + 2]);
      // Greys and near-greys say nothing about the mood of a photo.
      if (color > 0.12) weight[Math.floor(hue * HUES) % HUES] += color / (data.length / 4);
    }
  }

  const ranked = weight.map((value, bin) => ({ value, bin })).sort((a, b) => b.value - a.value || a.bin - b.bin);
  const colorful = ranked[0].value > 0.005;
  const first = ranked[0].bin;
  // A second color far enough from the first to be told apart.
  const other = ranked.find(({ bin, value }) => value > 0 && Math.min(Math.abs(bin - first), HUES - Math.abs(bin - first)) >= 2);
  const hueA = (first + 0.5) / HUES;
  const hueB = ((other?.bin ?? (first + 2) % HUES) + 0.5) / HUES;
  const saturation = colorful ? 0.45 : 0.05;

  return {
    gradient: [hsl(hueA, saturation, 0.78), hsl(hueB, saturation, 0.62)],
    soft: hsl(hueA, saturation, 0.88),
    deep: hsl(hueA, saturation, 0.2),
  };
}
