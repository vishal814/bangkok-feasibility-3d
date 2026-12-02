import {
  lonLatToMeters,
  metersToLonLat,
  polygonAreaLonLatM2,
  multiPolygonAreaLonLatM2,
  insetPolygonMulti,
  clipMultiPolygonDepthFromFrontage,
  closeRing,
} from './geometry.js';

export const DEMO_SITE = {
  zoneCode: 'ย.6-27',
  districtNote: 'Phasi Charoen / Taling Chan (Bang Waek)',
  streetName: 'ซอยบางแวก 54 (Soi Bang Waek 54)',
  frontageEdgeIndex: 0, // P1 -> P2
  defaultRoadWidthM: 6,
  // Illustrative 5-vertex irregular plot (~1,000 m²) on east side of Soi Bang Waek 54
  defaultPlotLonLat: [
    [100.439968, 13.738100], // P1: SW corner on Soi 54
    [100.439968, 13.738371], // P2: NW corner on Soi 54
    [100.440237, 13.738407], // P3: NE corner
    [100.440271, 13.738227], // P4: E kink vertex
    [100.440203, 13.738082], // P5: SE corner
  ],
};

export const BUILDING_TYPES = {
  condo: {
    id: 'condo',
    label: 'Low-Rise Condo',
    thaiLabel: 'อาคารอยู่อาศัยรวม',
    ordinanceOpenSpaceRatio: 0.30, // Building Ordinance p. 15, Clause 52(1)
    ordinanceCitation: 'Ordinance 30% (Clause 52(1))',
    useCapForRoad: (roadWidthM) => ({
      maxGfaM2: roadWidthM >= 30 ? Infinity : 10000,
      usesGfaProxy: false,
      citation: 'Zoning Plan p. 24, Clause 13(11)',
      label: 'Condo Area Cap — Road-Only Screening (ย.6)',
      limitText:
        roadWidthM >= 30
          ? 'No cap under this clause with a qualifying ≥ 30 m public right-of-way'
          : '≤ 10,000 m² by road width. A qualifying station exception can remove this cap.',
    }),
    concepts: {
      'courtyard-4f': {
        id: 'courtyard-4f',
        name: 'Concept A — 4F Garden Courtyard',
        subtitle: '4 floors (12.8 m) • Rear garden notch',
        floors: 4,
        floorHeightM: 3.2,
        depthKeepRatio: 0.70,
      },
      'stepped-5f': {
        id: 'stepped-5f',
        name: 'Concept B — 5F Max-Envelope',
        subtitle: '5 floors (16.0 m ≤ 18 m) • Stepped 2m/3m',
        floors: 5,
        floorHeightM: 3.2,
        depthKeepRatio: 0.85,
      },
    },
  },
  commercial: {
    id: 'commercial',
    label: 'Commercial',
    thaiLabel: 'อาคารพาณิชยกรรม',
    ordinanceOpenSpaceRatio: 0.10, // Building Ordinance p. 15, Clause 52(2)
    ordinanceCitation: 'Ordinance 10% (Clause 52(2))',
    useCapForRoad: (roadWidthM) => ({
      maxGfaM2: roadWidthM >= 30 ? 10000 : 5000,
      usesGfaProxy: true,
      citation: 'Zoning Plan p. 25, Clause 13(12)',
      label: 'Commercial Activity Cap — Road-Only Screening (GFA Proxy, ย.6)',
      limitText:
        roadWidthM >= 30
          ? '≤ 10,000 m² activity area by road width'
          : '≤ 5,000 m² activity area by road width. A qualifying station exception can allow up to 10,000 m².',
    }),
    concepts: {
      'retail-3f': {
        id: 'retail-3f',
        name: 'Concept A — 3F Retail Strip',
        subtitle: '3 floors (11.4 m) • 85% depth + parking',
        floors: 3,
        floorHeightM: 3.8,
        depthKeepRatio: 0.85,
      },
      'mall-4f': {
        id: 'mall-4f',
        name: 'Concept B — 4F Commercial Block',
        subtitle: '4 floors (15.2 m) • Full 90% plate (10% open)',
        floors: 4,
        floorHeightM: 3.8,
        depthKeepRatio: 1.0,
      },
    },
  },
  office: {
    id: 'office',
    label: 'Office',
    thaiLabel: 'สำนักงาน',
    ordinanceOpenSpaceRatio: 0.10, // Building Ordinance p. 15, Clause 52(2)
    ordinanceCitation: 'Ordinance 10% (Clause 52(2))',
    useCapForRoad: (roadWidthM) => {
      let maxGfaM2 = 1000;
      let limitText = '≤ 1,000 m² activity area by road width (< 16 m)';
      if (roadWidthM >= 30) {
        maxGfaM2 = 5000;
        limitText = '≤ 5,000 m² activity area by road width (≥ 30 m)';
      } else if (roadWidthM >= 16) {
        maxGfaM2 = 2000;
        limitText = '≤ 2,000 m² activity area by road width (16 m to under 30 m)';
      }
      if (maxGfaM2 < 5000) limitText += '. A qualifying station exception can allow up to 5,000 m².';
      return {
        maxGfaM2,
        usesGfaProxy: true,
        citation: 'Zoning Plan p. 25, Clause 13(13)',
        label: 'Office Activity Cap — Road-Only Screening (GFA Proxy, ย.6)',
        limitText,
      };
    },
    concepts: {
      'office-2f': {
        id: 'office-2f',
        name: 'Concept A — 2F Boutique Office',
        subtitle: '2 floors (7.2 m) • Compact floor plates',
        floors: 2,
        floorHeightM: 3.6,
        depthKeepRatio: 0.62,
      },
      'office-4f': {
        id: 'office-4f',
        name: 'Concept B — 4F Mid-Rise Office',
        subtitle: '4 floors (14.4 m) • Deeper floor plates',
        floors: 4,
        floorHeightM: 3.6,
        depthKeepRatio: 0.90,
      },
    },
  },
};

