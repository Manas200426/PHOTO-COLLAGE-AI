import { useEffect, useRef } from 'react';
import type { LoadedPhoto } from '../load/loadPhotos';
import { orientationOf } from '../load/size';

export function PhotoCard({ photo }: { photo: LoadedPhoto }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const { detectionBitmap, width, height, name } = photo;

  useEffect(() => {
    const canvas = canvasRef.current!;
    canvas.width = detectionBitmap.width;
    canvas.height = detectionBitmap.height;
    canvas.getContext('2d')!.drawImage(detectionBitmap, 0, 0);
  }, [detectionBitmap]);

  return (
    <figure>
      <canvas ref={canvasRef} />
      <figcaption>
        <strong>{name}</strong>
        <span>
          {width} × {height} · {orientationOf(width, height)}
        </span>
      </figcaption>
    </figure>
  );
}
