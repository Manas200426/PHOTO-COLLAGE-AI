/** RGBA pixels of a tiny copy of a photo, enough to tell its colors. */
export function samplePixels(bitmap: ImageBitmap): Uint8ClampedArray {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 32;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  context.drawImage(bitmap, 0, 0, 32, 32);
  return context.getImageData(0, 0, 32, 32).data;
}
