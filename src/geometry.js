// The static page loads the self-contained browser bundle before app.js.
// Node tests resolve the same library version through package-lock.json.
const polygonClipping = typeof window === 'undefined'
  ? (await import('polygon-clipping')).default
  : globalThis.polygonClipping;

/**
 * Local tangent-plane projection and polygon geometry utilities.
 * All area and setback calculations run in local meters (x = east, y = north)
 * so the exact same floor polygons drive both 3D extrusion and area totals.
 */

const M_PER_DEG_LAT = 110632.0;

export function mPerDegLon(refLat) {
  return 111320.0 * Math.cos((refLat * Math.PI) / 180.0);
}

export function lonLatToMeters(lonLat, refLonLat) {
  const [lon, lat] = lonLat;
  const [refLon, refLat] = refLonLat;
  return [(lon - refLon) * mPerDegLon(refLat), (lat - refLat) * M_PER_DEG_LAT];
}

export function metersToLonLat(xy, refLonLat) {
  const [x, y] = xy;
  const [refLon, refLat] = refLonLat;
  return [refLon + x / mPerDegLon(refLat), refLat + y / M_PER_DEG_LAT];
}

export function stripClosingVertex(ring) {
  if (!ring || ring.length < 2) return ring || [];
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] === last[0] && first[1] === last[1]) {
    return ring.slice(0, -1);
  }
  return ring;
}

export function closeRing(ring) {
  if (!ring || ring.length === 0) return [];
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (first[0] === last[0] && first[1] === last[1]) return ring;
  return [...ring, first];
}

export function signedAreaM2(ring) {
  const open = stripClosingVertex(ring);
  if (!open || open.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < open.length; i++) {
    const [x1, y1] = open[i];
    const [x2, y2] = open[(i + 1) % open.length];
    sum += x1 * y2 - x2 * y1;
  }
  return sum / 2.0;
}

export function polygonAreaM2(ring) {
  return Math.abs(signedAreaM2(ring));
}

export function polygonAreaLonLatM2(lonLatRing) {
  const open = stripClosingVertex(lonLatRing);
  if (!open || open.length < 3) return 0;
  const ref = open[0];
  return polygonAreaM2(open.map((p) => lonLatToMeters(p, ref)));
}

export function plotBoundaryError(ring) {
  if (ring.length < 3) return 'Add at least three vertices.';
  const points = ring.map((point) => lonLatToMeters(point, ring[0]));
  const cross = (a, b, c) =>
    (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const onSegment = (a, b, p) =>
    p.every((value, axis) => value >= Math.min(a[axis], b[axis]) &&
      value <= Math.max(a[axis], b[axis]));
  const direction = (a, b, c) => {
    const turn = cross(a, b, c);
    return Math.abs(turn) < 1e-7 ? 0 : Math.sign(turn);
  };
  const overlaps = (a, b, c, d) => {
    const abc = direction(a, b, c);
    const abd = direction(a, b, d);
    const cda = direction(c, d, a);
    const cdb = direction(c, d, b);
    return (abc * abd < 0 && cda * cdb < 0) ||
      (abc === 0 && onSegment(a, b, c)) || (abd === 0 && onSegment(a, b, d)) ||
      (cda === 0 && onSegment(c, d, a)) || (cdb === 0 && onSegment(c, d, b));
  };

  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    const next = points[(i + 2) % points.length];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.001) {
      return 'Separate overlapping vertices.';
    }
    if (direction(a, b, next) === 0 &&
        (a[0] - b[0]) * (next[0] - b[0]) + (a[1] - b[1]) * (next[1] - b[1]) > 0) {
      return 'Plot edges cannot cross or overlap.';
    }
    for (let j = i + 2; j < points.length; j++) {
      if (i === 0 && j === points.length - 1) continue;
      if (overlaps(a, b, points[j], points[(j + 1) % points.length])) {
        return 'Plot edges cannot cross or overlap.';
      }
    }
  }

  return polygonAreaM2(points) < 1e-6 ? 'Draw a boundary that encloses an area.' : '';
}

/**
 * Area of a GeoJSON Polygon coordinates array ([outerRing, ...holeRings]) in m².
 */
export function geoPolygonLonLatAreaM2(rings, refLonLat) {
  if (!rings || rings.length === 0) return 0;
  const ref = refLonLat || rings[0][0];
  let area = polygonAreaM2(rings[0].map((p) => lonLatToMeters(p, ref)));
  for (let h = 1; h < rings.length; h++) {
    area -= polygonAreaM2(rings[h].map((p) => lonLatToMeters(p, ref)));
  }
  return Math.max(0, area);
}

/**
 * Area of a MultiPolygon in local meters: [[[outerRing], ...holes], ...]
 */
export function multiPolygonAreaM2(multiPoly) {
  if (!multiPoly || multiPoly.length === 0) return 0;
  let total = 0;
  for (const poly of multiPoly) {
    if (!poly || poly.length === 0) continue;
    let a = polygonAreaM2(poly[0]);
    for (let h = 1; h < poly.length; h++) {
      a -= polygonAreaM2(poly[h]);
    }
    total += Math.max(0, a);
  }
  return total;
}

