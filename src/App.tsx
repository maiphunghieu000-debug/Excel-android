import React, { useState } from 'react';
import { Keyboard, Package, Tablet, Check, Copy } from 'lucide-react';
import { TelexWorkbench } from './components/TelexWorkbench';
import { TabletResolutionLab } from './components/TabletResolutionLab';
import { BuildPackageView } from './components/BuildPackageView';

type TabId = 'telex' | 'tablet' | 'build';

interface NavItem {
  id: TabId;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: readonly NavItem[] = [
  {
    id: 'telex',
    label: 'Bộ gõ Telex phím rời',
    description: 'Kiểm thử gõ tiếng Việt & công thức Excel',
    icon: Keyboard,
  },
  {
    id: 'tablet',
    label: 'Độ phân giải Tablet',
    description: 'Tỷ lệ giao diện & DPI màn hình lớn',
    icon: Tablet,
  },
  {
    id: 'build',
    label: 'Đóng gói APK & GitHub',
    description: 'Mã nguồn Native Android & Workflow',
    icon: Package,
  },
];

const TARGET_REPO = 'maiphunghieu000-debug/Excel-android';

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('telex');
  const [copiedRepo, setCopiedRepo] = useState(false);

  const copyRepoName = async () => {
    try {
      await navigator.clipboard.writeText(TARGET_REPO);
      setCopiedRepo(true);
      window.setTimeout(() => setCopiedRepo(false), 1800);
    } catch {
      // Fallback ignored in sandboxed iframe
    }
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-50 text-slate-900">
      {/* Sidebar navigation */}
      <aside className="w-full md:w-64 shrink-0 bg-white border-b md:border-b-0 md:border-r border-slate-200 flex flex-col">
        <div className="px-5 py-4 border-b border-slate-200">
          <div className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap">
            GridCraft Android
          </div>
          <div className="mt-0.5 text-xs text-slate-500">
            Native APK · Tablet &amp; Telex
          </div>
        </div>

        <nav aria-label="Chuyển mục kiểm tra" className="p-3 flex md:flex-col gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex items-start gap-3 px-3 py-2.5 rounded-md text-left transition-colors shrink-0 md:w-full ${
                  active
                    ? 'bg-emerald-50 text-emerald-900 font-semibold'
                    : 'text-slate-700 hover:bg-slate-100 font-medium'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mt-0.5 shrink-0 ${
                    active ? 'text-emerald-700' : 'text-slate-500'
                  }`}
                />
                <div className="min-w-0">
                  <div className="text-sm leading-tight whitespace-nowrap">{item.label}</div>
                  <div className="hidden md:block mt-0.5 text-xs font-normal text-slate-500 truncate">
                    {item.description}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="hidden md:block mt-auto p-4 border-t border-slate-200 space-y-2 text-xs text-slate-600">
          <div className="font-medium text-slate-800">Phạm vi chỉnh sửa</div>
          <p className="leading-relaxed">
            Giữ nguyên 100% tính năng gốc của{' '}
            <span className="font-mono text-slate-800">storytold/gridcraft</span>. Chỉ bổ sung đóng
            gói Native Android, font hệ thống tiếng Việt, tự cân DPI tablet và bộ gõ Telex phím rời.
          </p>
        </div>
      </aside>

      {/* Main workspace column */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-14 bg-white border-b border-slate-200 px-6 flex items-center justify-between gap-6">
          <div className="flex items-center gap-2 text-sm text-slate-600 min-w-0 truncate">
            <span className="font-mono text-xs text-slate-500 hidden sm:inline">
              {TARGET_REPO}
            </span>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              /
            </span>
            <span className="font-mono text-xs text-slate-500 hidden sm:inline">main</span>
            <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
              /
            </span>
            <span className="font-semibold text-slate-900 truncate">{activeNav.label}</span>
          </div>

          <button
            type="button"
            onClick={activeTab === 'build' ? copyRepoName : () => setActiveTab('build')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-emerald-700 hover:bg-emerald-800 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {activeTab === 'build' ? (
              copiedRepo ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  Đã chép tên repo
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  Sao chép tên repo
                </>
              )
            ) : (
              'Xem gói APK & GitHub'
            )}
          </button>
        </header>

        <main className="flex-1 p-6 max-w-6xl w-full mx-auto">
          {activeTab === 'telex' && <TelexWorkbench />}
          {activeTab === 'tablet' && <TabletResolutionLab />}
          {activeTab === 'build' && <BuildPackageView />}
        </main>
      </div>
    </div>
  );
}
