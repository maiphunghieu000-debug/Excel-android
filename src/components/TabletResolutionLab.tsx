import React, { useMemo, useState } from 'react';
import { Tablet, RotateCw } from 'lucide-react';
import {
  TABLET_PRESETS,
  TabletPreset,
  computeTabletMetrics,
} from '../telex/tabletScale';

const SAMPLE_COLUMNS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'N'];

export const TabletResolutionLab: React.FC = () => {
  const [selectedPreset, setSelectedPreset] = useState<TabletPreset>(TABLET_PRESETS[2]);
  const [orientation, setOrientation] = useState<'landscape' | 'portrait'>('landscape');
  const [customWidth, setCustomWidth] = useState<number>(TABLET_PRESETS[2].physicalWidthPx);
  const [customHeight, setCustomHeight] = useState<number>(TABLET_PRESETS[2].physicalHeightPx);
  const [customDensity, setCustomDensity] = useState<number>(TABLET_PRESETS[2].densityScale);
  const [overrideScale, setOverrideScale] = useState<number | null>(null);

  const selectPreset = (preset: TabletPreset) => {
    setSelectedPreset(preset);
    setCustomWidth(preset.physicalWidthPx);
    setCustomHeight(preset.physicalHeightPx);
    setCustomDensity(preset.densityScale);
    setOverrideScale(null);
  };

  const metrics = useMemo(
    () =>
      computeTabletMetrics(
        customWidth,
        customHeight,
        customDensity,
        orientation,
        overrideScale ?? undefined
      ),
    [customWidth, customHeight, customDensity, orientation, overrideScale]
  );

  const activeScale = overrideScale ?? metrics.recommendedScalePercent;
  const previewCols = SAMPLE_COLUMNS.slice(0, Math.min(metrics.visibleColumns, 10));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Tối ưu độ phân giải màn hình Tablet
          </h1>
          <p className="text-sm text-slate-600">
            Tự động chọn <span className="font-mono text-xs text-slate-800">interface_scale</span>{' '}
            trong <span className="font-mono text-xs text-slate-800">tablet.rs</span> theo kích
            thước logical dp để Ribbon, thanh công thức và bảng tính vừa vặn không bị vỡ bố cục.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setOrientation((o) => (o === 'landscape' ? 'portrait' : 'landscape'))}
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
        >
          <RotateCw className="w-3.5 h-3.5" aria-hidden="true" />
          Xoay màn hình ({orientation === 'landscape' ? 'Ngang' : 'Dọc'})
        </button>
      </div>

      {/* Tablet presets */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {TABLET_PRESETS.map((preset) => {
          const active = selectedPreset.id === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => selectPreset(preset)}
              className={`text-left p-3 rounded-lg border transition-colors ${
                active
                  ? 'bg-emerald-50 border-emerald-600 text-slate-900'
                  : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div className="text-xs font-semibold truncate">{preset.name}</div>
              <div className="mt-1 text-xs font-mono tabular-nums text-slate-500">
                {preset.diagonalInch} · {preset.physicalWidthPx}×{preset.physicalHeightPx}
              </div>
              <div className="text-xs font-mono tabular-nums text-slate-500">
                DPI ×{preset.densityScale.toFixed(2)}
              </div>
            </button>
          );
        })}
      </div>

      {/* Metrics summary strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Khung hiển thị Logical (dp)</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {metrics.logicalWidthDp} × {metrics.logicalHeightDp}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Tỷ lệ khuyến nghị (interface_scale)</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-emerald-700">
            {metrics.recommendedScalePercent}%
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Không gian UI hiệu dụng (pt)</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {metrics.effectiveUiWidthPt} × {metrics.effectiveUiHeightPt}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="text-xs text-slate-500">Ước tính vùng lưới hiển thị</div>
          <div className="mt-1 text-xl font-semibold font-mono tabular-nums text-slate-900">
            {metrics.visibleColumns} cột · {metrics.visibleRows} dòng
          </div>
        </div>
      </div>

      {/* Controls + Scaled Tablet Proportion Frame */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-4 space-y-4">
          <div className="flex items-center gap-2">
            <Tablet className="w-4 h-4 text-slate-500" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900">Thông số màn hình tùy chỉnh</h2>
          </div>

          <div className="space-y-3 text-sm">
            <div>
              <label htmlFor="px-width" className="block text-xs font-medium text-slate-700 mb-1">
                Chiều rộng vật lý (px)
              </label>
              <input
                id="px-width"
                type="number"
                min={800}
                max={4096}
                value={customWidth}
                onChange={(e) => setCustomWidth(Math.max(800, Number(e.target.value) || 800))}
                className="w-full px-3 py-2 font-mono tabular-nums text-sm border border-slate-300 rounded-md focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="px-height" className="block text-xs font-medium text-slate-700 mb-1">
                Chiều cao vật lý (px)
              </label>
              <input
                id="px-height"
                type="number"
                min={600}
                max={3000}
                value={customHeight}
                onChange={(e) => setCustomHeight(Math.max(600, Number(e.target.value) || 600))}
                className="w-full px-3 py-2 font-mono tabular-nums text-sm border border-slate-300 rounded-md focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label
                htmlFor="dpi-scale"
                className="flex justify-between text-xs font-medium text-slate-700 mb-1"
              >
                <span>Mật độ màn hình (Android density)</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {customDensity.toFixed(2)}×
                </span>
              </label>
              <input
                id="dpi-scale"
                type="range"
                min={1.0}
                max={3.0}
                step={0.25}
                value={customDensity}
                onChange={(e) => setCustomDensity(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>

            <div>
              <label
                htmlFor="ui-scale"
                className="flex justify-between text-xs font-medium text-slate-700 mb-1"
              >
                <span>Tỷ lệ giao diện GridCraft</span>
                <span className="font-mono tabular-nums text-emerald-700 font-semibold">
                  {activeScale}% {overrideScale === null ? '(Tự động)' : '(Thủ công)'}
                </span>
              </label>
              <input
                id="ui-scale"
                type="range"
                min={75}
                max={150}
                step={5}
                value={activeScale}
                onChange={(e) => setOverrideScale(Number(e.target.value))}
                className="w-full accent-emerald-600"
              />
            </div>
          </div>
        </section>

        {/* Live Tablet Viewport Proportion Preview */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-lg p-4 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-semibold text-slate-900">
              Mô phỏng tỷ lệ khung hình GridCraft trên Tablet
            </span>
            <span className="text-xs text-slate-600">
              {orientation === 'landscape' ? 'Chế độ ngang' : 'Chế độ dọc'} ·{' '}
              <span className="font-mono tabular-nums">Safe-area 24dp</span>
            </span>
          </div>

          <div className="flex justify-center bg-slate-100 border border-slate-200 rounded-lg p-5">
            <div
              className="bg-white border-2 border-slate-800 rounded-xl overflow-hidden shadow-sm transition-all"
              style={{
                width: orientation === 'landscape' ? '100%' : '360px',
                maxWidth: '640px',
              }}
            >
              {/* Android status bar */}
              <div className="h-5 bg-slate-900 text-slate-200 px-3 flex items-center justify-between text-[10px] font-mono">
                <span>GridCraft Android</span>
                <span>{metrics.logicalWidthDp}×{metrics.logicalHeightDp}dp · {activeScale}%</span>
              </div>

              {/* GridCraft Title & Ribbon */}
              <div className="bg-emerald-700 text-white px-3 py-1.5 flex items-center justify-between text-[11px]">
                <span className="font-medium">BaoCao_DoanhThu_2026.xlsx</span>
                <span className="font-mono text-emerald-100">Telex: Bật</span>
              </div>
              <div className="bg-slate-50 border-b border-slate-200 px-3 py-1.5 flex items-center gap-4 text-[11px] text-slate-700 overflow-hidden">
                <span className="font-semibold text-emerald-700">File</span>
                <span className="font-semibold text-slate-900 border-b-2 border-emerald-600 pb-0.5">
                  Home
                </span>
                <span>Insert</span>
                <span>Page Layout</span>
                <span>Formulas</span>
                <span>Data</span>
                <span>View</span>
              </div>

              {/* Formula bar */}
              <div className="border-b border-slate-200 px-2.5 py-1 flex items-center gap-2 text-[11px] font-mono bg-white">
                <span className="text-slate-500 border-r border-slate-200 pr-2">B2</span>
                <span className="text-slate-400">fx</span>
                <span className="text-slate-900 truncate">
                  =IF(A2&gt;=5, &quot;Đạt&quot;, &quot;Không đạt&quot;)
                </span>
              </div>

              {/* Mini Spreadsheet Grid */}
              <div className="overflow-hidden">
                <table className="w-full border-collapse text-[10px] font-mono tabular-nums">
                  <thead>
                    <tr className="bg-slate-100 text-slate-600">
                      <th className="border border-slate-200 w-7 py-1 text-center" />
                      {previewCols.map((col) => (
                        <th key={col} className="border border-slate-200 py-1 text-center font-medium">
                          {col}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {[1, 2, 3, 4, 5, 6].map((row) => (
                      <tr key={row}>
                        <td className="border border-slate-200 bg-slate-50 text-center text-slate-500 py-1">
                          {row}
                        </td>
                        {previewCols.map((col, cIdx) => {
                          const isB2 = row === 2 && col === 'B';
                          const text =
                            row === 1 && cIdx === 0
                              ? 'Điểm'
                              : row === 1 && cIdx === 1
                                ? 'Kết quả'
                                : row === 2 && cIdx === 0
                                  ? '8.5'
                                  : isB2
                                    ? 'Đạt'
                                    : '';
                          return (
                            <td
                              key={col}
                              className={`border border-slate-200 px-1.5 py-1 truncate ${
                                isB2
                                  ? 'ring-2 ring-inset ring-emerald-600 bg-emerald-50/40 font-semibold text-slate-900'
                                  : 'text-slate-700'
                              }`}
                            >
                              {text}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Sheet tab strip */}
              <div className="bg-slate-100 border-t border-slate-200 px-3 py-1 flex items-center justify-between text-[10px] text-slate-600">
                <div className="flex items-center gap-3">
                  <span className="bg-white px-2 py-0.5 rounded-t border border-b-0 border-slate-300 font-semibold text-emerald-700">
                    Bảng tổng hợp
                  </span>
                  <span>Chi tiết</span>
                </div>
                <span className="font-mono">Ready · 100%</span>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
