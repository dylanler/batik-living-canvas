# CANTING · Living Batik World

A playable Three.js silk painting set along an imagined Terengganu coast. The spirit leaves a trail as it moves, and you can draw separate ribbons across the landscape or in midair.

## Run locally

Use Node.js 22.12+ or Node.js 24 and a WebGL 2 browser with hardware acceleration.

```sh
npm ci
npm run dev
```

Run `npm run build` to type-check and bundle the app into `dist/`. Use `npm run preview` to serve that build.

## Explore

| Control | Action |
| --- | --- |
| W A S D | Walk or steer in flight |
| Move the mouse while walking or hold the right button and drag | Look around |
| Space | Jump. Hold to glide on the way down. |
| Space three times quickly | Lift off or land |
| Space / Shift in flight | Rise or descend |
| Left drag | Paint freehand wax and flowers |
| 1–4 or the palette pills | Change the entire dye bath |
| H | Hide or show all controls |
| R | Return to the village path |
| Speaker | Enable or mute the breeze and plucked strings |

On touch screens, move with the joystick, tap the arrow to jump, and tap **Fly** to switch modes. Draw with one finger and look around with two. The **?** menu has a pure art mode. Double-tap the scene to restore the controls.

Paint stays in the world during the current visit. The oldest strokes and flowers are recycled after 6,500 ribbon segments and 2,304 flower and sparkle marks. Reload to clear them.

## Artwork and rendering

The original silk plates are included in `public/art`. Their optional generators in `tools/` use Python, Cairo, cairocffi, NumPy, Pillow and OpenCV. Run `python tools/paint.py` for the sky and `python tools/ornament.py` for the plant, fabric and dye textures.

The TypeScript geometry builders share a height field for terrain, movement and paint placement. GLSL animates the dye, water, foliage and fabric, and mixes all four palettes before bloom and ACES filmic tone mapping. The render target adapts to slower devices during movement and returns to its high-detail setting at rest. Sound starts muted and is synthesized locally using Web Audio.
