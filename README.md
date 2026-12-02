# Bangkok 3D Feasibility Tool — Zone ย.6-27 (Bang Waek)

Interactive browser-based 3D zoning and building-envelope feasibility tool for Bangkok Comprehensive Plan zone **ย.6-27** (Soi Bang Waek 54, Phasi Charoen / Taling Chan).

- **Live Demo:** https://vishal814.github.io/bangkok-feasibility-3d/
- **Submission Summary:** [SUBMISSION.md](./SUBMISSION.md)

## Features

- **Pitched 3D Map (MapLibre GL JS):** Renders 1,580 real surrounding OpenStreetMap building footprints in 3D, 431 road segments, and 5 canal segments from bundled [`data/osm-context.json`](./data/osm-context.json).
- **Single-Source-of-Truth Floor Polygons:** The exact same `MultiPolygon` floor geometries drive both 3D extrusion and area totals (`plotAreaM2`, `totalFloorAreaM2`, `FAR`, `uncoveredOpenSpaceM2`).
- **True Concave & Disconnected Offsetting:** [`src/geometry.js`](./src/geometry.js) uses [`polygon-clipping`](https://github.com/mfogel/polygon-clipping) (`P \ ⋃ Capsule(edge_i, d_i)`) so L-shaped/concave plots and narrow-necked splits are preserved accurately.
- **Interactive Editing (No Reload):**
  - Drag any **P1–Pn** vertex (invalid self-crossing drags revert to the last valid ring).
  - Click **Draw Plot** to sketch a new polygon (crossed boundaries block **Finish Plot**, with **Undo Point**).
  - Select any boundary edge as **Road Frontage** (via sidebar pills or clicking the edge on the map).
  - Adjust **Assumed Road Width** (`4 m`–`32 m`) to see the 2:1 road-height stepped 3D envelope and per-floor setbacks update live.
  - Switch **Building Type** (`Low-Rise Condo`, `Commercial`, `Office`) and compare two concepts per type.

## Running Locally & Testing

```bash
npm install
npm test
python -m http.server 8765
```

Then open `http://localhost:8765`.

## Attribution & Sources

- Map context data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors (ODbL). See [`data/README.md`](./data/README.md).
- Bangkok Comprehensive Plan B.E. 2556 (`ข้อ 13`, ย.6-27 boundaries & FAR/OSR rules) and Bangkok Building Control Ordinance (`ข้อ 50–55`).
