import React, { useMemo, useRef, useState } from 'react';
import { Keyboard, RotateCcw, Play } from 'lucide-react';
import {
  DEFAULT_TELEX_CONFIG,
  TelexConfig,
  TelexEngine,
  SimulationStep,
  simulateTyping,
} from '../telex/engine';

interface QuickSample {
  id: string;
  label: string;
  rawInput: string;
  note: string;
}

const QUICK_SAMPLES: readonly QuickSample[] = [
  {
    id: 'formula-if',
    label: 'Công thức IF + Tiếng Việt',
    rawInput: '=IF(A1>=5, "DDajt", "Khoong ddajt")',
    note: 'Tự tắt Telex ở =IF, tự bật lại bên trong dấu ngoặc kép',
  },
  {
    id: 'accounting',
    label: 'Tiêu đề báo cáo tài chính',
    rawInput: 'Baor caos doanh thu quys 4 - Truowngf hopwj dduowcj duyeetj',
    note: 'Kiểm tra dấu kép ươ, ệ, ư và chuyển dấu tự động',
  },
  {
    id: 'vlookup',
    label: 'Hàm VLOOKUP + Tên riêng',
    rawInput: '=VLOOKUP("Nguyeenx Minh Quaan", A2:D50, 3, FALSE)',
    note: 'Bảo vệ tên hàm VLOOKUP và tham số FALSE',
  },
  {
    id: 'modern-tone',
    label: 'Bỏ dấu mới / cũ (hoà, khoẻ, thuỷ)',
    rawInput: 'hoaf khoer thuyr quyenef giayf',
    note: 'So sánh chế độ bỏ dấu hiện đại (hoà) và cổ điển (hòa)',
  },
  {
    id: 'english-escape',
    label: 'Thoát dấu & từ tiếng Anh (2 phím)',
    rawInput: 'ass off ddd eee telex select delete',
    note: 'Nhấn lặp phím dấu hoặc từ không thuộc vần tiếng Việt',
  },
];

