import {
  DEMO_SITE,
  BUILDING_TYPES,
  evaluateSiteFeasibility,
  evaluateWorkedExample,
} from './src/feasibility.js';
import { plotBoundaryError } from './src/geometry.js';

const state = {
  plotLonLat: DEMO_SITE.defaultPlotLonLat.map((p) => [...p]),
  frontageEdgeIndex: DEMO_SITE.frontageEdgeIndex,
  roadWidthM: DEMO_SITE.defaultRoadWidthM,
  buildingType: 'condo',
  conceptId: 'courtyard-4f',
  mode: 'edit', // 'edit' | 'draw'
  draftVertices: [],
};

let map;
let markers = [];

function renderConceptButtons() {
  const bType = BUILDING_TYPES[state.buildingType] || BUILDING_TYPES.condo;
  const concepts = Object.values(bType.concepts);
  if (!bType.concepts[state.conceptId]) {
    state.conceptId = concepts[0].id;
  }

  const container = document.getElementById('concept-buttons');
  container.innerHTML = concepts
    .map(
      (c) => `
      <button class="concept-card ${c.id === state.conceptId ? 'active' : ''}" data-concept="${c.id}">
        <div class="concept-title">${c.name}</div>
        <div class="concept-sub">${c.subtitle}</div>
      </button>
    `
    )
    .join('');

  container.querySelectorAll('.concept-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.conceptId = btn.dataset.concept;
      renderConceptButtons();
      updateFeasibility();
    });
  });
}

function renderFrontagePills(edges, activeIdx) {
  const container = document.getElementById('frontage-pills');
  container.innerHTML = edges
    .map(
      (e) => `
      <button class="edge-pill ${e.index === activeIdx ? 'active' : ''}" data-edge="${e.index}">
        ${e.label} (${e.lengthM.toFixed(1)}m)
      </button>
    `
    )
    .join('');

  container.querySelectorAll('.edge-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.frontageEdgeIndex = parseInt(btn.dataset.edge, 10);
      updateFeasibility();
    });
  });
}

function renderSidebar(result) {
  const { metrics, checks, concept, buildingType, edges, frontageEdgeIndex } = result;

  document.getElementById('subtitle-use').textContent =
    `Phasi Charoen / Bang Waek • ${buildingType.label} (${buildingType.thaiLabel})`;
  document.getElementById('legend-frontage').textContent =
    `Frontage: ${edges[frontageEdgeIndex].label}`;
  document.getElementById('road-width-val').textContent = `${state.roadWidthM.toFixed(1)} m`;
  document.getElementById('road-badge').textContent = `Assumed Road: ${state.roadWidthM.toFixed(1)} m (Unverified)`;

  renderFrontagePills(edges, frontageEdgeIndex);

  document.getElementById('kpi-plot-area').textContent = `${metrics.plotAreaM2.toFixed(1)} m²`;
  document.getElementById('kpi-total-gfa').textContent = `${metrics.totalFloorAreaM2.toFixed(1)} m²`;
  document.getElementById('kpi-far').textContent = `${metrics.far.toFixed(2)} / 4.50`;
  document.getElementById('kpi-open-space').textContent = `${metrics.uncoveredOpenSpaceM2.toFixed(1)} m²`;

  const openPct =
    metrics.plotAreaM2 > 0
      ? ((metrics.uncoveredOpenSpaceM2 / metrics.plotAreaM2) * 100).toFixed(1)
      : '0.0';

  document.getElementById('open-space-compare').innerHTML = `
    <strong>${concept.name}</strong> (${result.floors.length} floors, ${metrics.buildingHeightM.toFixed(1)} m tall)<br/>
    Ground footprint: <strong>${metrics.groundFootprintM2.toFixed(1)} m²</strong> •
    Open space: <strong>${metrics.uncoveredOpenSpaceM2.toFixed(1)} m² (${openPct}%)</strong><br/>
    Zoning OSR (6.5% × GFA): <strong>${metrics.zoningOsrMinM2.toFixed(1)} m²</strong> vs
    ${buildingType.ordinanceCitation}: <strong>${metrics.ordinanceOpenSpaceMinM2.toFixed(1)} m²</strong><br/>
    Governing minimum: <strong>${metrics.governingOpenSpaceMinM2.toFixed(1)} m² (${metrics.governingRule})</strong>
  `;

  const checksEl = document.getElementById('checks-list');
  checksEl.innerHTML = checks
    .map((c) => {
      let statusPill = '<span class="pill pill-pass">PASS</span>';
      if (c.status === 'FAIL') {
        statusPill = '<span class="pill pill-fail">FAIL</span>';
      } else if (c.status === 'NEEDS_VERIFICATION') {
        statusPill = '<span class="pill pill-unverified">NEEDS VERIFICATION</span>';
      }
      const unverifiedPill =
        c.dependsOnUnverified && c.status !== 'NEEDS_VERIFICATION'
          ? `<span class="pill pill-unverified" title="${c.unverifiedReason || ''}">Unverified Input</span>`
          : '';
      return `
        <div class="check-item">
          <div class="check-top">
            <span class="check-name">${c.label}</span>
            <div style="display:flex;gap:4px;align-items:center;">
              ${unverifiedPill}
              ${statusPill}
            </div>
          </div>
          <div class="check-meta">
            <span>Actual: <strong>${c.actual}</strong></span>
            <span>Limit: ${c.limit}</span>
          </div>
          <div class="check-meta">
            <span>${c.citation}</span>
            ${c.unverifiedReason ? `<span>⚠ ${c.unverifiedReason}</span>` : ''}
          </div>
        </div>
      `;
    })
    .join('');
}

