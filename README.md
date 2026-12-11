# Study Hub

Interactive learning modules organised by **subject** and **level** — from grade school to medical
school. **Live:** https://jorgeramos.github.io/human-body-atlas/

Pick your level on the landing page to see the modules made for you. First available module:
the **Human Body Atlas — cardiovascular system** — heart chambers, valves, coronary vessels, great vessels and
the systemic circulation, with animated blood flow and a cardiac-cycle monitor (Wiggers diagram).

## Try it
- Rotate / pan / zoom with the bottom toolbar (or trackpad: pinch, Shift + two-finger swipe to pan).
- Click any structure or hotspot for study notes; isolate it to see it alone.
- Switch between the **male** and **female** reference bodies (top bar).
- Open the **media library** in the Study guide for interactive 3D exhibits (heart wall layers, valves & chambers).
- **My notes**: write your own notes, link them to structures, attach images/audio/PDFs/3D models.
  Notes stay in *your* browser on *your* device (nothing is uploaded) — use Export to back them up.

Feedback welcome — open an issue.

## Develop
```bash
pnpm install
pnpm dev        # http://127.0.0.1:5180
pnpm coverage   # tests (100% on model/content/logic)
pnpm assets     # re-download & process 3D models
```
Stack: Vite · React · TypeScript · Three.js · Tailwind v4 + shadcn/ui · Jotai · XState · Dexie.

## Credits
3D models: [HuBMAP Human Reference Atlas](https://hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html)
(CC BY 4.0) — see [docs/ATTRIBUTION.md](docs/ATTRIBUTION.md). Educational use only; not medical advice.
