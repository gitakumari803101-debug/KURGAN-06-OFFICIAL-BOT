import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import { BotConfig } from '../bot/types';
import { generateEnvTemplate, generateRequirementsTxt } from '../bot/pythonGenerator';

interface DeploymentGuideViewProps {
  config: BotConfig;
}

const COMMAND_REFERENCE = [
  { cmd: '/setup_channels', module: 'Public Setup', access: 'High Command', notes: 'Auto-creates missing #verification-logs, #rank-logs, #mod-logs, and #ticket-logs in any server' },
  { cmd: '/setup_verify', module: 'Verification', access: 'High Command', notes: 'Posts persistent Verify & Join panel + modal onboarding' },
  { cmd: '/kurgan roster', module: 'Faction', access: 'Everyone', notes: 'Dynamic hierarchy grouped by Discord roles (also hybrid !roster)' },
  { cmd: '/kurgan war_announce', module: 'Faction', access: 'High Command', notes: 'Crimson Convoy/Turf/Graffiti/Meeting alert with persistent RSVP' },
  { cmd: '/kurgan strike', module: 'Faction', access: 'High Command', notes: 'Add/Remove SQLite strike; auto-escalates at 3 strikes' },
  { cmd: '/kurgan promote', module: 'Faction', access: 'High Command', notes: 'Promotes member up one tier and logs to #rank-logs' },
  { cmd: '/kurgan demote', module: 'Faction', access: 'High Command', notes: 'Demotes member down one tier and logs to #rank-logs' },
  { cmd: '/setup_tickets', module: 'Support', access: 'High Command', notes: 'Dropdown ticket desk + private channel + .txt transcript close' },
  { cmd: '/mod kick | ban | unban', module: 'Moderation', access: 'Staff Perms', notes: 'Executes action and logs isolated per-server Case ID in #mod-logs' },
  { cmd: '/mod timeout | clear', module: 'Moderation', access: 'Staff Perms', notes: 'Duration timeout (minutes) or purge 1–100 messages' },
  { cmd: '/mod lock | unlock', module: 'Moderation', access: 'Staff Perms', notes: 'Toggles @everyone send_messages permission on current channel' },
  { cmd: '/rank', module: 'Leveling', access: 'Everyone', notes: 'Shows Level, ASCII XP progress bar, and Faction Rank' },
  { cmd: '/leaderboard', module: 'Leveling', access: 'Everyone', notes: 'Displays Top 10 most active KURGAN 06 members from SQLite' },
  { cmd: '/serverinfo | /botinfo', module: 'Utility', access: 'Everyone', notes: 'Royal Blue dossiers with member counts, uptime, and latency' },
  { cmd: '/embed', module: 'Utility', access: 'High Command', notes: 'Sends custom-titled Crimson, Royal Blue, or Gold embed to any channel' },
];