function renderWorkedExampleBox() {
  const ex = evaluateWorkedExample({
    landAreaM2: 1000,
    floorsCount: 4,
    floorAreaEachM2: 600,
    roadWidthM: 6,
  });
  document.getElementById('worked-example-box').innerHTML = `
    <strong>Test Case:</strong> 1,000 m² plot, 4 × 600 m² floors =
    <strong>${ex.totalFloorAreaM2.toLocaleString()} m²</strong> • FAR <strong>${ex.far.toFixed(1)}</strong> (≤ ${ex.maxFar}, ${ex.farPass ? 'PASS' : 'FAIL'})<br/>
    Zoning OSR (6.5% × 2,400): <strong>${ex.zoningOsrMinM2} m²</strong> vs
    Ordinance (30% × 1,000): <strong>${ex.ordinanceOpenSpaceMinM2} m²</strong><br/>
    <strong>Governing:</strong> ${ex.governingRule} → <strong>${ex.governingOpenSpaceMinM2} m²</strong> (Remaining ${ex.remainingOpenSpaceM2} m² → ${ex.openSpacePass ? 'PASS' : 'FAIL'})
  `;
}

function updateMapSources(result) {
  if (!map) return;

  const plotSrc = map.getSource('demo-plot');
  if (plotSrc) plotSrc.setData(result.plotGeoJSON);

  const n = state.plotLonLat.length;
  const fi = result.frontageEdgeIndex;
  const frontSrc = map.getSource('demo-frontage');
  if (frontSrc && n >= 2) {
    frontSrc.setData({
      type: 'Feature',
      geometry: {
        type: 'LineString',
        coordinates: [state.plotLonLat[fi], state.plotLonLat[(fi + 1) % n]],
      },
    });
  }

  const edgesSrc = map.getSource('demo-plot-edges');
  if (edgesSrc) {
    edgesSrc.setData({
      type: 'FeatureCollection',
      features: state.plotLonLat.map((p, i) => ({
        type: 'Feature',
        properties: { edgeIndex: i },
        geometry: {
          type: 'LineString',
          coordinates: [p, state.plotLonLat[(i + 1) % n]],
        },
      })),
    });
  }

  const envSrc = map.getSource('demo-envelope');
  if (envSrc) {
    envSrc.setData(
      result.envelopeGeoJSON || { type: 'FeatureCollection', features: [] }
    );
  }

  const floorsSrc = map.getSource('demo-floors');
  if (floorsSrc) floorsSrc.setData(result.floorsGeoJSON);
}

