import React, { useMemo, useState } from 'react';
import { Check, Copy, Download, Search } from 'lucide-react';
import { BotConfig } from '../bot/types';
import { generateModularPackage } from '../bot/pythonGenerator';

interface CodeExplorerViewProps {
  config: BotConfig;
  onDownloadFile: (filename: string, content: string) => void;
}

const SECTION_ANCHORS = [
  { label: 'Theme & Config', query: 'CONFIGURATION & THEME CONSTANTS' },
  { label: 'SQLite Database', query: 'class Database:' },
  { label: 'Verification UI', query: 'class VerificationModal' },
  { label: 'War RSVP', query: 'class WarRSVPView' },
  { label: 'Tickets & Transcript', query: 'class TicketCloseView' },
  { label: 'setup_hook()', query: 'async def setup_hook' },
  { label: 'Error Handler', query: '@bot.tree.error' },
  { label: 'Moderation /mod', query: 'mod_group = app_commands.Group' },
  { label: '24/7 Keep-Alive', query: 'start_keep_alive_server' },
];

export const CodeExplorerView: React.FC<CodeExplorerViewProps> = ({
  config,
  onDownloadFile,
}) => {
  const files = useMemo(() => generateModularPackage(config), [config]);
  const [selectedPath, setSelectedPath] = useState<string>('main.py');
  const [searchTerm, setSearchTerm] = useState('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);

  const activeFile = files.find((f) => f.path === selectedPath) ?? files[0];
  const lines = useMemo(() => activeFile.content.split('\n'), [activeFile.content]);

  const matchedLineIndices = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return new Set<number>();
    const set = new Set<number>();
    lines.forEach((line, idx) => {
      if (line.toLowerCase().includes(q)) set.add(idx);
    });
    return set;
  }, [lines, searchTerm]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopiedPath(activeFile.path);
      window.setTimeout(() => setCopiedPath(null), 2000);
    } catch {
      // Clipboard fallback for restricted iframes
      const ta = document.createElement('textarea');
      ta.value = activeFile.content;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      setCopiedPath(activeFile.path);
      window.setTimeout(() => setCopiedPath(null), 2000);
    }
  };

  const jumpToAnchor = (query: string) => {
    setSelectedPath('main.py');
    setSearchTerm(query);
    window.setTimeout(() => {
      const target = document.querySelector('[data-search-hit="true"]');
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 50);
  };

  return (
    <div className="flex flex-col h-full min-h-0">
      {/* Top File Selector & Action Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[#252D3D]">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Generated Python files">
          {files.map((file) => {
            const active = file.path === activeFile.path;
            return (
              <button
                key={file.path}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedPath(file.path);
                  setSearchTerm('');
                }}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#1A202D] text-white border border-[#3B465E]'
                    : 'text-[#94A3B8] hover:text-white border border-transparent hover:bg-[#131720]'
                }`}
              >
                {file.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[#64748B] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search code..."
              aria-label="Search source code"
              className="w-44 sm:w-52 rounded-md bg-[#131720] border border-[#252D3D] pl-8 pr-3 py-1.5 text-xs text-[#E6EDF5] placeholder:text-[#64748B] focus:outline-none focus:border-[#1E90FF]"
            />
          </div>

          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#1A202D] border border-[#252D3D] px-3 py-1.5 text-xs font-medium text-[#E6EDF5] hover:border-[#3B465E] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {copiedPath === activeFile.path ? (
              <>
                <Check className="w-3.5 h-3.5 text-[#16A34A]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                <span>Copy File</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => onDownloadFile(activeFile.path.split('/').pop() ?? 'main.py', activeFile.content)}
            className="inline-flex items-center gap-1.5 rounded-md bg-[#DC143C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download</span>
          </button>
        </div>
      </div>

      {/* File Description + Quick Jump Links for main.py */}
      <div className="py-3 flex flex-col gap-2.5 border-b border-[#252D3D]">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#94A3B8]">
          <span>{activeFile.description}</span>
          <span className="font-mono tabular-nums text-[#8B98AD]">
            {lines.length} lines · {(activeFile.content.length / 1024).toFixed(1)} KB
            {searchTerm.trim() ? ` · ${matchedLineIndices.size} matches` : ''}
          </span>
        </div>

        {activeFile.path === 'main.py' && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] text-[#64748B] mr-1">Jump to:</span>
            {SECTION_ANCHORS.map((anchor) => (
              <button
                key={anchor.label}
                type="button"
                onClick={() => jumpToAnchor(anchor.query)}
                className="text-[11px] text-[#94A3B8] hover:text-[#1E90FF] px-2 py-0.5 rounded bg-[#131720] border border-[#252D3D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {anchor.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Monospace Code Surface */}
      <div className="mt-4 flex-1 min-h-0 overflow-auto rounded-lg bg-[#0E121A] border border-[#252D3D]">
        <table className="w-full border-collapse font-mono text-xs leading-6">
          <tbody>
            {lines.map((line, idx) => {
              const isHit = matchedLineIndices.has(idx);
              const trimmed = line.trim();
              const isComment = trimmed.startsWith('#');
              const isDecorator = trimmed.startsWith('@');
              const isDef = trimmed.startsWith('async def ') || trimmed.startsWith('def ') || trimmed.startsWith('class ');
              const textColor = isComment
                ? 'text-[#64748B]'
                : isDecorator
                  ? 'text-[#FFD700]'
                  : isDef
                    ? 'text-[#60A5FA]'
                    : 'text-[#DCE4F0]';

              return (
                <tr
                  key={idx}
                  data-search-hit={isHit ? 'true' : undefined}
                  className={isHit ? 'bg-[#1E90FF]/20' : 'hover:bg-[#131720]'}
                >
                  <td className="select-none w-12 pr-3 pl-3 text-right text-[#475569] tabular-nums align-top border-r border-[#1C2230]">
                    {idx + 1}
                  </td>
                  <td className={`pl-4 pr-4 whitespace-pre ${textColor}`}>
                    {line || ' '}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