// Backwards-compatible flat lookup for existing tests/callers
export const CONCEPTS = {
  ...BUILDING_TYPES.condo.concepts,
  ...BUILDING_TYPES.commercial.concepts,
  ...BUILDING_TYPES.office.concepts,
};

/**
 * Bangkok Building Control Ordinance (y07.pdf p. 15, Clause 50)
 */
export function frontSetbackFromRoadWidth(roadWidthM) {
  if (roadWidthM < 10) {
    return Math.max(0, 6.0 - roadWidthM / 2.0);
  }
  if (roadWidthM <= 20) {
    return 0.1 * roadWidthM;
  }
  return 2.0;
}

/**
 * Road-height limit (2:1 sky-exposure plane from opposite side of road)
 */
export function roadHeightFrontSetbackM(roadWidthM, heightM) {
  const base = frontSetbackFromRoadWidth(roadWidthM);
  return Math.max(base, heightM / 2.0 - roadWidthM);
}

/**
 * Evaluate the 1,000 m² worked example (4 x 600 m² floors) against
 * bangkok-plan-full.pdf p. 26 (FAR <= 4.5, OSR >= 6.5%) and
 * building-ordinance.pdf p. 15, Clause 52(1) (30% residential open space).
 */
export function evaluateWorkedExample({
  landAreaM2 = 1000,
  floorsCount = 4,
  floorAreaEachM2 = 600,
  roadWidthM = 6,
} = {}) {
  const totalFloorAreaM2 = floorsCount * floorAreaEachM2;
  const groundFootprintM2 = floorAreaEachM2;
  const remainingOpenSpaceM2 = Math.max(0, landAreaM2 - groundFootprintM2);
  const far = landAreaM2 > 0 ? totalFloorAreaM2 / landAreaM2 : 0;
  const zoningOsrMinM2 = 0.065 * totalFloorAreaM2;
  const ordinanceOpenSpaceMinM2 = 0.30 * landAreaM2;
  const governingOpenSpaceMinM2 = Math.max(zoningOsrMinM2, ordinanceOpenSpaceMinM2);
  const governingRule =
    ordinanceOpenSpaceMinM2 >= zoningOsrMinM2
      ? 'Building Ordinance 30% (Clause 52(1))'
      : 'Zoning OSR 6.5% (Clause 13(2))';
  const permeableMinM2 = 0.5 * governingOpenSpaceMinM2;

  return {
    landAreaM2,
    floorsCount,
    floorAreaEachM2,
    totalFloorAreaM2,
    groundFootprintM2,
    remainingOpenSpaceM2,
    far,
    maxFar: 4.5,
    farPass: far <= 4.5,
    zoningOsrMinM2,
    ordinanceOpenSpaceMinM2,
    governingOpenSpaceMinM2,
    governingRule,
    openSpacePass: remainingOpenSpaceM2 >= governingOpenSpaceMinM2,
    permeableMinM2,
    frontSetbackM: frontSetbackFromRoadWidth(roadWidthM),
  };
}