function updateDrawPreview() {
  const count = state.draftVertices.length;
  const error = plotBoundaryError(state.draftVertices);
  document.getElementById('draw-count').textContent = `${count} vertices`;
  document.getElementById('plot-feedback').textContent = count < 3 ? '' : error;
  document.getElementById('btn-finish-draw').disabled = Boolean(error);
  document.getElementById('btn-undo-vertex').disabled = count === 0;
  if (!map) return;
  const ptsSrc = map.getSource('draw-preview-pts');
  const lineSrc = map.getSource('draw-preview-line');
  if (ptsSrc) {
    ptsSrc.setData({
      type: 'FeatureCollection',
      features: state.draftVertices.map((c, idx) => ({
        type: 'Feature',
        properties: { idx },
        geometry: { type: 'Point', coordinates: c },
      })),
    });
  }
  if (lineSrc) {
    const coords =
      state.draftVertices.length >= 3
        ? [...state.draftVertices, state.draftVertices[0]]
        : state.draftVertices;
    lineSrc.setData({
      type: 'FeatureCollection',
      features:
        coords.length >= 2
          ? [{ type: 'Feature', geometry: { type: 'LineString', coordinates: coords } }]
          : [],
    });
  }
}

function updateFeasibility() {
  const result = evaluateSiteFeasibility({
    plotLonLat: state.plotLonLat,
    frontageEdgeIndex: state.frontageEdgeIndex,
    roadWidthM: state.roadWidthM,
    buildingType: state.buildingType,
    conceptId: state.conceptId,
  });
  state.frontageEdgeIndex = result.frontageEdgeIndex;
  updateMapSources(result);
  renderSidebar(result);
  window.__lastFeasibility = result;
}

function rebuildVertexMarkers() {
  markers.forEach((m) => m.remove());
  markers = [];
  if (state.mode !== 'edit' || !map) return;

  state.plotLonLat.forEach((coord, idx) => {
    const el = document.createElement('div');
    el.className = 'vertex-marker';
    el.textContent = `P${idx + 1}`;
    el.title = `Drag P${idx + 1} to edit plot boundary`;

    const marker = new maplibregl.Marker({ element: el, draggable: true })
      .setLngLat(coord)
      .addTo(map);

    const onDrag = ({ type }) => {
      const ll = marker.getLngLat();
      const candidate = state.plotLonLat.slice();
      candidate[idx] = [ll.lng, ll.lat];
      const error = plotBoundaryError(candidate);
      document.getElementById('plot-feedback').textContent = error;
      if (error) {
        if (type === 'dragend') marker.setLngLat(state.plotLonLat[idx]);
        return;
      }
      state.plotLonLat = candidate;
      updateFeasibility();
    };
    marker.on('drag', onDrag);
    marker.on('dragend', onDrag);
    markers.push(marker);
  });
}

function setMode(newMode) {
  state.mode = newMode;
  const drawPanel = document.getElementById('draw-controls');
  const mapHint = document.getElementById('map-hint');
  if (newMode === 'draw') {
    state.draftVertices = [];
    drawPanel.style.display = 'flex';
    map.getCanvas().style.cursor = 'crosshair';
    mapHint.innerHTML =
      '<strong>Draw Mode:</strong> Click on the map to place plot vertices (min 3), then click <strong>Finish Plot</strong>.';
    rebuildVertexMarkers();
    updateDrawPreview();
  } else {
    state.draftVertices = [];
    drawPanel.style.display = 'none';
    map.getCanvas().style.cursor = '';
    mapHint.innerHTML =
      'Drag any <strong>P1–Pn</strong> vertex to reshape • Click a boundary edge to set frontage • Right-drag to orbit/pitch';
    updateDrawPreview();
    rebuildVertexMarkers();
  }
}

