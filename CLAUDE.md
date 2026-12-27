# Smart Collage Maker

## Problem
Collage apps place photos randomly and leave the user to fix layout and cropping.

**Goal:** pick 3 photos, get a good collage with zero editing.

Example: a landscape photo gets a wide cell. A photo with a person standing on the left is cropped from the right, so the person stays in frame.

## Full app vision
An app where the user picks photos and gets a finished, good-looking collage with no editing. It understands what is in each photo, decides which deserves more space, chooses the layout and crops around what matters.

Later ideas, not for v1 (design so they can be added without a rewrite):
- 2 to 9 photos
- More canvas shapes: 4:5 posts, 9:16 stories
- Optional manual tweaks: swap photos, drag a crop
- Smarter importance: monuments, food, photo sharpness and quality
- Learning from which of the top 3 the user picks
- Android app on the Play Store

## Scope (v1)
**In:** exactly 3 photos, square canvas, top 3 results, PNG download.

**Out:** backend, login, LLM calls, model training, filters, stickers, text, manual editing, more than 3 photos, native mobile app.

## Stack
- React + TypeScript + Vite, fully client-side
- `@mediapipe/tasks-vision`: FaceDetector (faces), ObjectDetector (people, pets, common objects)
- `smartcrop` as fallback when nothing is detected
- Canvas API for rendering and export
- Vitest for unit tests

Photos never leave the device. Serve model and WASM files from the app itself.

## Pipeline
`load → detect → generate layouts → crop per cell → score → render top 3`

Keep each stage a separate module. Layout, crop and score must be pure functions with no DOM access.

```
src/
  load/     decode, orientation, downscale
  detect/   MediaPipe wrappers
  layout/   candidate generation
  crop/     crop selection
  score/    scoring + weights.ts
  render/   canvas preview and export
  ui/       React components
```

## Data model
All boxes and crops are normalized to 0..1.

```ts
type Box = { x: number; y: number; w: number; h: number };
type Subject = { box: Box; kind: 'face' | 'person' | 'pet' | 'object' | 'salient'; confidence: number };
type Photo = { id: string; width: number; height: number; bitmap: ImageBitmap; subjects: Subject[] };
type Cell = { photoId: string; rect: Box; crop: Box };
type Layout = { id: string; cells: Cell[]; score: number; breakdown: Record<string, number> };
```

## Stage rules

### Load
- Decode with `createImageBitmap(file, { imageOrientation: 'from-image' })`.
- Run detection on a copy with long side 1024 px. Export from the original.
- If a file cannot be decoded (often HEIC), show a clear error.

### Detect
- Importance weights: face 1.0, person 0.7, pet 0.7, object 0.4.
- The short-range face model can miss small faces, such as in group shots. Test this early and report it.

### Layout
Six structures: three columns, three rows, big left, big right, big top, big bottom (the "big" ones have two stacked or side-by-side cells opposite).
- Try every assignment of photos to cells.
- Try split positions in steps of 0.05. No cell side below 0.25 of the canvas.
- This is only a few thousand candidates, so score all of them.

### Crop
- For a cell's aspect ratio, take the largest window of that ratio inside the photo. No extra zoom in v1.
- Slide it along the free axis. Pick the position that keeps the most weighted subject area.
- Tie-break: center on the weighted subject centroid, or image center if there are no subjects.

### Score
`score = 100 - weighted penalties`. Each penalty is 0..1. Starting weights, all in `score/weights.ts`:

| Penalty | Meaning | Weight |
|---|---|---|
| faceCut | share of face area cropped out | 40 |
| subjectCut | share of person/pet/object area cropped out | 25 |
| cropLoss | share of each photo's area discarded | 20 |
| smallSubject | faces or subjects rendered too small to see | 10 |
| imbalance | one cell far smaller than the others without reason | 5 |

These are first guesses. Tune them against real photos.

- The top 3 must differ visibly: different structure or photo order, not just a slightly moved split.
- Same input gives same output. No `Math.random`. Break ties by layout id.

## Suggested milestones
This is a starting point. You may reorder, split or replace these if you see a better plan, but explain why and get my approval first. Build one at a time, stopping after each so I can test.

1. **Load:** upload 3 photos, show size and orientation. *Done when* phone portrait photos display upright.
2. **Detect:** draw labeled boxes on each photo. *Done when* I can see what was found and missed.
3. **Crop:** crop function plus tests. *Done when* a person on the far left stays whole in a narrow cell.
4. **Layout + score:** generate, score, show top 3 with breakdown. *Done when* results are repeatable.
5. **Export:** 2048×2048 PNG download. *Done when* it matches the preview.
6. **Polish:** mobile-friendly UI, loading states, spacing option.

## Testing
- Unit tests for crop, layout and score using made-up boxes.
- I keep real photo trios in `test-photos/` (gitignored). After any scoring change, recheck all of them.
- Cover: group photo, person at an edge, no people, three landscapes, three portraits, mixed.

## Working rules
- Ask before adding a dependency.
- Keep code simple and readable. No features outside the current milestone.
- After each milestone, tell me how to test it and what is still weak.
- Commit after each milestone I approve.

## Start here
1. Read this whole file.
2. Tell me in a few lines how you understand the app, and flag anything wrong, risky or unclear in this document.
3. Propose your implementation phases, using the milestones above or your own.
4. After I approve, build phase 1 only.
