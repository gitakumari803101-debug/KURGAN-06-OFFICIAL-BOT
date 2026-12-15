import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Code2,
  Download,
  Menu,
  Power,
  Sliders,
  TerminalSquare,
  X,
} from 'lucide-react';
import { BotConfig, DEFAULT_BOT_CONFIG, SimState } from './bot/types';
import { createInitialSimState } from './bot/simulatorEngine';
import { generateSingleFileMainPy } from './bot/pythonGenerator';
import { BotHostPanelView } from './components/BotHostPanelView';
import { SimulatorView } from './components/SimulatorView';
import { CodeExplorerView } from './components/CodeExplorerView';
import { ConfigView } from './components/ConfigView';
import { DeploymentGuideView } from './components/DeploymentGuideView';

type WorkspaceTab = 'host' | 'simulator' | 'code' | 'config' | 'deploy';

const BOT_EMBLEM_SRC = '/src/assets/images/kurgan_bot_emblem.svg';

const NAV_ITEMS: Array<{
  id: WorkspaceTab;
  label: string;
  breadcrumb: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'host', label: 'Bot Hosting', breadcrumb: 'Bot Hosting & Token', icon: Power },
  { id: 'simulator', label: 'Live Simulator', breadcrumb: 'Live Simulator', icon: TerminalSquare },
  { id: 'code', label: 'Python Source', breadcrumb: 'Python Source Code', icon: Code2 },
  { id: 'config', label: 'Bot Configuration', breadcrumb: 'Bot Configuration', icon: Sliders },
  { id: 'deploy', label: 'Deployment Guide', breadcrumb: 'Deployment & Intents', icon: BookOpen },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('host');
  const [adminSessionToken, setAdminSessionToken] = useState<string | null>(null);
  const [config, setConfig] = useState<BotConfig>(DEFAULT_BOT_CONFIG);
  const [simState, setSimState] = useState<SimState>(() =>
    createInitialSimState(DEFAULT_BOT_CONFIG)
  );
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [emblemFailed, setEmblemFailed] = useState(false);
  const [downloadNotice, setDownloadNotice] = useState<string | null>(null);

  const mainPyCode = useMemo(() => generateSingleFileMainPy(config), [config]);

  const handleDownloadFile = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setDownloadNotice(`Downloaded ${filename}`);
    window.setTimeout(() => setDownloadNotice(null), 2400);
  };

  const currentNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];

  const handleConfigChange = (nextConfig: BotConfig) => {
    setConfig(nextConfig);
    setSimState((prev) => ({
      ...prev,
      channels: prev.channels.map((c) => {
        if (c.id === 'ch-verify-logs') return { ...c, name: nextConfig.channels.verificationLogs };
        if (c.id === 'ch-rank-logs') return { ...c, name: nextConfig.channels.rankLogs };
        if (c.id === 'ch-mod-logs') return { ...c, name: nextConfig.channels.modLogs };
        return c;
      }),
    }));
  };

  return (
    <div className="min-h-screen h-screen flex bg-[#0B0E14] text-[#E6EDF5] overflow-hidden">
      {/* Mobile Sidebar Backdrop */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={() => setMobileNavOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Workspace Sidebar (256px) */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#131720] border-r border-[#252D3D] flex flex-col transition-transform duration-200 md:static md:translate-x-0 ${
          mobileNavOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-14 px-4 border-b border-[#252D3D] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            {emblemFailed ? (
              <div className="w-8 h-8 rounded bg-[#1A202D] border border-[#FFD700]/40 flex items-center justify-center font-display text-xs font-bold text-[#FFD700] shrink-0">
                K06
              </div>
            ) : (
              <img
                src={BOT_EMBLEM_SRC}
                alt="KURGAN 06 Crest"
                referrerPolicy="no-referrer"
                onError={() => setEmblemFailed(true)}
                className="w-8 h-8 rounded object-cover border border-[#252D3D] shrink-0"
              />
            )}
            <span className="font-display text-sm font-bold tracking-wide text-white truncate">
              KURGAN 06
            </span>
          </div>
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileNavOpen(false)}
            className="md:hidden text-[#94A3B8] hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav aria-label="Workspace navigation" className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-md text-sm font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#1A202D] text-white border border-[#2E384D]'
                    : 'text-[#94A3B8] hover:text-white hover:bg-[#1A202D]/50 border border-transparent'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#DC143C]' : 'text-[#64748B]'}`} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Quiet Palette & Stack Summary */}
        <div className="p-4 border-t border-[#252D3D] space-y-2.5 text-xs">
          <div className="font-medium text-[#CBD5E1]">Official Theme Palette</div>
          <div className="space-y-1.5 text-[11px] font-mono text-[#94A3B8]">
            <div className="flex items-center justify-between">
              <span>Crimson Alerts</span>
              <span className="text-[#F87171]">0xDC143C</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Royal Blue Info</span>
              <span className="text-[#60A5FA]">0x1E90FF</span>
            </div>
            <div className="flex items-center justify-between">
              <span>Metallic Gold</span>
              <span className="text-[#FFD700]">0xFFD700</span>
            </div>
          </div>
          <div className="pt-2 border-t border-[#1E2534] text-[11px] text-[#64748B]">
            discord.py v2.4+ · aiosqlite · dotenv
          </div>
        </div>
      </aside>

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col h-full">
        {/* Top Bar Contract: Breadcrumb Left — Single Primary CTA Right */}
        <header className="h-14 shrink-0 px-4 sm:px-6 bg-[#131720] border-b border-[#252D3D] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileNavOpen(true)}
              className="md:hidden p-1.5 rounded text-[#94A3B8] hover:text-white hover:bg-[#1A202D] cursor-pointer"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-[#8B98AD] whitespace-nowrap hidden sm:inline">
                KURGAN 06 | OFFICIAL BOT
              </span>
              <span className="text-[#475569] hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-white truncate">
                {currentNav.breadcrumb}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {downloadNotice && (
              <span className="text-xs text-[#4ADE80] hidden sm:inline whitespace-nowrap">
                {downloadNotice}
              </span>
            )}
            <button
              type="button"
              onClick={() => handleDownloadFile('main.py', mainPyCode)}
              className="inline-flex items-center gap-2 rounded-md bg-[#DC143C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#B91C1C] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC143C]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download main.py</span>
            </button>
          </div>
        </header>

        {/* Active Workspace Viewport */}
        <main className="flex-1 min-h-0 overflow-y-auto p-4 sm:p-6">
          {activeTab === 'host' && (
            <BotHostPanelView
              config={config}
              sessionToken={adminSessionToken}
              onSessionChange={setAdminSessionToken}
              onOpenDeploymentGuide={() => setActiveTab('deploy')}
            />
          )}
          {activeTab === 'simulator' && (
            <SimulatorView
              config={config}
              simState={simState}
              onUpdateState={setSimState}
            />
          )}
          {activeTab === 'code' && (
            <CodeExplorerView
              config={config}
              onDownloadFile={handleDownloadFile}
            />
          )}
          {activeTab === 'config' && (
            <ConfigView config={config} onChange={handleConfigChange} />
          )}
          {activeTab === 'deploy' && <DeploymentGuideView config={config} />}
        </main>
      </div>
    </div>
  );
}