/**
 * Area of a MultiPolygon in [lon, lat] coordinates.
 */
export function multiPolygonAreaLonLatM2(multiPolyLonLat) {
  if (!multiPolyLonLat || multiPolyLonLat.length === 0) return 0;
  const ref = multiPolyLonLat[0]?.[0]?.[0];
  if (!ref) return 0;
  return multiPolyLonLat.reduce(
    (sum, rings) => sum + geoPolygonLonLatAreaM2(rings, ref),
    0
  );
}

/**
 * Build a closed capsule (stadium) ring of radius `r` around segment [p1, p2].
 */
function segmentCapsuleRing(p1, p2, r, arcSteps = 8) {
  const dx = p2[0] - p1[0];
  const dy = p2[1] - p1[1];
  const len = Math.hypot(dx, dy);
  const baseAngle = len > 1e-9 ? Math.atan2(dy, dx) : 0;

  const pts = [];
  // Semicircle around p2 from (baseAngle - pi/2) to (baseAngle + pi/2)
  for (let k = 0; k <= arcSteps; k++) {
    const ang = baseAngle - Math.PI / 2 + (Math.PI * k) / arcSteps;
    pts.push([p2[0] + r * Math.cos(ang), p2[1] + r * Math.sin(ang)]);
  }
  // Semicircle around p1 from (baseAngle + pi/2) to (baseAngle + 3*pi/2)
  for (let k = 0; k <= arcSteps; k++) {
    const ang = baseAngle + Math.PI / 2 + (Math.PI * k) / arcSteps;
    pts.push([p1[0] + r * Math.cos(ang), p1[1] + r * Math.sin(ang)]);
  }
  return closeRing(pts);
}

/**
 * True polygon inward offset preserving concave shapes, notches, and disconnected pieces.
 * Computes P \ U_i Capsule(edge_i, d_i) using polygon-clipping.
 * Returns a MultiPolygon in local meters: [ [outerRing, ...holes], ... ].
 */
export function insetPolygonMulti(ringMeters, edgeInsets) {
  const open = stripClosingVertex(ringMeters);
  if (!open || open.length < 3) return [];

  const subject = [[closeRing(open)]];
  const capsules = [];
  for (let i = 0; i < open.length; i++) {
    const d = edgeInsets[i] ?? 0;
    if (d <= 1e-6) continue;
    const p1 = open[i];
    const p2 = open[(i + 1) % open.length];
    capsules.push([segmentCapsuleRing(p1, p2, d)]);
  }

  if (capsules.length === 0) return subject;
  const result = polygonClipping.difference(subject, ...capsules);
  // Filter out degenerate slivers (< 0.5 m²)
  return result.filter((poly) => {
    const a = multiPolygonAreaM2([poly]);
    return a >= 0.5;
  });
}

/**
 * Clip a MultiPolygon (in meters) to keep only the region within `keepRatio`
 * of the depth measured perpendicular to frontage [frontP1, frontP2].
 * Preserves concave shapes and disconnected pieces.
 */
export function clipMultiPolygonDepthFromFrontage(
  multiPolyMeters,
  frontP1,
  frontP2,
  keepRatio
) {
  if (!multiPolyMeters || multiPolyMeters.length === 0 || keepRatio >= 0.999) {
    return multiPolyMeters;
  }
  const dx = frontP2[0] - frontP1[0];
  const dy = frontP2[1] - frontP1[1];
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return multiPolyMeters;

  const tx = dx / len;
  const ty = dy / len;
  let nx = -ty;
  let ny = tx;

  // Orient normal toward the centroid of the first polygon
  const pts0 = stripClosingVertex(multiPolyMeters[0][0]);
  const cx = pts0.reduce((s, p) => s + p[0], 0) / pts0.length;
  const cy = pts0.reduce((s, p) => s + p[1], 0) / pts0.length;
  if ((cx - frontP1[0]) * nx + (cy - frontP1[1]) * ny < 0) {
    nx = -nx;
    ny = -ny;
  }

  const allPts = multiPolyMeters.flatMap((poly) => stripClosingVertex(poly[0]));
  const projsN = allPts.map(([x, y]) => (x - frontP1[0]) * nx + (y - frontP1[1]) * ny);
  const projsT = allPts.map(([x, y]) => (x - frontP1[0]) * tx + (y - frontP1[1]) * ty);

  const minN = Math.min(...projsN);
  const maxN = Math.max(...projsN);
  const cutN = minN + keepRatio * (maxN - minN);
  const minT = Math.min(...projsT) - 100;
  const maxT = Math.max(...projsT) + 100;
  const backN = minN - 100;

  const toXY = (t, n) => [
    frontP1[0] + t * tx + n * nx,
    frontP1[1] + t * ty + n * ny,
  ];
  const clipBox = [[
    closeRing([
      toXY(minT, backN),
      toXY(maxT, backN),
      toXY(maxT, cutN),
      toXY(minT, cutN),
    ]),
  ]];

  const clipped = polygonClipping.intersection(multiPolyMeters, clipBox);
  return clipped.filter((poly) => multiPolygonAreaM2([poly]) >= 0.5);
}
