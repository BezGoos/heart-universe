# Heart · Universe

Multiplatform WebGL demo: a 3D heart with a starfield inside and the caption *"You are part of the Universe inside the heart"* with a soft glow.

- **Desktop & mobile**: responsive, GPU-optimized.
- **iOS Safari**: tap-to-start (user gesture), no CanvasTexture (DataTexture for stars), stable canvas size.
- **Fallback**: message when WebGL is not available.

## Live

**[Open demo](https://bezgoos.github.io/heart-universe/)**

## Files

| File        | Role                          |
|------------|---------------------------------|
| `index.html` | Markup, caption, overlays, scripts |
| `styles.css` | Layout, fullscreen canvas, caption glow |
| `script.js`  | Three.js scene, heart + particles, iOS/performance tweaks |

## Run locally

1. Open `index.html` in a modern browser (Chrome, Firefox, Edge, Safari).
2. On iOS: tap the screen once to start the animation.

No build step or server required.

## GitHub Pages

Repo **Settings → Pages** → Source: deploy from branch `main`, folder **/ (root)**.  
Site: `https://bezgoos.github.io/heart-universe/`

## Tech

- [Three.js](https://threejs.org/) (r160) from CDN.
- Parametric heart mesh, point-cloud "universe" inside, simple lighting and fade-in.
- Performance tier on startup (particle count, pixel ratio); optional GPU warm-up (skipped on iOS).

## License

Use and adapt as you like.
