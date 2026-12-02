# Submission — Bangkok 3D Feasibility Tool (Zone ย.6-27)

## Public Links (Accessible While Signed Out)

- **Public Repository:** https://github.com/vishal814/bangkok-feasibility-3d
- **Live Interactive Demo:** https://vishal814.github.io/bangkok-feasibility-3d/
- **Submission Document:** https://github.com/vishal814/bangkok-feasibility-3d/blob/main/SUBMISSION.md

---

## 1. Selected Demo Site & Assumptions

- **Zone:** **ย.6-27** (Bangkok Comprehensive Plan B.E. 2556, p. 146)
  - North: Khlong Bang Chueak Nang (south bank)
  - East: Ratchaphruek Road (west side)
  - South: Khlong Bang Waek (north bank)
  - West: Khlong Lat Wat Chim (east bank)
- **Demo Plot (Illustrative):** Irregular 5-vertex single-frontage plot (`~999.3 m²` computed directly from WGS84 coordinates) on the east side of **ซอยบางแวก 54 (Soi Bang Waek 54)**, centered near `(13.738237, 100.440129)`.
- **Road Width (Unverified Assumption):** `6.0 m` public soi right-of-way.

## 2. Worked Example & Rule Verification

- **1,000 m² Worked Example (`4 × 600 m²` floors):**
  - Total floor area: `2,400 m²` → **FAR 2.40** (≤ `4.50` max under ย.6, Clause 13(1)).
  - Zoning OSR (`6.5% × 2,400 m²`): **`156 m²`**.
  - Building Ordinance residential open space (`30% × 1,000 m²`, Clause 52(1)): **`300 m²` (Governing)**.
- **Modeled Screening & Unverified-Input Transparency:**
  - Planting permeability (`≥ 50%` of required open space) and large-building thresholds (`> 2,000 m²`) are flagged **`NEEDS VERIFICATION`**.
  - Condo, Commercial, and Office use caps are labeled as **road-only screening**, noting that a qualifying route within `500 m` of a mass-transit station is not modeled and that gross floor area proxies activity area (`พื้นที่ประกอบการ`) for Commercial and Office.

## 3. Verification Summary

- **Automated Tests (`npm test`):** **9 / 9 passing** (`tests/feasibility.test.js`), covering the 1,000 m² worked example, WGS84 coordinate area calculation, shared 3D/area floor polygons, per-floor 2:1 road-height stepbacks, concave L-shaped & disconnected polygon offsetting, self-crossing validation, custom frontage selection, and building-type rule switching.
- **Next Planned Milestone:** Parking minimums and detailed large-building (`อาคารขนาดใหญ่`) checks.
