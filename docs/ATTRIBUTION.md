# Attribution

## 3D models — HuBMAP Human Reference Atlas (HRA)

`public/models/hra/{male,female}/heart.glb`, `vasculature.glb`, `skin.glb`, `lungs.glb` are derived (simplified and
meshopt-compressed by `scripts/prepare-assets.mjs`) from the **HRA 3D Reference Object Library v1.2**
male and female models (`VH_M_*` / `VH_F_*`: Heart, Blood_Vasculature, Skin, Lung), created by the
HuBMAP Consortium from the Visible Human Project data.

- Source: https://github.com/hubmapconsortium/ccf-releases/tree/main/v1.2/models
- Library: https://hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html
- License: **Creative Commons Attribution 4.0 International (CC BY 4.0)** — https://creativecommons.org/licenses/by/4.0/
- Changes: polygon simplification, mesh compression; some node labels re-interpreted in
  `src/modules/cardiovascular/content/mesh-map.ts` (see header comment).

Neck and limb vessels and the cardiac conduction system are schematic geometry authored in this repo.

## Physiology curves

The Wiggers-diagram curves (`src/modules/cardiovascular/logic/cycle.ts`) are hand-authored from
textbook-typical values; they are not copied from any dataset or figure.
