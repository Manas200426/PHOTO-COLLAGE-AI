import { useEffect, useRef, useState } from 'react';
import { drawCollage } from '../render/drawCollage';
import { downloadBlob, EXPORT_SIZE, exportCollage } from '../render/exportCollage';
import type { Layout } from '../types';

const PREVIEW_SIZE = 900;

const LABELS: Record<string, string> = {
  faceCut: 'Faces or hair cut',
  subjectCut: 'People, pets or objects cut',
  cropLoss: 'Photo area cropped away',
  smallSubject: 'Subjects too small',
  imbalance: 'Space not matching importance',
};

type Props = {
  layout: Layout;
  rank: number;
  /** Small copies, for the preview. */
  images: Map<string, ImageBitmap>;
  /** Full-size photos, for the download. */
  originals: Map<string, ImageBitmap>;
};

export function CollageCard({ layout, rank, images, originals }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  async function handleDownload() {
    setSaving(true);
    setError('');
    try {
      downloadBlob(await exportCollage(layout, originals), `collage-${rank}.png`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current!;
    canvas.width = canvas.height = PREVIEW_SIZE;
    drawCollage(canvas.getContext('2d')!, layout, images, PREVIEW_SIZE);
  }, [layout, images]);

  return (
    <figure>
      <canvas ref={canvasRef} className="collage" />
      <figcaption>
        <strong>
          #{rank} · score {layout.score.toFixed(1)}
        </strong>
        <button type="button" onClick={handleDownload} disabled={saving}>
          {saving ? 'Preparing…' : `Download PNG (${EXPORT_SIZE} × ${EXPORT_SIZE})`}
        </button>
        {error && <p role="alert">{error}</p>}
        <details>
          <summary>Score details</summary>
          <table>
            <tbody>
              {Object.entries(layout.breakdown).map(([name, points]) => (
                <tr key={name}>
                  <td>{LABELS[name]}</td>
                  <td>{points < 0.05 ? '0' : `−${points.toFixed(1)}`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </figcaption>
    </figure>
  );
}
