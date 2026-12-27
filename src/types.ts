/** All boxes and crops are normalized to 0..1. */
export type Box = { x: number; y: number; w: number; h: number };

export type Subject = {
  box: Box;
  kind: 'face' | 'person' | 'pet' | 'object' | 'salient';
  confidence: number;
};

export type Photo = {
  id: string;
  width: number;
  height: number;
  bitmap: ImageBitmap;
  subjects: Subject[];
};

export type Cell = { photoId: string; rect: Box; crop: Box };

export type Layout = {
  id: string;
  cells: Cell[];
  score: number;
  breakdown: Record<string, number>;
};
