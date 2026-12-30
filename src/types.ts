/** All boxes and crops are normalized to 0..1. */
export type Box = { x: number; y: number; w: number; h: number };

export type Subject = {
  box: Box;
  /** 'focus' is the thing that stands out in a photo without a clear person, pet or object. */
  kind: 'face' | 'person' | 'pet' | 'object' | 'focus' | 'salient';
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
  /** A tiny thumbnail's color values, used to tell whether two photos look alike. */
  look?: number[];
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
  /** The white print around the photo, for the Polaroid border. */
  print?: Box;
  /** Set when the user dragged the photo, so that its position is kept. */
  moved?: boolean;
};

export type Layout = {
  id: string;
  cells: Cell[];
  score: number;
  breakdown: Record<string, number>;
  /** Canvas width / height. */
  aspect: number;
  /** Set once the user has changed it by hand, after which the score no longer applies. */
  edited?: boolean;
};