export const TelexWorkbench: React.FC = () => {
  const [config, setConfig] = useState<TelexConfig>(DEFAULT_TELEX_CONFIG);
  const [cellText, setCellText] = useState<string>('=IF(A1>=5, "Đạt", "Không đạt")');
  const [trace, setTrace] = useState<SimulationStep[]>(() =>
    simulateTyping('=IF(A1>=5, "DDajt", "Khoong ddajt")', DEFAULT_TELEX_CONFIG).steps.slice(-12)
  );
  const [activeSampleId, setActiveSampleId] = useState<string>('formula-if');
  const engineRef = useRef<TelexEngine>(new TelexEngine(DEFAULT_TELEX_CONFIG));
  const inputRef = useRef<HTMLInputElement | null>(null);

  const updateConfig = (patch: Partial<TelexConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      engineRef.current.config = next;
      return next;
    });
  };

  const resetEditor = () => {
    engineRef.current.reset();
    setCellText('');
    setTrace([]);
    setActiveSampleId('');
    inputRef.current?.focus();
  };

  const runSample = (sample: QuickSample) => {
    setActiveSampleId(sample.id);
    const result = simulateTyping(sample.rawInput, config);
    engineRef.current = new TelexEngine(config);
    setCellText(result.text);
    setTrace(result.steps.slice(-14));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    // Alt+Z or Ctrl+Space toggles Telex identically to GridCraft Android
    if (
      (e.altKey && !e.ctrlKey && !e.metaKey && e.key.toLowerCase() === 'z') ||
      (e.ctrlKey && !e.altKey && !e.shiftKey && e.key === ' ')
    ) {
      e.preventDefault();
      updateConfig({ enabled: !config.enabled });
      engineRef.current.reset();
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) {
      engineRef.current.reset();
      return;
    }

    if (e.key === 'Backspace') {
      engineRef.current.onBackspace();
      return;
    }

    if (
      [
        'Enter',
        'Tab',
        'Escape',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'Home',
        'End',
        'Delete',
      ].includes(e.key)
    ) {
      engineRef.current.reset();
      return;
    }

    // Intercept single printable ASCII keystrokes to simulate Android GameActivity hardware keyboard
    if (e.key.length === 1 && e.key.charCodeAt(0) >= 32 && e.key.charCodeAt(0) <= 126) {
      const input = e.currentTarget;
      const start = input.selectionStart ?? cellText.length;
      const end = input.selectionEnd ?? cellText.length;

      // Only transform when caret is collapsed (no range selection)
      if (start !== end) {
        engineRef.current.reset();
        return;
      }

      e.preventDefault();
      const beforeCaret = cellText.slice(0, start);
      const afterCaret = cellText.slice(end);
      const caretChars = Array.from(beforeCaret).length;

      const diff = engineRef.current.feedChar(e.key, cellText, caretChars);
      const beforeChars = Array.from(beforeCaret);
      const keptBefore = beforeChars
        .slice(0, Math.max(0, beforeChars.length - diff.backspaces))
        .join('');
      const nextText = keptBefore + diff.insert + afterCaret;
      const nextCaretUtf16 = (keptBefore + diff.insert).length;

      setCellText(nextText);
      setActiveSampleId('');
      setTrace((prev) => [
        ...prev.slice(-13),
        {
          key: e.key,
          backspaces: diff.backspaces,
          insert: diff.insert,
          bypassedFormula: diff.bypassedFormula,
          resultingText: nextText,
        },
      ]);

      requestAnimationFrame(() => {
        if (inputRef.current) {
          inputRef.current.setSelectionRange(nextCaretUtf16, nextCaretUtf16);
        }
      });
    }
  };

  const isFormulaActive = useMemo(() => cellText.startsWith('='), [cellText]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Bộ gõ tiếng Việt Telex cho phím rời
        </h1>
        <p className="text-sm text-slate-600">
          Mô phỏng chính xác engine Rust trong{' '}
          <span className="font-mono text-xs text-slate-800">
            apps/gridcraft-android/src/telex.rs
          </span>{' '}
          khi kết nối bàn phím rời Bluetooth/USB vào tablet Android.
        </p>
      </div>

      {/* Live Spreadsheet Formula Bar Simulator */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-slate-200 bg-slate-50/70">
          <div className="flex items-center gap-3 text-xs text-slate-600">
            <span className="font-mono font-semibold text-slate-900">Ô B2</span>
            <span aria-hidden="true">·</span>
            <span>
              Chế độ:{' '}
              <strong className="font-medium text-slate-900">
                {config.enabled ? 'Telex Bật' : 'Telex Tắt'}
              </strong>
            </span>
            <span aria-hidden="true">·</span>
            <span>Phím tắt: Alt+Z hoặc Ctrl+Space</span>
          </div>
          <button
            type="button"
            onClick={resetEditor}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Xóa ô nhập
          </button>
        </div>

        <div className="p-4 space-y-4">
          <div className="flex items-stretch border border-slate-300 rounded-md overflow-hidden focus-within:border-emerald-600 focus-within:ring-2 focus-within:ring-emerald-600/15 bg-white">
            <div className="px-3 flex items-center justify-center bg-slate-50 border-r border-slate-200 font-mono text-xs font-medium text-slate-500 select-none">
              fx
            </div>
            <label htmlFor="telex-cell-input" className="sr-only">
              Nhập thử tiếng Việt Telex hoặc công thức Excel
            </label>
            <input
              id="telex-cell-input"
              ref={inputRef}
              type="text"
              value={cellText}
              onChange={(e) => setCellText(e.target.value)}
              onKeyDown={handleKeyDown}
              onClick={() => engineRef.current.reset()}
              placeholder='Gõ trực tiếp bằng bàn phím rời, ví dụ: Vieetj Nam hoặc =IF(A1>0, "DDajt", "Khoong")'
              className="flex-1 px-3 py-2.5 text-base font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs text-slate-600">
            <div className="flex flex-wrap items-center gap-5">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.enabled}
                  onChange={(e) => updateConfig({ enabled: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span className="text-slate-800 font-medium">Bật Telex phím rời</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.modernTone}
                  onChange={(e) => updateConfig({ modernTone: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span className="text-slate-800 font-medium">Bỏ dấu mới (hoà, thuỷ)</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.smartW}
                  onChange={(e) => updateConfig({ smartW: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span className="text-slate-800 font-medium">Phím W → Ư thông minh</span>
              </label>

              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={config.formulaAutoBypass}
                  onChange={(e) => updateConfig({ formulaAutoBypass: e.target.checked })}
                  className="w-4 h-4 accent-emerald-600 rounded"
                />
                <span className="text-slate-800 font-medium">Tự bỏ qua công thức Excel (=)</span>
              </label>
            </div>

            <span className="text-slate-500">
              {isFormulaActive ? 'Đang ở ngữ cảnh công thức (=)' : 'Đang ở ngữ cảnh văn bản ô'}
            </span>
          </div>
        </div>
      </section>

      {/* Two-column lower workspace: Quick test cases + RawInput Event Trace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">
              Kịch bản kiểm thử nhanh
            </h2>
            <span className="text-xs text-slate-500">5 mẫu thực tế</span>
          </div>
          <div className="divide-y divide-slate-100">
            {QUICK_SAMPLES.map((sample) => {
              const isSelected = activeSampleId === sample.id;
              return (
                <button
                  key={sample.id}
                  type="button"
                  onClick={() => runSample(sample)}
                  className={`w-full text-left px-4 py-3 transition-colors flex items-start justify-between gap-3 ${
                    isSelected ? 'bg-emerald-50/70' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0 space-y-1">
                    <div className="text-sm font-medium text-slate-900">{sample.label}</div>
                    <div className="font-mono text-xs text-slate-600 truncate">
                      {sample.rawInput}
                    </div>
                    <div className="text-xs text-slate-500">{sample.note}</div>
                  </div>
                  <span className="mt-0.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-700 whitespace-nowrap shrink-0">
                    <Play className="w-3 h-3" aria-hidden="true" />
                    Chạy
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Keyboard className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-slate-900">
                Luồng sự kiện egui::RawInput gửi vào GridCraft
              </h2>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {trace.length} phím gần nhất
            </span>
          </div>

          {trace.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-500">
              Gõ vào ô công thức phía trên hoặc chọn một kịch bản kiểm thử bên trái để xem chuỗi
              lệnh <span className="font-mono text-slate-700">Key::Backspace</span> +{' '}
              <span className="font-mono text-slate-700">Event::Text</span> tối ưu không giật chữ.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-600">
                    <th className="py-2 px-3">Phím gõ</th>
                    <th className="py-2 px-3">Backspace</th>
                    <th className="py-2 px-3">Event::Text</th>
                    <th className="py-2 px-3">Trạng thái</th>
                    <th className="py-2 px-3">Kết quả ô</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs font-mono tabular-nums">
                  {trace.map((step, idx) => (
                    <tr key={`${idx}-${step.key}-${step.insert}`} className="hover:bg-slate-50/60">
                      <td className="py-2 px-3 text-slate-900 font-semibold">
                        {step.key === ' ' ? 'Space' : step.key}
                      </td>
                      <td className="py-2 px-3 text-slate-700">
                        {step.backspaces > 0 ? `${step.backspaces}× BS` : '0'}
                      </td>
                      <td className="py-2 px-3 text-emerald-700 font-medium">
                        &quot;{step.insert}&quot;
                      </td>
                      <td className="py-2 px-3 font-sans text-slate-600">
                        {step.bypassedFormula
                          ? 'Bỏ qua công thức'
                          : step.backspaces > 0
                            ? 'Ghép dấu Telex'
                            : 'Chèn trực tiếp'}
                      </td>
                      <td className="py-2 px-3 text-slate-800 max-w-[220px] truncate">
                        {step.resultingText}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
