import React, { useState } from 'react';
import { Check, Copy, FileCode2, FolderGit2 } from 'lucide-react';
import { OVERLAY_FILES, OverlayFileEntry } from '../data/overlayFiles';

export const BuildPackageView: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<OverlayFileEntry>(OVERLAY_FILES[0]);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // Clipboard API may be restricted in non-HTTPS contexts
    }
  };

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Đóng gói APK Native Android &amp; Đẩy lên GitHub
        </h1>
        <p className="text-sm text-slate-600">
          Toàn bộ mã nguồn lớp đóng gói Native Android và workflow GitHub Actions đã sẵn sàng ngay
          trong workspace này để đẩy thẳng vào{' '}
          <span className="font-mono text-xs text-slate-900">
            maiphunghieu000-debug/Excel-android
          </span>{' '}
          (nhánh <span className="font-mono text-xs text-slate-900">main</span>).
        </p>
      </div>

      {/* 3-step deployment flow */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-center gap-2 mb-4">
          <FolderGit2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
          <h2 className="text-sm font-semibold text-slate-900">
            Quy trình xuất file APK cài ngay lên Tablet Android
          </h2>
        </div>

        <ol className="grid grid-cols-1 md:grid-cols-3 gap-5 text-sm">
          <li className="space-y-1">
            <div className="text-xs font-mono font-semibold text-emerald-700">Bước 01</div>
            <div className="font-semibold text-slate-900">Đẩy mã nguồn lên GitHub</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Nhấn nút <strong>Push to GitHub</strong> (biểu tượng GitHub trên thanh công cụ AI
              Studio) chọn repo{' '}
              <span className="font-mono text-slate-800">maiphunghieu000-debug/Excel-android</span>{' '}
              nhánh <span className="font-mono text-slate-800">main</span>.
            </p>
          </li>

          <li className="space-y-1">
            <div className="text-xs font-mono font-semibold text-emerald-700">Bước 02</div>
            <div className="font-semibold text-slate-900">GitHub Actions tự biên dịch APK</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Workflow tự tải <span className="font-mono text-slate-800">storytold/gridcraft</span>{' '}
              gốc, áp dụng bộ gõ Telex + font tiếng Việt + DPI tablet, biên dịch{' '}
              <span className="font-mono text-slate-800">arm64-v8a</span> và ký số APK tự động.
            </p>
          </li>

          <li className="space-y-1">
            <div className="text-xs font-mono font-semibold text-emerald-700">Bước 03</div>
            <div className="font-semibold text-slate-900">Tải APK về Tablet từ Releases</div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Mở mục <strong>Releases</strong> (hoặc tab <strong>Actions</strong>) của repo trên
              tablet và tải{' '}
              <span className="font-mono text-slate-800">GridCraft-Tablet-VN-arm64.apk</span> để cài
              đặt ngay.
            </p>
          </li>
        </ol>
      </section>

      {/* File browser + code inspector */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Tệp cấu hình trong gói</h2>
            <span className="text-xs font-mono tabular-nums text-slate-500">
              {OVERLAY_FILES.length} tệp
            </span>
          </div>

          <div className="divide-y divide-slate-100">
            {OVERLAY_FILES.map((file) => {
              const active = selectedFile.id === file.id;
              const slashIdx = file.path.lastIndexOf('/');
              const fileName = slashIdx >= 0 ? file.path.slice(slashIdx + 1) : file.path;
              const dirPath = slashIdx >= 0 ? file.path.slice(0, slashIdx) : '';
              return (
                <button
                  key={file.id}
                  type="button"
                  onClick={() => setSelectedFile(file)}
                  className={`w-full text-left px-4 py-3 transition-colors ${
                    active ? 'bg-emerald-50/80' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-semibold text-slate-900 truncate">
                      {fileName}
                    </span>
                    <span className="text-[11px] text-slate-500 whitespace-nowrap shrink-0">
                      {file.group}
                    </span>
                  </div>
                  {dirPath && (
                    <div className="mt-0.5 text-[11px] font-mono text-slate-500 truncate">
                      {dirPath}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-8 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-slate-50/70">
            <div className="flex items-center gap-2 min-w-0">
              <FileCode2 className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              <span className="font-mono text-xs font-semibold text-slate-900 truncate">
                {selectedFile.path}
              </span>
            </div>

            <button
              type="button"
              onClick={() => handleCopy(selectedFile.content, selectedFile.id)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              {copiedId === selectedFile.id ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                  Đã sao chép
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Sao chép nội dung
                </>
              )}
            </button>
          </div>

          <div className="px-4 py-2.5 border-b border-slate-100 text-xs text-slate-600">
            {selectedFile.summary}
          </div>

          <pre className="p-4 text-xs font-mono text-slate-800 bg-slate-50/40 overflow-x-auto max-h-[480px] overflow-y-auto leading-relaxed">
            <code>{selectedFile.content}</code>
          </pre>
        </div>
      </section>
    </div>
  );
};