async function init() {
  renderWorkedExampleBox();
  renderConceptButtons();

  const ctxResp = await fetch('./data/osm-context.json');
  const osmContext = await ctxResp.json();

  map = new maplibregl.Map({
    container: 'map',
    style: {
      version: 8,
      sources: {},
      layers: [
        {
          id: 'background',
          type: 'background',
          paint: { 'background-color': '#0b111b' },
        },
      ],
    },
    center: [100.440129, 13.738237],
    zoom: 18.1,
    pitch: 56,
    bearing: -18,
    antialias: true,
    attributionControl: false,
  });

  map.addControl(new maplibregl.NavigationControl(), 'bottom-right');
  map.addControl(new maplibregl.AttributionControl({
    compact: false,
    customAttribution: '<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a>',
  }), 'bottom-right');

  map.on('load', () => {
    map.addSource('osm-canals', { type: 'geojson', data: osmContext.canals });
    map.addLayer({
      id: 'osm-canals-line',
      type: 'line',
      source: 'osm-canals',
      paint: { 'line-color': '#1d4ed8', 'line-width': 6, 'line-opacity': 0.7 },
    });

    map.addSource('osm-roads', { type: 'geojson', data: osmContext.roads });
    map.addLayer({
      id: 'osm-roads-line',
      type: 'line',
      source: 'osm-roads',
      paint: {
        'line-color': [
          'match',
          ['get', 'highway'],
          'primary', '#64748b',
          'secondary', '#475569',
          '#334155',
        ],
        'line-width': [
          'match',
          ['get', 'highway'],
          'primary', 10,
          'secondary', 7,
          4,
        ],
      },
    });

    map.addSource('osm-buildings', { type: 'geojson', data: osmContext.buildings });
    map.addLayer({
      id: 'osm-buildings-3d',
      type: 'fill-extrusion',
      source: 'osm-buildings',
      paint: {
        'fill-extrusion-color': '#1e293b',
        'fill-extrusion-height': ['get', 'height'],
        'fill-extrusion-base': 0,
        'fill-extrusion-opacity': 0.85,
      },
    });

    map.addSource('demo-plot', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
    map.addLayer({
      id: 'demo-plot-fill',
      type: 'fill',
      source: 'demo-plot',
      paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.14 },
    });
    map.addLayer({
      id: 'demo-plot-line',
      type: 'line',
      source: 'demo-plot',
      paint: { 'line-color': '#f59e0b', 'line-width': 2.5 },
    });

    // Clickable invisible wide hit-target for choosing any boundary edge as frontage
    map.addSource('demo-plot-edges', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
    map.addLayer({
      id: 'demo-plot-edges-hit',
      type: 'line',
      source: 'demo-plot-edges',
      paint: { 'line-color': '#ffffff', 'line-width': 14, 'line-opacity': 0.01 },
    });

    map.addSource('demo-frontage', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
    map.addLayer({
      id: 'demo-frontage-line',
      type: 'line',
      source: 'demo-frontage',
      paint: {
        'line-color': '#22d3ee',
        'line-width': 4,
        'line-dasharray': [2, 1.5],
      },
    });

    map.addSource('demo-envelope', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
    map.addLayer({
      id: 'demo-envelope-3d',
      type: 'fill-extrusion',
      source: 'demo-envelope',
      paint: {
        'fill-extrusion-color': '#38bdf8',
        'fill-extrusion-height': ['get', 'height'],
        'fill-extrusion-base': ['get', 'base'],
        'fill-extrusion-opacity': 0.15,
      },
    });

    map.addSource('demo-floors', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
    map.addLayer({
      id: 'demo-floors-3d',
      type: 'fill-extrusion',
      source: 'demo-floors',
      paint: {
        'fill-extrusion-color': [
          'case',
          ['get', 'isPodium'],
          '#10b981',
          '#38bdf8',
        ],
        'fill-extrusion-height': ['-', ['get', 'height'], 0.25],
        'fill-extrusion-base': ['get', 'base'],
        'fill-extrusion-opacity': 0.9,
      },
    });

    // Draw-mode preview layers
    map.addSource('draw-preview-line', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
    map.addLayer({
      id: 'draw-preview-line-layer',
      type: 'line',
      source: 'draw-preview-line',
      paint: { 'line-color': '#22d3ee', 'line-width': 2.5, 'line-dasharray': [2, 1] },
    });
    map.addSource('draw-preview-pts', {
      type: 'geojson',
      data: { type: 'FeatureCollection', features: [] },
    });
    map.addLayer({
      id: 'draw-preview-pts-layer',
      type: 'circle',
      source: 'draw-preview-pts',
      paint: {
        'circle-radius': 6,
        'circle-color': '#22d3ee',
        'circle-stroke-width': 2,
        'circle-stroke-color': '#ffffff',
      },
    });

    map.on('click', 'demo-plot-edges-hit', (e) => {
      if (state.mode !== 'edit') return;
      const edgeIdx = e.features?.[0]?.properties?.edgeIndex;
      if (typeof edgeIdx === 'number') {
        state.frontageEdgeIndex = edgeIdx;
        updateFeasibility();
      }
    });

    map.on('mouseenter', 'demo-plot-edges-hit', () => {
      if (state.mode === 'edit') map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'demo-plot-edges-hit', () => {
      if (state.mode === 'edit') map.getCanvas().style.cursor = '';
    });

    map.on('click', (e) => {
      if (state.mode !== 'draw') return;
      state.draftVertices.push([e.lngLat.lng, e.lngLat.lat]);
      updateDrawPreview();
    });

    rebuildVertexMarkers();
    updateFeasibility();
  });

  // Building type switcher
  document.querySelectorAll('#building-type-buttons .type-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      document
        .querySelectorAll('#building-type-buttons .type-pill')
        .forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.buildingType = btn.dataset.type;
      renderConceptButtons();
      updateFeasibility();
    });
  });

  document.getElementById('road-width-slider').addEventListener('input', (e) => {
    state.roadWidthM = parseFloat(e.target.value);
    updateFeasibility();
  });

  document.getElementById('btn-draw').addEventListener('click', () => {
    setMode(state.mode === 'draw' ? 'edit' : 'draw');
  });

  document.getElementById('btn-cancel-draw').addEventListener('click', () => {
    setMode('edit');
  });

  document.getElementById('btn-undo-vertex').addEventListener('click', () => {
    state.draftVertices.pop();
    updateDrawPreview();
  });

  document.getElementById('btn-finish-draw').addEventListener('click', () => {
    if (plotBoundaryError(state.draftVertices)) return;
    state.plotLonLat = state.draftVertices.map((p) => [...p]);
    state.frontageEdgeIndex = 0;
    setMode('edit');
    updateFeasibility();
  });

  document.getElementById('btn-reset').addEventListener('click', () => {
    state.plotLonLat = DEMO_SITE.defaultPlotLonLat.map((p) => [...p]);
    state.frontageEdgeIndex = DEMO_SITE.frontageEdgeIndex;
    state.roadWidthM = DEMO_SITE.defaultRoadWidthM;
    state.buildingType = 'condo';
    state.conceptId = 'courtyard-4f';
    document.getElementById('road-width-slider').value = String(state.roadWidthM);
    document
      .querySelectorAll('#building-type-buttons .type-pill')
      .forEach((b) => b.classList.toggle('active', b.dataset.type === 'condo'));
    setMode('edit');
    renderConceptButtons();
    updateFeasibility();
  });

  window.__feasibilityApp = {
    getState: () => state,
    setPlot: (coords, frontIdx = 0) => {
      const error = plotBoundaryError(coords);
      if (error) throw new RangeError(error);
      state.plotLonLat = coords.map((p) => [...p]);
      state.frontageEdgeIndex = frontIdx;
      rebuildVertexMarkers();
      updateFeasibility();
    },
    setFrontage: (idx) => {
      state.frontageEdgeIndex = idx;
      updateFeasibility();
    },
    setBuildingType: (t) => {
      state.buildingType = t;
      document
        .querySelectorAll('#building-type-buttons .type-pill')
        .forEach((b) => b.classList.toggle('active', b.dataset.type === t));
      renderConceptButtons();
      updateFeasibility();
    },
    setRoadWidth: (w) => {
      state.roadWidthM = w;
      document.getElementById('road-width-slider').value = String(w);
      updateFeasibility();
    },
  };
}

init();
