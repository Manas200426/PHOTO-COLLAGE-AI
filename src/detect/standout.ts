import type { Box } from '../types';

/*
 * Finds the one thing that stands out in a photo, such as a lit sign, a monument
 * against the sky or a flower, by how far its brightness and color are from the
 * rest of the picture. Pure: it works on raw pixels.
 */

/** A pixel stands out if it is this many times further from the average than usual... */
const TIMES_MEAN = 1.8;
/** ...and at least this far, so that noise in a flat picture does not count. */
const MIN_DISTANCE = 45;
/** Size of the thing, as a share of the photo. Smaller is a speck, larger is background. */
const MIN_AREA = 0.02;
const MAX_BOX_AREA = 0.55;
/** It has to hold this share of everything that stands out, or there is no single subject. */
const MIN_DOMINANCE = 0.45;
/** It has to fill this share of its own box, which rules out thin scattered shapes. */
const MIN_FILL = 0.35;

function distances(data: Uint8ClampedArray, count: number): Float32Array {
  // Brightness and two color differences, so that red on white counts as well as light on dark.
  const channels = [new Float32Array(count), new Float32Array(count), new Float32Array(count)];
  const mean = [0, 0, 0];
  for (let i = 0; i < count; i++) {
    const [r, g, b] = [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]];
    const light = 0.299 * r + 0.587 * g + 0.114 * b;
    [light, r - light, b - light].forEach((value, c) => {
      channels[c][i] = value;
      mean[c] += value / count;
    });
  }
  return Float32Array.from({ length: count }, (_, i) =>
    Math.hypot(channels[0][i] - mean[0], channels[1][i] - mean[1], channels[2][i] - mean[2]),
  );
}

/** The box around the standout thing, or null when the photo has no single subject. */
export function findStandout(data: Uint8ClampedArray, width: number, height: number): Box | null {
  const count = width * height;
  const distance = distances(data, count);
  const usual = distance.reduce((a, b) => a + b, 0) / count;
  const threshold = Math.max(MIN_DISTANCE, TIMES_MEAN * usual);

  const seen = new Uint8Array(count);
  let total = 0;
  let best = { weight: 0, size: 0, left: 0, right: 0, top: 0, bottom: 0 };

  for (let start = 0; start < count; start++) {
    if (seen[start] || distance[start] < threshold) continue;

    // Flood fill one connected patch.
    const patch = { weight: 0, size: 0, left: width, right: 0, top: height, bottom: 0 };
    const stack = [start];
    seen[start] = 1;
    while (stack.length > 0) {
      const at = stack.pop()!;
      const x = at % width;
      const y = Math.floor(at / width);
      patch.weight += distance[at];
      patch.size++;
      patch.left = Math.min(patch.left, x);
      patch.right = Math.max(patch.right, x + 1);
      patch.top = Math.min(patch.top, y);
      patch.bottom = Math.max(patch.bottom, y + 1);
      const neighbours = [x > 0 && at - 1, x < width - 1 && at + 1, y > 0 && at - width, y < height - 1 && at + width];
      for (const next of neighbours) {
        if (next !== false && !seen[next] && distance[next] >= threshold) {
          seen[next] = 1;
          stack.push(next);
        }
      }
    }
    total += patch.weight;
    if (patch.weight > best.weight) best = patch;
  }

  if (best.size === 0) return null;
  const boxWidth = best.right - best.left;
  const boxHeight = best.bottom - best.top;
  const edges = [best.left === 0, best.top === 0, best.right === width, best.bottom === height].filter(Boolean).length;
  const isOneThing =
    best.size / count >= MIN_AREA &&
    (boxWidth * boxHeight) / count <= MAX_BOX_AREA &&
    best.weight / total >= MIN_DOMINANCE &&
    best.size / (boxWidth * boxHeight) >= MIN_FILL &&
    edges < 3; // a sky or a floor runs off the photo on three sides
  if (!isOneThing) return null;

  return { x: best.left / width, y: best.top / height, w: boxWidth / width, h: boxHeight / height };
}
