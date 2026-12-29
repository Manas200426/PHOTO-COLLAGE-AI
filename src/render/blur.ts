/** Long side of the tiny copy that gets blurred and then stretched over the cell. */
const SMALL = 96;
const RADIUS = 3;
const PASSES = 3;

/**
 * Box blur of RGBA pixels, in place. A few passes look like a Gaussian blur.
 * Done by hand because canvas filters are not available in every browser.
 */
export function boxBlur(data: Uint8ClampedArray, width: number, height: number): void {
  for (let pass = 0; pass < PASSES; pass++) {
    blurLines(data, width, height, 4, width * 4); // along rows
    blurLines(data, height, width, width * 4, 4); // along columns
  }
}

function blurLines(data: Uint8ClampedArray, length: number, lines: number, step: number, lineStep: number): void {
  const source = new Uint8ClampedArray(length);
  for (let line = 0; line < lines; line++) {
    for (let channel = 0; channel < 3; channel++) {
      const start = line * lineStep + channel;
      for (let i = 0; i < length; i++) source[i] = data[start + i * step];
      for (let i = 0; i < length; i++) {
        let sum = 0;
        // Edge pixels are repeated beyond the edge.
        for (let k = -RADIUS; k <= RADIUS; k++) sum += source[Math.min(length - 1, Math.max(0, i + k))];
        data[start + i * step] = sum / (2 * RADIUS + 1);
      }
    }
  }
}

/** Fills an area with a blurred, slightly darkened copy of the photo. */
export function drawBlurred(
  context: CanvasRenderingContext2D,
  image: ImageBitmap,
  [left, top, width, height]: [number, number, number, number],
): void {
  const scale = SMALL / Math.max(width, height);
  const small = document.createElement('canvas');
  small.width = Math.max(1, Math.round(width * scale));
  small.height = Math.max(1, Math.round(height * scale));
  const smallContext = small.getContext('2d')!;

  // Cover: the middle part of the photo that has the area's shape.
  const cover = Math.max(small.width / image.width, small.height / image.height);
  const w = small.width / cover;
  const h = small.height / cover;
  smallContext.drawImage(image, (image.width - w) / 2, (image.height - h) / 2, w, h, 0, 0, small.width, small.height);

  const pixels = smallContext.getImageData(0, 0, small.width, small.height);
  boxBlur(pixels.data, small.width, small.height);
  smallContext.putImageData(pixels, 0, 0);
  smallContext.fillStyle = 'rgba(0, 0, 0, 0.2)';
  smallContext.fillRect(0, 0, small.width, small.height);

  context.drawImage(small, left, top, width, height);
}