function multiPolyMetersToLonLat(multiPolyMeters, ref) {
  return multiPolyMeters.map((rings) =>
    rings.map((ring) => closeRing(ring.map((p) => metersToLonLat(p, ref))))
  );
}

/**
 * Compute full 3D feasibility model from mapped plot coordinates, frontage edge,
 * building type, and road-width assumptions.
 */
export function evaluateSiteFeasibility({
  plotLonLat = DEMO_SITE.defaultPlotLonLat,
  roadWidthM = DEMO_SITE.defaultRoadWidthM,
  roadWidthVerified = false,
  plotOutlineVerified = false,
  buildingType = 'condo',
  conceptId = null,
  frontageEdgeIndex = DEMO_SITE.frontageEdgeIndex,
} = {}) {
  const bType = BUILDING_TYPES[buildingType] || BUILDING_TYPES.condo;
  const conceptKeys = Object.keys(bType.concepts);
  const resolvedConceptId =
    conceptId && bType.concepts[conceptId] ? conceptId : conceptKeys[0];
  const concept = bType.concepts[resolvedConceptId];

  const ref = plotLonLat[0];
  const plotMeters = plotLonLat.map((p) => lonLatToMeters(p, ref));
  const plotAreaM2 = polygonAreaLonLatM2(plotLonLat);
  const nEdges = plotMeters.length;
  const safeFrontIdx = ((frontageEdgeIndex % nEdges) + nEdges) % nEdges;

  const edges = plotMeters.map((p1, i) => {
    const j = (i + 1) % nEdges;
    const p2 = plotMeters[j];
    return {
      index: i,
      label: `P${i + 1}–P${j + 1}`,
      lengthM: Math.hypot(p2[0] - p1[0], p2[1] - p1[1]),
    };
  });

  const frontSetbackM = frontSetbackFromRoadWidth(roadWidthM);

  const makeInsets = (frontDist, sideRearDist) =>
    Array.from({ length: nEdges }, (_, i) =>
      i === safeFrontIdx ? frontDist : sideRearDist
    );

  // Build stepped 3D envelope slices reflecting both side setbacks (2m -> 3m at 9m)
  // and the 2:1 road-height setback plane up to the 23 m low-rise cap.
  const maxEnvelopeHeightM = 23.0;
  const breakRoadH = Math.min(
    maxEnvelopeHeightM,
    2.0 * (roadWidthM + frontSetbackM)
  );
  const envelopeSlices = [];
  const sliceBounds = [0, 9.0, breakRoadH, 20.5, maxEnvelopeHeightM]
    .filter((v, i, arr) => v >= 0 && v <= maxEnvelopeHeightM && arr.indexOf(v) === i)
    .sort((a, b) => a - b);

  for (let i = 0; i < sliceBounds.length - 1; i++) {
    const base = sliceBounds[i];
    const top = sliceBounds[i + 1];
    if (top - base < 0.2) continue;
    const sideDist = top <= 9.0 + 1e-6 ? 2.0 : 3.0;
    const frontDist = roadHeightFrontSetbackM(roadWidthM, top);
    const mpMeters = insetPolygonMulti(plotMeters, makeInsets(frontDist, sideDist));
    if (mpMeters.length > 0) {
      envelopeSlices.push({
        type: 'Feature',
        properties: { base, height: top, frontSetbackM: frontDist },
        geometry: {
          type: 'MultiPolygon',
          coordinates: multiPolyMetersToLonLat(mpMeters, ref),
        },
      });
    }
  }

  // Generate explicit floor MultiPolygons (single source of truth for 3D + area totals)
  const frontP1 = plotMeters[safeFrontIdx];
  const frontP2 = plotMeters[(safeFrontIdx + 1) % nEdges];

  const floors = [];
  for (let f = 1; f <= concept.floors; f++) {
    const baseM = (f - 1) * concept.floorHeightM;
    const heightM = f * concept.floorHeightM;
    const sideRearSetback = f <= 2 ? 2.0 : 3.0;
    const floorFrontSetback = roadHeightFrontSetbackM(roadWidthM, heightM);

    const basePlateMulti = insetPolygonMulti(
      plotMeters,
      makeInsets(floorFrontSetback, sideRearSetback)
    );
    const shapedMulti =
      concept.depthKeepRatio < 0.999
        ? clipMultiPolygonDepthFromFrontage(
            basePlateMulti,
            frontP1,
            frontP2,
            concept.depthKeepRatio
          )
        : basePlateMulti;

    const multiPolyLonLat = multiPolyMetersToLonLat(shapedMulti, ref);
    const areaM2 = multiPolygonAreaLonLatM2(multiPolyLonLat);

    floors.push({
      floor: f,
      baseM,
      heightM,
      frontSetbackM: floorFrontSetback,
      sideRearSetbackM: sideRearSetback,
      multiPolyLonLat,
      pieceCount: multiPolyLonLat.length,
      areaM2,
    });
  }

  const totalFloorAreaM2 = floors.reduce((sum, fl) => sum + fl.areaM2, 0);
  const groundFootprintM2 = floors.length > 0 ? floors[0].areaM2 : 0;
  const buildingHeightM = concept.floors * concept.floorHeightM;
  const uncoveredOpenSpaceM2 = Math.max(0, plotAreaM2 - groundFootprintM2);

  const far = plotAreaM2 > 0 ? totalFloorAreaM2 / plotAreaM2 : 0;
  const zoningOsrMinM2 = 0.065 * totalFloorAreaM2;
  const ordinanceOpenSpaceMinM2 = bType.ordinanceOpenSpaceRatio * plotAreaM2;
  const governingOpenSpaceMinM2 = Math.max(zoningOsrMinM2, ordinanceOpenSpaceMinM2);
  const governingRule =
    ordinanceOpenSpaceMinM2 >= zoningOsrMinM2
      ? bType.ordinanceCitation
      : 'Zoning OSR 6.5% (Clause 13(2))';
  const permeableMinM2 = 0.5 * governingOpenSpaceMinM2;
  const roadEnvelopeMaxHeightM = 2.0 * (roadWidthM + frontSetbackM);

  const farPass = far <= 4.5 && totalFloorAreaM2 > 0;
  const openSpacePass =
    uncoveredOpenSpaceM2 >= governingOpenSpaceMinM2 && totalFloorAreaM2 > 0;
  const frontSetbackPass = floors.every((fl) => fl.areaM2 > 0);
  const heightRoadPass = buildingHeightM <= roadEnvelopeMaxHeightM;

  const useCap = bType.useCapForRoad(roadWidthM);
  const useCapPass = totalFloorAreaM2 <= useCap.maxGfaM2;
  const isLargeBuilding = totalFloorAreaM2 > 2000;

  const checks = [
    {
      id: 'far',
      label: 'FAR (Max 4.5 : 1)',
      citation: 'Zoning Plan p. 26, Clause 13(1)',
      actual: `${far.toFixed(2)} : 1`,
      limit: '≤ 4.50 : 1',
      status: farPass ? 'PASS' : 'FAIL',
      pass: farPass,
      dependsOnUnverified: !plotOutlineVerified,
      unverifiedReason: !plotOutlineVerified ? 'Illustrative / user-drawn plot' : null,
    },
    {
      id: 'open-space',
      label: `Governing Open Space (${governingRule})`,
      citation: `Zoning p. 26 + ${bType.ordinanceCitation}`,
      actual: `${uncoveredOpenSpaceM2.toFixed(1)} m² (${plotAreaM2 > 0 ? ((uncoveredOpenSpaceM2 / plotAreaM2) * 100).toFixed(1) : '0.0'}%)`,
      limit: `≥ ${governingOpenSpaceMinM2.toFixed(1)} m² (OSR ${zoningOsrMinM2.toFixed(0)} vs Ord ${ordinanceOpenSpaceMinM2.toFixed(0)})`,
      status: openSpacePass ? 'PASS' : 'FAIL',
      pass: openSpacePass,
      dependsOnUnverified: !plotOutlineVerified || !roadWidthVerified,
      unverifiedReason: 'Plot & setback-derived footprint',
    },
    {
      id: 'permeable',
      label: 'Permeable Planted Area (≥ 50% of req. open space)',
      citation: 'Zoning Plan p. 26, Clause 13(2)',
      actual: `~${uncoveredOpenSpaceM2.toFixed(1)} m² uncovered (estimated capacity)`,
      limit: `≥ ${permeableMinM2.toFixed(1)} m² permeable`,
      status: uncoveredOpenSpaceM2 >= permeableMinM2 ? 'NEEDS_VERIFICATION' : 'FAIL',
      pass: uncoveredOpenSpaceM2 >= permeableMinM2,
      dependsOnUnverified: true,
      unverifiedReason: 'Estimated planting capacity only; landscape design unmodeled',
    },
    {
      id: 'front-setback',
      label: `Front Setback (${edges[safeFrontIdx].label})`,
      citation: 'Ordinance p. 15, Clause 50',
      actual: `${frontSetbackM.toFixed(2)} m base (floor-adjusted)`,
      limit:
        roadWidthM < 10
          ? `6 m from centerline (${roadWidthM.toFixed(1)} m road)`
          : `≥ ${frontSetbackM.toFixed(2)} m`,
      status: frontSetbackPass ? 'PASS' : 'FAIL',
      pass: frontSetbackPass,
      dependsOnUnverified: !roadWidthVerified,
      unverifiedReason: `Assumed road width (${roadWidthM.toFixed(1)} m)`,
    },
    {
      id: 'height-road',
      label: '2× Road-Width Height Limit (Applied Per Floor)',
      citation: 'Building Control Act (2 × [road + setback])',
      actual: `${buildingHeightM.toFixed(1)} m`,
      limit: `≤ ${roadEnvelopeMaxHeightM.toFixed(1)} m before stepback`,
      status: heightRoadPass ? 'PASS' : 'FAIL',
      pass: heightRoadPass,
      dependsOnUnverified: !roadWidthVerified,
      unverifiedReason: `Assumed road width (${roadWidthM.toFixed(1)} m)`,
    },
    {
      id: 'use-cap',
      label: useCap.label,
      citation: useCap.citation,
      actual: useCap.usesGfaProxy
        ? `${totalFloorAreaM2.toFixed(0)} m² (GFA proxy for activity area)`
        : `${totalFloorAreaM2.toFixed(0)} m²`,
      limit: useCap.limitText,
      status: useCapPass ? 'PASS' : 'FAIL',
      pass: useCapPass,
      dependsOnUnverified: true,
      unverifiedReason: useCap.usesGfaProxy
        ? `500 m station exception not evaluated. GFA estimates activity area (${roadWidthM.toFixed(1)} m road).`
        : `500 m station exception not evaluated (${roadWidthM.toFixed(1)} m road).`,
    },
    {
      id: 'large-bldg',
      label: 'Large Building Threshold (> 2,000 m²)',
      citation: 'Building Control Act (อาคารขนาดใหญ่)',
      actual: `${totalFloorAreaM2.toFixed(0)} m²`,
      limit: isLargeBuilding
        ? 'Triggers extra fire access, parking & road-width checks'
        : '≤ 2,000 m² (not triggered)',
      status: isLargeBuilding ? 'NEEDS_VERIFICATION' : 'PASS',
      pass: !isLargeBuilding || roadWidthM >= 6,
      dependsOnUnverified: isLargeBuilding,
      unverifiedReason: isLargeBuilding
        ? `Additional large-building checks not modeled (assumed ${roadWidthM.toFixed(1)} m road)`
        : null,
    },
  ];

  return {
    buildingType: bType,
    concept,
    plotLonLat,
    plotAreaM2,
    edges,
    frontageEdgeIndex: safeFrontIdx,
    roadWidthM,
    frontSetbackM,
    maxEnvelopeHeightM,
    envelopeGeoJSON: {
      type: 'FeatureCollection',
      features: envelopeSlices,
    },
    floors,
    floorsGeoJSON: {
      type: 'FeatureCollection',
      features: floors
        .filter((fl) => fl.multiPolyLonLat.length > 0)
        .map((fl) => ({
          type: 'Feature',
          properties: {
            floor: fl.floor,
            base: fl.baseM,
            height: fl.heightM,
            areaM2: fl.areaM2,
            isPodium: fl.floor <= 2,
          },
          geometry: {
            type: 'MultiPolygon',
            coordinates: fl.multiPolyLonLat,
          },
        })),
    },
    plotGeoJSON: {
      type: 'Feature',
      properties: { areaM2: plotAreaM2 },
      geometry: { type: 'Polygon', coordinates: [closeRing(plotLonLat)] },
    },
    metrics: {
      plotAreaM2,
      totalFloorAreaM2,
      groundFootprintM2,
      buildingHeightM,
      uncoveredOpenSpaceM2,
      far,
      zoningOsrMinM2,
      ordinanceOpenSpaceMinM2,
      governingOpenSpaceMinM2,
      governingRule,
      permeableMinM2,
      roadEnvelopeMaxHeightM,
    },
    checks,
  };
}