export const DeploymentGuideView: React.FC<DeploymentGuideViewProps> = ({ config }) => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const copyBlock = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const reqTxt = generateRequirementsTxt();
  const envTxt = generateEnvTemplate(config);

  return (
    <div className="max-w-5xl space-y-8 pb-10">
      <div className="pb-5 border-b border-[#252D3D]">
        <h2 className="font-display text-xl font-semibold text-white">
          Public Bot &amp; 24/7 Cloud Deployment
        </h2>
        <p className="mt-1 text-sm text-[#94A3B8]">
          Configured for Public Bot global slash command sync (no Guild ID needed) with a built-in HTTP keep-alive server on port <code className="font-mono text-white">{config.keepAlivePort}</code> and exponential-backoff auto-reconnect.
        </p>
      </div>

      {/* Security & Token Notice */}
      <section className="rounded-lg bg-[#131720] border border-[#DC143C]/40 p-4 space-y-1.5">
        <div className="text-sm font-semibold text-[#FCA5A5]">Token Security &amp; 24/7 Hosting Note</div>
        <p className="text-xs leading-relaxed text-[#CBD5E1]">
          Never paste your <code className="font-mono text-white">DISCORD_TOKEN</code> in chat or commit it to a public repository. Deploy <code className="font-mono text-white">main.py</code>, <code className="font-mono text-white">requirements.txt</code>, and <code className="font-mono text-white">Dockerfile</code> to a 24/7 host (Render, Koyeb, Railway, Fly.io, or a VPS) and enter <code className="font-mono text-white">DISCORD_TOKEN</code> exclusively inside that host&apos;s Environment Variables / Secrets panel.
        </p>
      </section>

      {/* Step 1: Discord Developer Portal Privileged Intents */}
      <section className="space-y-4">
        <h3 className="font-display text-base font-semibold text-white">
          01. Public Bot &amp; Privileged Gateway Intents
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              name: 'Presence Intent',
              purpose: 'Tracks online status for /serverinfo and active faction roster visibility.',
            },
            {
              name: 'Server Members Intent',
              purpose: 'Required for /roster dynamic role grouping, nickname updates, and onboarding role assignment.',
            },
            {
              name: 'Message Content Intent',
              purpose: 'Required for Anti-Invite link scanning, Anti-Spam protection, passive XP, and hybrid prefix commands.',
            },
          ].map((intent) => (
            <div
              key={intent.name}
              className="rounded-lg bg-[#131720] border border-[#252D3D] p-4 space-y-1.5"
            >
              <div className="text-sm font-semibold text-[#FFD700]">{intent.name}</div>
              <p className="text-xs leading-relaxed text-[#94A3B8]">{intent.purpose}</p>
            </div>
          ))}
        </div>
        <p className="text-xs text-[#94A3B8]">
          In <strong className="text-white">Discord Developer Portal → Bot</strong>, enable <strong className="text-white">Public Bot</strong> plus all three Privileged Gateway Intents. Under <strong className="text-white">OAuth2 → URL Generator</strong>, select scopes <code className="font-mono text-[#E6EDF5]">bot</code> + <code className="font-mono text-[#E6EDF5]">applications.commands</code> with Administrator (or Manage Roles, Manage Nicknames, Manage Channels, Kick/Ban/Moderate Members, Manage Messages). After inviting the bot to any server, run <code className="font-mono text-[#60A5FA]">/setup_channels</code> once to auto-create the log channels.
        </p>
      </section>

      {/* Step 2: requirements.txt & .env */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">02. requirements.txt</h3>
            <button
              type="button"
              onClick={() => copyBlock('req', reqTxt)}
              className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-white cursor-pointer"
            >
              {copiedKey === 'req' ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'req' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="overflow-x-auto rounded-lg bg-[#0E121A] border border-[#252D3D] p-4 font-mono text-xs text-[#DCE4F0] leading-6">
            <code>{reqTxt}</code>
          </pre>
        </div>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base font-semibold text-white">03. .env Template (No Guild ID)</h3>
            <button
              type="button"
              onClick={() => copyBlock('env', envTxt)}
              className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] hover:text-white cursor-pointer"
            >
              {copiedKey === 'env' ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedKey === 'env' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="overflow-x-auto rounded-lg bg-[#0E121A] border border-[#252D3D] p-4 font-mono text-xs text-[#DCE4F0] leading-6">
            <code>{envTxt}</code>
          </pre>
        </div>
      </section>

      {/* Step 3: 24/7 Cloud Hosting & Android Pydroid 3 */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg bg-[#131720] border border-[#252D3D] p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-white">24/7 Free Cloud Hosting (Render / Koyeb / Railway)</h3>
          <ol className="list-decimal list-inside space-y-2 text-xs leading-relaxed text-[#CBD5E1]">
            <li>Upload <code className="font-mono text-white">main.py</code>, <code className="font-mono text-white">requirements.txt</code>, and <code className="font-mono text-white">Dockerfile</code> to a private GitHub repository.</li>
            <li>Create a new Web Service on <strong className="text-white">Render</strong> or <strong className="text-white">Koyeb</strong> pointing to that repo, and add <code className="font-mono text-[#FFD700]">DISCORD_TOKEN</code> in the host&apos;s Environment Variables tab.</li>
            <li>Point a free <strong className="text-white">UptimeRobot</strong> HTTP monitor (every 5 min) to your service URL — <code className="font-mono text-white">main.py</code> answers <code className="font-mono text-[#4ADE80]">200 OK</code> on port <code className="font-mono text-white">{config.keepAlivePort}</code> to stay awake 24/7.</li>
          </ol>
        </div>

        <div className="rounded-lg bg-[#131720] border border-[#252D3D] p-5 space-y-3">
          <h3 className="font-display text-base font-semibold text-white">Always-On Linux VPS (systemd) / Pydroid 3</h3>
          <pre className="overflow-x-auto rounded bg-[#0B0E14] border border-[#252D3D] p-3 font-mono text-xs text-[#7CC4FA] leading-relaxed">
            <code>{`# Linux VPS 24/7 background run
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
# Set DISCORD_TOKEN inside .env (chmod 600 .env)
nohup python3 main.py > bot.log 2>&1 &`}</code>
          </pre>
          <p className="text-xs text-[#94A3B8]">
            For <strong className="text-white">Android (Pydroid 3)</strong>: install <code className="font-mono text-[#FFD700]">discord.py</code>, <code className="font-mono text-[#FFD700]">aiosqlite</code>, and <code className="font-mono text-[#FFD700]">python-dotenv</code> in Pip, place <code className="font-mono text-white">main.py</code> + <code className="font-mono text-white">.env</code> in one folder, and run <code className="font-mono text-white">main.py</code>.
          </p>
        </div>
      </section>

      {/* Command Reference Table */}
      <section className="space-y-3">
        <h3 className="font-display text-base font-semibold text-white">04. Complete Command &amp; Persistent View Matrix</h3>
        <div className="overflow-x-auto rounded-lg border border-[#252D3D]">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#131720] text-[#94A3B8] border-b border-[#252D3D]">
              <tr>
                <th className="py-2.5 px-4 font-semibold">Command</th>
                <th className="py-2.5 px-4 font-semibold">Module</th>
                <th className="py-2.5 px-4 font-semibold">Access</th>
                <th className="py-2.5 px-4 font-semibold">Behavior</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1E2534] bg-[#0E121A]">
              {COMMAND_REFERENCE.map((row) => (
                <tr key={row.cmd} className="hover:bg-[#131720]">
                  <td className="py-2.5 px-4 font-mono text-[#60A5FA] whitespace-nowrap">{row.cmd}</td>
                  <td className="py-2.5 px-4 text-[#E6EDF5] whitespace-nowrap">{row.module}</td>
                  <td className="py-2.5 px-4 text-[#94A3B8] whitespace-nowrap">{row.access}</td>
                  <td className="py-2.5 px-4 text-[#CBD5E1]">{row.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
