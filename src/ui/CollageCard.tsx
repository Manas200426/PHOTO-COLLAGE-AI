import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { cellAt } from '../edit/edit';
import { drawCollage, pixels, type Paint } from '../render/drawCollage';
import { downloadBlob, exportCollage, exportSize, FORMATS, type ImageFormat } from '../render/exportCollage';
import type { Layout } from '../types';

const PREVIEW_WIDTH = 900;
/** A finger that moves less than this (in screen pixels) is a tap, not a drag. */
const TAP_SLOP = 6;

const LABELS: Record<string, string> = {
  faceCut: 'Faces or main subject cut',
  subjectCut: 'People, pets or objects cut',
  cropLoss: 'Photo area cropped away',
  squeeze: 'One photo squeezed hard',
  smallSubject: 'Subjects too small',
  imbalance: 'Space not matching importance',
  blurFill: 'Whole photo shown on blur',
  narrow: 'Very narrow frame',
  lookalikes: 'Similar photos side by side',
};

type Props = {
  layout: Layout;
  rank: number;
  /** Small copies, for the preview. */
  images: Map<string, ImageBitmap>;
  /** Full-size photos, for the download. */
  originals: Map<string, ImageBitmap>;
  /** The border's colors and corners. */
  paint: Paint;
  onSwap: (a: number, b: number) => void;
  onPan: (cell: number, dx: number, dy: number) => void;
  onReset: () => void;
};

type Drag = { cell: number; startX: number; startY: number; x: number; y: number; dragging: boolean };

export function CollageCard({ layout, rank, images, originals, paint, onSwap, onPan, onReset }: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drag = useRef<Drag | null>(null);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState(-1);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const size = exportSize(layout.aspect);

  async function handleDownload(format: ImageFormat) {
    setSaving(true);
    setError('');
    try {
      downloadBlob(await exportCollage(layout, originals, format, paint), `collage-${rank}.${FORMATS[format].extension}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    const canvas = canvasRef.current!;
    const width = PREVIEW_WIDTH;
    const height = Math.round(PREVIEW_WIDTH / layout.aspect);
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d')!;
    drawCollage(context, layout, images, width, height, paint);

    // The outline is drawn on the preview only, never in the download.
    if (editing && selected >= 0) {
      context.lineWidth = 12;
      context.strokeStyle = '#abc0ff';
      context.strokeRect(...pixels(layout.cells[selected].rect, width, height));
    }
  }, [layout, images, paint, editing, selected]);

  function handleDown(event: PointerEvent<HTMLCanvasElement>) {
    if (!editing) return;
    const box = event.currentTarget.getBoundingClientRect();
    const cell = cellAt(layout, (event.clientX - box.left) / box.width, (event.clientY - box.top) / box.height);
    if (cell < 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    const { clientX: x, clientY: y } = event;
    drag.current = { cell, startX: x, startY: y, x, y, dragging: false };
  }

  function handleMove(event: PointerEvent<HTMLCanvasElement>) {
    const current = drag.current;
    if (!current) return;
    const { clientX: x, clientY: y } = event;
    if (!current.dragging && Math.hypot(x - current.startX, y - current.startY) < TAP_SLOP) return;
    current.dragging = true;
    const box = event.currentTarget.getBoundingClientRect();
    onPan(current.cell, (x - current.x) / box.width, (y - current.y) / box.height);
    current.x = x;
    current.y = y;
  }

  function handleUp() {
    const current = drag.current;
    drag.current = null;
    if (!current || current.dragging) return;
    // A tap picks a photo; a tap on a second one swaps them.
    if (selected < 0) setSelected(current.cell);
    else {
      onSwap(selected, current.cell);
      setSelected(-1);
    }
  }

  function toggleEditing() {
    setEditing(!editing);
    setSelected(-1);
  }

  return (
    <figure>
      <canvas
        ref={canvasRef}
        className={editing ? 'collage editing' : 'collage'}
        onPointerDown={handleDown}
        onPointerMove={handleMove}
        onPointerUp={handleUp}
        onPointerCancel={() => (drag.current = null)}
      />
      <figcaption>
        <strong>
          #{rank} · {layout.edited ? 'edited by you' : `score ${layout.score.toFixed(1)}`}
        </strong>
        {editing && <small>Tap two photos to swap them. Drag a photo to move it inside its frame.</small>}
        <div className="row">
          <button type="button" className="secondary" onClick={toggleEditing}>
            {editing ? 'Done' : 'Edit'}
          </button>
          {layout.edited && (
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setSelected(-1);
                onReset();
              }}
            >
              Reset
            </button>
          )}
        </div>
        <div className="row">
          {(Object.keys(FORMATS) as ImageFormat[]).map((format) => (
            <button
              key={format}
              type="button"
              // One main action on the screen: the JPEG of the top pick.
              className={rank === 1 && format === 'jpeg' ? undefined : 'secondary'}
              onClick={() => handleDownload(format)} disabled={saving}>
              Download {FORMATS[format].label}
            </button>
          ))}
        </div>
        <small>{saving ? 'Preparing…' : `${size.width} × ${size.height}. JPEG files are smaller.`}</small>
        {error && <p role="alert">{error}</p>}
        {!layout.edited && (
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
        )}
      </figcaption>
    </figure>
  );
}
