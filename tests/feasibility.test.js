import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BUILDING_TYPES,
  DEMO_SITE,
  evaluateWorkedExample,
  evaluateSiteFeasibility,
  frontSetbackFromRoadWidth,
  roadHeightFrontSetbackM,
} from '../src/feasibility.js';
import {
  polygonAreaLonLatM2,
  multiPolygonAreaLonLatM2,
  insetPolygonMulti,
  multiPolygonAreaM2,
  plotBoundaryError,
} from '../src/geometry.js';

test('Road-width use-cap labels show transit eligibility without treating it as a lower cap', () => {
  const office = BUILDING_TYPES.office.useCapForRoad;
  assert.deepEqual([15.9, 16, 29.95, 30].map((width) => office(width).maxGfaM2),
    [1000, 2000, 2000, 5000]);
  assert.match(office(6).limitText, /1,000 m² activity area by road width.*station exception can allow up to 5,000 m²/);
  assert.match(BUILDING_TYPES.commercial.useCapForRoad(6).limitText,
    /5,000 m² activity area by road width.*station exception can allow up to 10,000 m²/);
  assert.match(BUILDING_TYPES.condo.useCapForRoad(30).limitText, /under this clause/);
});

test('Plot editing accepts concave rings and rejects crossed or repeated vertices', () => {
  const [a, b, c, d] = [[100.44, 13.738], [100.4402, 13.738],
    [100.4402, 13.7382], [100.44, 13.7382]];
  const notch = [100.4401, 13.73808];
  assert.equal(plotBoundaryError([a, b, c, notch, d]), '');
  assert.match(plotBoundaryError([a, c, b, d]), /cross or overlap/);
  assert.match(plotBoundaryError([a, b, b, d]), /overlap/);
});

test('1,000 m² worked example matches Bangkok Zoning (p.26) & Building Ordinance (p.15)', () => {
  const res = evaluateWorkedExample({
    landAreaM2: 1000,
    floorsCount: 4,
    floorAreaEachM2: 600,
    roadWidthM: 6,
  });

  assert.equal(res.totalFloorAreaM2, 2400);
  assert.equal(res.far, 2.4);
  assert.equal(res.farPass, true);
  assert.equal(res.zoningOsrMinM2, 156);
  assert.equal(res.ordinanceOpenSpaceMinM2, 300);
  assert.equal(res.governingOpenSpaceMinM2, 300);
  assert.match(res.governingRule, /30%/);
  assert.equal(res.remainingOpenSpaceM2, 400);
  assert.equal(res.openSpacePass, true);
});

test('Mapped Bang Waek demo plot area is computed directly from WGS84 coordinates (~1,000 m²)', () => {
  const area = polygonAreaLonLatM2(DEMO_SITE.defaultPlotLonLat);
  assert.ok(Math.abs(area - 1000) < 1.0, `Expected ~1000 m², got ${area.toFixed(2)}`);
});

test('Both low-rise condo concepts pass all modeled checks on the default 6 m site and share 3D/area polygons', () => {
  for (const conceptId of ['courtyard-4f', 'stepped-5f']) {
    const res = evaluateSiteFeasibility({ conceptId, roadWidthM: 6 });
    assert.ok(res.floors.length >= 4);
    assert.equal(res.floorsGeoJSON.features.length, res.floors.length);

    // No modeled check should FAIL on the default site
    const failed = res.checks.filter((c) => c.status === 'FAIL');
    assert.equal(
      failed.length,
      0,
      `Expected no FAIL checks for ${conceptId}, got: ${failed.map((f) => f.id).join(', ')}`
    );

    // Permeable planting check should explicitly show NEEDS_VERIFICATION
    const perm = res.checks.find((c) => c.id === 'permeable');
    assert.equal(perm?.status, 'NEEDS_VERIFICATION');

    // Exact same MultiPolygon coordinates drive 3D extrusion and area totals
    const recomputedSum = res.floorsGeoJSON.features.reduce(
      (sum, feat) => sum + multiPolygonAreaLonLatM2(feat.geometry.coordinates),
      0
    );
    assert.ok(
      Math.abs(recomputedSum - res.metrics.totalFloorAreaM2) < 0.05,
      `Mismatch between 3D floor polygons (${recomputedSum}) and reported total (${res.metrics.totalFloorAreaM2})`
    );
  }
});

