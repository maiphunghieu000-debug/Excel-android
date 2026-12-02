/**
 * 1:1 TypeScript mirror of `android-overlay/apps/gridcraft-android/src/tablet.rs`.
 */

export interface TabletPreset {
  id: string;
  name: string;
  diagonalInch: string;
  physicalWidthPx: number;
  physicalHeightPx: number;
  densityScale: number;
}

export const TABLET_PRESETS: readonly TabletPreset[] = [
  {
    id: 'tab-s9-ultra',
    name: 'Galaxy Tab S9 Ultra',
    diagonalInch: '14.6"',
    physicalWidthPx: 2960,
    physicalHeightPx: 1848,
    densityScale: 2.0,
  },
  {
    id: 'xiaomi-pad-6',
    name: 'Xiaomi Pad 6 / 6S',
    diagonalInch: '11.0"',
    physicalWidthPx: 2880,
    physicalHeightPx: 1800,
    densityScale: 2.25,
  },
  {
    id: 'tab-s9',
    name: 'Galaxy Tab S9 / S10',
    diagonalInch: '11.0"',
    physicalWidthPx: 2560,
    physicalHeightPx: 1600,
    densityScale: 2.25,
  },
  {
    id: 'lenovo-p12',
    name: 'Lenovo Tab P12',
    diagonalInch: '12.7"',
    physicalWidthPx: 2944,
    physicalHeightPx: 1840,
    densityScale: 2.0,
  },
  {
    id: 'pixel-tablet',
    name: 'Google Pixel Tablet',
    diagonalInch: '10.95"',
    physicalWidthPx: 2560,
    physicalHeightPx: 1600,
    densityScale: 2.0,
  },
  {
    id: 'tab-a9',
    name: 'Galaxy Tab A9 (Compact)',
    diagonalInch: '8.7"',
    physicalWidthPx: 1340,
    physicalHeightPx: 800,
    densityScale: 1.5,
  },
];

export function recommendedTabletScale(logicalWidthDp: number, logicalHeightDp: number): number {
  if (
    !Number.isFinite(logicalWidthDp) ||
    !Number.isFinite(logicalHeightDp) ||
    logicalWidthDp <= 0 ||
    logicalHeightDp <= 0
  ) {
    return 100;
  }

  const landscape = logicalWidthDp >= logicalHeightDp;
  const effectiveW = landscape ? logicalWidthDp : logicalWidthDp * 0.96;

  if (effectiveW < 720) return 80;
  if (effectiveW < 860) return 85;
  if (effectiveW < 1000) return 95;
  if (effectiveW < 1200) return 100;
  if (effectiveW < 1400) return 110;
  return 115;
}

export interface TabletViewportMetrics {
  logicalWidthDp: number;
  logicalHeightDp: number;
  recommendedScalePercent: number;
  effectiveUiWidthPt: number;
  effectiveUiHeightPt: number;
  visibleColumns: number;
  visibleRows: number;
}

export function computeTabletMetrics(
  physicalWidthPx: number,
  physicalHeightPx: number,
  densityScale: number,
  orientation: 'landscape' | 'portrait',
  overrideScalePercent?: number
): TabletViewportMetrics {
  const rawW = orientation === 'landscape' ? Math.max(physicalWidthPx, physicalHeightPx) : Math.min(physicalWidthPx, physicalHeightPx);
  const rawH = orientation === 'landscape' ? Math.min(physicalWidthPx, physicalHeightPx) : Math.max(physicalWidthPx, physicalHeightPx);

  const safeDensity = Math.max(0.75, densityScale);
  const logicalWidthDp = Math.round(rawW / safeDensity);
  const logicalHeightDp = Math.round(rawH / safeDensity);
  const recommendedScalePercent = recommendedTabletScale(logicalWidthDp, logicalHeightDp);
  const activeScale = (overrideScalePercent ?? recommendedScalePercent) / 100;

  const effectiveUiWidthPt = Math.round(logicalWidthDp / activeScale);
  const effectiveUiHeightPt = Math.round(logicalHeightDp / activeScale);

  // GridCraft default column width ~64pt, row header ~44pt; chrome height (title + ribbon + formula + status) ~196pt, row height ~22pt
  const visibleColumns = Math.max(4, Math.floor((effectiveUiWidthPt - 44) / 64));
  const visibleRows = Math.max(6, Math.floor((effectiveUiHeightPt - 196) / 22));

  return {
    logicalWidthDp,
    logicalHeightDp,
    recommendedScalePercent,
    effectiveUiWidthPt,
    effectiveUiHeightPt,
    visibleColumns,
    visibleRows,
  };
}
