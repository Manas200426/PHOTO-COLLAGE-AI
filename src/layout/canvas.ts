/** Canvas shapes, with the pixel size each one exports at. */
export const CANVASES = {
  square: { label: 'Square', width: 2048, height: 2048 },
  post: { label: 'Post 4:5', width: 2048, height: 2560 },
  story: { label: 'Story 9:16', width: 1440, height: 2560 },
};

export type CanvasShape = keyof typeof CANVASES;

/** Canvas width / height. */
export const aspectOf = (shape: CanvasShape) => CANVASES[shape].width / CANVASES[shape].height;
