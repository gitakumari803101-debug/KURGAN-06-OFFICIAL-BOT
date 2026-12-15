import React from 'react';
import { RotateCcw } from 'lucide-react';
import { BotConfig, DEFAULT_BOT_CONFIG } from '../bot/types';

interface ConfigViewProps {
  config: BotConfig;
  onChange: (next: BotConfig) => void;
}

export const ConfigView: React.FC<ConfigViewProps> = ({ config, onChange }) => {
  const updateField = <K extends keyof BotConfig>(key: K, value: BotConfig[K]) => {
    onChange({ ...config, [key]: value });
  };

  const updateChannel = (key: keyof BotConfig['channels'], value: string) => {
    onChange({ ...config, channels: { ...config.channels, [key]: value } });
  };

  const updateRole = (key: keyof BotConfig['roles'], value: string) => {
    onChange({ ...config, roles: { ...config.roles, [key]: value } });
  };

  const updateMilestone = (index: number, field: 'level' | 'roleName', value: string) => {
    const next = config.milestones.map((m, i) =>
      i === index
        ? { ...m, [field]: field === 'level' ? Math.max(1, Number(value) || 1) : value }
        : m
    );
    onChange({ ...config, milestones: next });
  };

  return (
    <div className="max-w-4xl space-y-8 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-[#252D3D]">
        <div>
          <h2 className="font-display text-xl font-semibold text-white">Bot Configuration</h2>
          <p className="mt-1 text-sm text-[#94A3B8]">
            Changes update the generated Python source code and the interactive simulator immediately.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onChange(DEFAULT_BOT_CONFIG)}
          className="inline-flex items-center gap-2 rounded-md bg-[#1A202D] border border-[#252D3D] px-3.5 py-2 text-xs font-medium text-[#E6EDF5] hover:border-[#3B465E] transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Reset Defaults</span>
        </button>
      </div>

      {/* Identity & Runtime */}
      <section className="space-y-4">
        <h3 className="font-display text-base font-semibold text-white">Identity &amp; Runtime</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label htmlFor="cfg-botName" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Bot Identity
            </label>
            <input
              id="cfg-botName"
              type="text"
              value={config.botName}
              onChange={(e) => updateField('botName', e.target.value)}
              className="w-full rounded-md bg-[#131720] border border-[#252D3D] px-3 py-2 text-sm text-white focus:outline-none focus:border-[#1E90FF]"
            />
          </div>
          <div>
            <label htmlFor="cfg-footer" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Embed Footer Text
            </label>
            <input
              id="cfg-footer"
              type="text"
              value={config.footerText}
              onChange={(e) => updateField('footerText', e.target.value)}
              className="w-full rounded-md bg-[#131720] border border-[#252D3D] px-3 py-2 text-sm text-white focus:outline-none focus:border-[#1E90FF]"
            />
          </div>
          <div>
            <label htmlFor="cfg-nickPrefix" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Verified Nickname Prefix
            </label>
            <input
              id="cfg-nickPrefix"
              type="text"
              value={config.nicknamePrefix}
              onChange={(e) => updateField('nicknamePrefix', e.target.value)}
              className="w-full rounded-md bg-[#131720] border border-[#252D3D] px-3 py-2 font-mono text-sm text-white focus:outline-none focus:border-[#1E90FF]"
            />
          </div>
          <div>
            <label htmlFor="cfg-keepAlivePort" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              24/7 Keep-Alive HTTP Port
            </label>
            <input
              id="cfg-keepAlivePort"
              type="number"
              min={80}
              max={65535}
              value={config.keepAlivePort}
              onChange={(e) => updateField('keepAlivePort', Math.max(80, Number(e.target.value) || 8080))}
              className="w-full rounded-md bg-[#131720] border border-[#252D3D] px-3 py-2 font-mono text-sm text-white tabular-nums focus:outline-none focus:border-[#1E90FF]"
            />
          </div>
          <div>
            <label htmlFor="cfg-dbPath" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              SQLite Database File
            </label>
            <input
              id="cfg-dbPath"
              type="text"
              value={config.databasePath}
              onChange={(e) => updateField('databasePath', e.target.value)}
              className="w-full rounded-md bg-[#131720] border border-[#252D3D] px-3 py-2 font-mono text-sm text-white focus:outline-none focus:border-[#1E90FF]"
            />
          </div>
          <div>
            <label htmlFor="cfg-strikes" className="block text-xs font-medium text-[#94A3B8] mb-1.5">
              Strike Auto-Alert Threshold
            </label>
            <input
              id="cfg-strikes"
              type="number"
              min={1}
              max={10}
              value={config.strikeAlertThreshold}
              onChange={(e) => updateField('strikeAlertThreshold', Math.max(1, Number(e.target.value) || 3))}
              className="w-full rounded-md bg-[#131720] border border-[#252D3D] px-3 py-2 font-mono text-sm text-white tabular-nums focus:outline-none focus:border-[#1E90FF]"
            />
          </div>
        </div>

        <div className="pt-2 flex flex-wrap gap-6">
          <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-[#E6EDF5]">
            <input
              type="checkbox"
              checked={config.keepAliveEnabled}
              onChange={(e) => updateField('keepAliveEnabled', e.target.checked)}
              className="h-4 w-4 rounded accent-[#1E90FF]"
            />
            <span>Enable Built-in 24/7 HTTP Keep-Alive Server (Render / Koyeb / Railway / UptimeRobot)</span>
          </label>
        </div>
      </section>

      <hr className="border-[#252D3D]" />

      {/* Discord Roles Mapping */}
      <section className="space-y-4">
        <h3 className="font-display text-base font-semibold text-white">Discord Role Mapping</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {(
            [
              ['leader', 'Leader Role'],
              ['deputy', 'Deputy Role'],
              ['highCommand', 'High Command Role'],
              ['captains', 'Captains Role'],
              ['soldiers', 'Soldiers Role'],
              ['recruits', 'Recruits Role'],
              ['member', 'Member Role'],
              ['faction', 'Faction Ping Role'],
            ] as Array<[keyof BotConfig['roles'], string]>
          ).map(([key, label]) => (
            <div key={key}>
              <label htmlFor={`role-${key}`} className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                {label}
              </label>
              <input
                id={`role-${key}`}
                type="text"
                value={config.roles[key]}
                onChange={(e) => updateRole(key, e.target.value)}
                className="w-full rounded-md bg-[#131720] border border-[#252D3D] px-3 py-2 text-sm text-white focus:outline-none focus:border-[#1E90FF]"
              />
            </div>
          ))}
        </div>
      </section>

      <hr className="border-[#252D3D]" />

      {/* Log Channels & Auto-Mod */}
      <section className="space-y-4">
        <h3 className="font-display text-base font-semibold text-white">Log Channels &amp; Security Filters</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {(
            [
              ['verificationLogs', 'Verification Logs Channel'],
              ['rankLogs', 'Rank Logs Channel'],
              ['modLogs', 'Moderation Logs Channel'],
              ['ticketLogs', 'Ticket Transcript Channel'],
              ['ticketCategory', 'Ticket Discord Category'],
            ] as Array<[keyof BotConfig['channels'], string]>
          ).map(([key, label]) => (
            <div key={key}>
              <label htmlFor={`ch-${key}`} className="block text-xs font-medium text-[#94A3B8] mb-1.5">
                {label}
              </label>
              <input
                id={`ch-${key}`}
                type="text"
                value={config.channels[key]}
                onChange={(e) => updateChannel(key, e.target.value)}
                className="w-full rounded-md bg-[#131720] border border-[#252D3D] px-3 py-2 font-mono text-sm text-white focus:outline-none focus:border-[#1E90FF]"
              />
            </div>
          ))}
        </div>

        <div className="pt-2 flex flex-wrap gap-6">
          <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-[#E6EDF5]">
            <input
              type="checkbox"
              checked={config.antiInviteEnabled}
              onChange={(e) => updateField('antiInviteEnabled', e.target.checked)}
              className="h-4 w-4 rounded accent-[#DC143C]"
            />
            <span>Enable Anti-Invite Filter (blocks unauthorized discord.gg links)</span>
          </label>
          <label className="inline-flex items-center gap-2.5 cursor-pointer text-sm text-[#E6EDF5]">
            <input
              type="checkbox"
              checked={config.antiSpamEnabled}
              onChange={(e) => updateField('antiSpamEnabled', e.target.checked)}
              className="h-4 w-4 rounded accent-[#DC143C]"
            />
            <span>Enable Anti-Spam Burst Guard (5 msgs / 5s auto-timeout)</span>
          </label>
        </div>
      </section>

      <hr className="border-[#252D3D]" />

      {/* Leveling Milestones */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h3 className="font-display text-base font-semibold text-white">XP Leveling &amp; Milestone Roles</h3>
          <span className="text-xs text-[#94A3B8] font-mono tabular-nums">
            Cooldown: {config.xpCooldownSeconds}s · Gain: {config.xpMin}–{config.xpMax} XP
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {config.milestones.map((m, idx) => (
            <div key={idx} className="rounded-lg bg-[#131720] border border-[#252D3D] p-4 space-y-3">
              <div>
                <label htmlFor={`ms-lvl-${idx}`} className="block text-xs text-[#94A3B8] mb-1">
                  Unlock Level
                </label>
                <input
                  id={`ms-lvl-${idx}`}
                  type="number"
                  min={1}
                  value={m.level}
                  onChange={(e) => updateMilestone(idx, 'level', e.target.value)}
                  className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-2.5 py-1.5 font-mono text-sm text-white tabular-nums focus:outline-none focus:border-[#FFD700]"
                />
              </div>
              <div>
                <label htmlFor={`ms-role-${idx}`} className="block text-xs text-[#94A3B8] mb-1">
                  Milestone Role Name
                </label>
                <input
                  id={`ms-role-${idx}`}
                  type="text"
                  value={m.roleName}
                  onChange={(e) => updateMilestone(idx, 'roleName', e.target.value)}
                  className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-2.5 py-1.5 text-sm text-white focus:outline-none focus:border-[#FFD700]"
                />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
