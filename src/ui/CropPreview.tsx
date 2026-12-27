import { useEffect, useRef } from 'react';
import { chooseCrop } from '../crop/chooseCrop';
import type { LoadedPhoto } from '../load/loadPhotos';

const SHAPES = [
  { name: 'Tall 1:3', aspect: 1 / 3 },
  { name: 'Square', aspect: 1 },
  { name: 'Wide 3:1', aspect: 3 },
];
/** Canvas pixels. The page shows it smaller, which keeps it sharp on phones. */
const PREVIEW_HEIGHT = 360;

function Crop({ photo, name, aspect }: { photo: LoadedPhoto; name: string; aspect: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { detectionBitmap, subjects } = photo;

  useEffect(() => {
    const canvas = canvasRef.current!;
    const { width, height } = detectionBitmap;
    const crop = chooseCrop(width / height, aspect, subjects);
    canvas.width = Math.round(PREVIEW_HEIGHT * aspect);
    canvas.height = PREVIEW_HEIGHT;
    canvas
      .getContext('2d')!
      .drawImage(detectionBitmap, crop.x * width, crop.y * height, crop.w * width, crop.h * height, 0, 0, canvas.width, canvas.height);
  }, [detectionBitmap, subjects, aspect]);

  return (
    <div>
      <canvas ref={canvasRef} />
      <small>{name}</small>
    </div>
  );
}

/** How this photo would be cropped for a few cell shapes. */
export function CropPreview({ photo }: { photo: LoadedPhoto }) {
  return (
    <div className="crops">
      {SHAPES.map((shape) => (
        <Crop key={shape.name} photo={photo} {...shape} />
      ))}
    </div>
  );
}
