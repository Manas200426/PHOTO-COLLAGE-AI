/** All boxes and crops are normalized to 0..1. */
export type Box = { x: number; y: number; w: number; h: number };

export type Subject = {
  box: Box;
  kind: 'face' | 'person' | 'pet' | 'object' | 'salient';
  confidence: number;
  /** What the object model called it, such as "dog" or "clock". */
  label?: string;
};

export type Photo = {
  id: string;
  width: number;
  height: number;
  bitmap: ImageBitmap;
  subjects: Subject[];
};

export type Cell = {
  photoId: string;
  rect: Box;
  crop: Box;
  /**
   * Set when cropping would cut something important: the whole photo is shown in
   * this part of `rect`, over a blurred copy of itself.
   */
  image?: Box;
};

export type Layout = {
  id: string;
  cells: Cell[];
  score: number;
  breakdown: Record<string, number>;
};