test('Road-height limit steps back upper envelope slices and responds to road width edits', () => {
  assert.equal(frontSetbackFromRoadWidth(6), 3.0);
  assert.ok(Math.abs(frontSetbackFromRoadWidth(12) - 1.2) < 1e-9);
  // At 6 m road, 23 m height requires 23/2 - 6 = 5.5 m front setback (> 3.0 m base)
  assert.equal(roadHeightFrontSetbackM(6, 23), 5.5);
  // At 12 m road, 23 m height requires max(1.2, 23/2 - 12) = 1.2 m
  assert.ok(Math.abs(roadHeightFrontSetbackM(12, 23) - 1.2) < 1e-9);

  const narrow = evaluateSiteFeasibility({ conceptId: 'stepped-5f', roadWidthM: 6 });
  const wide = evaluateSiteFeasibility({ conceptId: 'stepped-5f', roadWidthM: 12 });

  // Narrow road (6 m) has stepped upper envelope slices above 18 m; wide road (12 m) expands forward
  assert.ok(narrow.envelopeGeoJSON.features.length > wide.envelopeGeoJSON.features.length);
  assert.ok(wide.metrics.totalFloorAreaM2 > narrow.metrics.totalFloorAreaM2);
});

test('L-shaped concave plot regression: inset preserves concavity and handles disconnected pieces', () => {
  // L-shaped plot in local meters: 30m x 30m square with a 15m x 15m NE notch removed
  const lShapeMeters = [
    [0, 0],
    [0, 30],
    [15, 30],
    [15, 15],
    [30, 15],
    [30, 0],
  ];
  const insetL = insetPolygonMulti(lShapeMeters, [3, 2, 2, 2, 2, 2]);
  assert.equal(insetL.length, 1, 'L-shape should remain 1 connected concave polygon');
  const outerRing = insetL[0][0];
  assert.ok(outerRing.length > 6, `Expected concave L-shape with >5 vertices, got ${outerRing.length}`);
  const insetArea = multiPolygonAreaM2(insetL);
  // Full 30x30 minus 3m front and 2m other sides would be 25*26=650; L-shape must be much smaller (~440 m²)
  assert.ok(insetArea < 500 && insetArea > 350, `Expected L-shape inset ~440 m², got ${insetArea.toFixed(1)}`);

  // Narrow-necked dumbbell plot: two 20x20 pads connected by a 3m-wide bridge -> 2m inset pinches bridge into 2 disconnected pieces
  const dumbbell = [
    [0, 0], [0, 20], [20, 20], [20, 11.5], [30, 11.5], [30, 20],
    [50, 20], [50, 0], [30, 0], [30, 8.5], [20, 8.5], [20, 0],
  ];
  const insetDumbbell = insetPolygonMulti(dumbbell, Array(12).fill(2));
  assert.equal(insetDumbbell.length, 2, 'Pinched dumbbell should split into 2 disconnected pieces');
});

test('Custom drawn polygon and frontage edge selection update setbacks and edge metadata', () => {
  // 4-vertex rectangular-ish drawn plot (~25m x 40m)
  const drawnPlot = [
    [100.4400, 13.7380],
    [100.4400, 13.73836],
    [100.44023, 13.73836],
    [100.44023, 13.7380],
  ];
  const f0 = evaluateSiteFeasibility({
    plotLonLat: drawnPlot,
    frontageEdgeIndex: 0,
    roadWidthM: 6,
    buildingType: 'condo',
  });
  const f1 = evaluateSiteFeasibility({
    plotLonLat: drawnPlot,
    frontageEdgeIndex: 1,
    roadWidthM: 6,
    buildingType: 'condo',
  });

  assert.equal(f0.edges.length, 4);
  assert.equal(f0.frontageEdgeIndex, 0);
  assert.equal(f1.frontageEdgeIndex, 1);
  assert.match(f1.checks.find((c) => c.id === 'front-setback').label, /P2–P3/);
  assert.notEqual(
    f0.metrics.totalFloorAreaM2.toFixed(1),
    f1.metrics.totalFloorAreaM2.toFixed(1)
  );
});

test('Building type switching applies 10% open space for Commercial and road-width caps for Office', () => {
  // Commercial: 10% Ordinance open space (100 m² on 1,000 m²), so Zoning OSR (6.5% x GFA) governs
  const comm = evaluateSiteFeasibility({
    buildingType: 'commercial',
    conceptId: 'mall-4f',
    roadWidthM: 6,
  });
  assert.ok(Math.abs(comm.metrics.ordinanceOpenSpaceMinM2 - comm.metrics.plotAreaM2 * 0.1) < 0.1);
  assert.match(comm.metrics.governingRule, /OSR 6\.5%/);
  assert.equal(comm.checks.find((c) => c.id === 'use-cap').status, 'PASS');

  // Office: 6 m road caps GFA at 1,000 m² -> 2F boutique passes, 4F mid-rise fails
  const off2 = evaluateSiteFeasibility({
    buildingType: 'office',
    conceptId: 'office-2f',
    roadWidthM: 6,
  });
  const off4 = evaluateSiteFeasibility({
    buildingType: 'office',
    conceptId: 'office-4f',
    roadWidthM: 6,
  });
  assert.equal(off2.checks.find((c) => c.id === 'use-cap').status, 'PASS');
  assert.equal(off4.checks.find((c) => c.id === 'use-cap').status, 'FAIL');
});
