import React, { useEffect, useRef, useState } from 'react';
import {
  FileText,
  Hash,
  Lock,
  Send,
  Shield,
  Terminal,
  UserCheck,
  X,
} from 'lucide-react';
import {
  BotConfig,
  EmbedAccentColor,
  SimState,
  TicketCategory,
  WarEventType,
} from '../bot/types';
import {
  applyStrike,
  changeMemberRank,
  closeTicketChannel,
  openTicket,
  postCustomEmbed,
  postRoster,
  postUtilityCommand,
  postWarAnnouncement,
  reviewVerification,
  runModAction,
  sendSimulatedUserChat,
  submitVerificationModal,
  toggleWarRsvp,
} from '../bot/simulatorEngine';
import { DiscordEmbedCard } from './DiscordEmbedCard';

const BOT_AVATAR_SRC = '/src/assets/images/kurgan_bot_emblem.svg';

interface SimulatorViewProps {
  config: BotConfig;
  simState: SimState;
  onUpdateState: (next: SimState) => void;
}

type CommandModalKind = null | 'verify' | 'war' | 'strike' | 'rank_change' | 'mod' | 'embed' | 'transcript';

export const SimulatorView: React.FC<SimulatorViewProps> = ({
  config,
  simState,
  onUpdateState,
}) => {
  const [chatInput, setChatInput] = useState('');
  const [activeModal, setActiveModal] = useState<CommandModalKind>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Verification modal state
  const [rpName, setRpName] = useState('');
  const [inGameId, setInGameId] = useState('');
  const [recruiter, setRecruiter] = useState('');
  const [verifyError, setVerifyError] = useState('');

  // War announce modal state
  const [warType, setWarType] = useState<WarEventType>('Turf');
  const [warTime, setWarTime] = useState('22:00 UTC');
  const [warLocation, setWarLocation] = useState('Industrial Port Sector 4');
  const [warNotes, setWarNotes] = useState('Full faction uniforms + heavy loadouts. Comms Channel 6.');
  const [warPing, setWarPing] = useState<'@Faction' | '@everyone'>('@Faction');

  // Strike modal state
  const [strikeTarget, setStrikeTarget] = useState('u-captain');
  const [strikeAction, setStrikeAction] = useState<'Add' | 'Remove'>('Add');
  const [strikeReason, setStrikeReason] = useState('Missed mandatory convoy staging without notice');

  // Promote / Demote modal state
  const [rankTarget, setRankTarget] = useState('u-soldier');
  const [rankDirection, setRankDirection] = useState<'promote' | 'demote'>('promote');
  const [rankReason, setRankReason] = useState('Outstanding performance in East Docks operation');

  // Mod modal state
  const [modAction, setModAction] = useState<'Kick' | 'Ban' | 'Unban' | 'Timeout' | 'Clear' | 'Lock' | 'Unlock'>('Timeout');
  const [modTarget, setModTarget] = useState('[K06] Roman Kovacs');
  const [modReason, setModReason] = useState('Disruptive behavior in comms (15m timeout)');

  // Custom Embed modal state
  const [embedTitle, setEmbedTitle] = useState('KURGAN 06 — BRIEFING NOTICE');
  const [embedBody, setEmbedBody] = useState('All Captains report to High Command briefing room at 20:00 UTC.');
  const [embedColor, setEmbedColor] = useState<EmbedAccentColor>('gold');

  // Active transcript preview
  const [selectedTranscriptId, setSelectedTranscriptId] = useState<string | null>(null);

  const feedEndRef = useRef<HTMLDivElement | null>(null);

  const activeChannel =
    simState.channels.find((c) => c.id === simState.activeChannelId) ?? simState.channels[0];
  const channelMessages = simState.messages.filter((m) => m.channelId === activeChannel.id);

  useEffect(() => {
    feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [channelMessages.length, activeChannel.id]);

  const handleChatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    const next = sendSimulatedUserChat(simState, config, chatInput);
    onUpdateState(next);
    setChatInput('');
  };

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const { nextState, error } = submitVerificationModal(simState, config, {
      rpName,
      inGameId,
      recruiter,
    });
    if (error) {
      setVerifyError(error);
      return;
    }
    setVerifyError('');
    setRpName('');
    setInGameId('');
    setRecruiter('');
    setActiveModal(null);
    onUpdateState(nextState);
  };

  const groupedChannels: Array<{ title: 'Operations' | 'Logs' | 'Tickets'; items: typeof simState.channels }> = [
    { title: 'Operations', items: simState.channels.filter((c) => c.category === 'Operations') },
    { title: 'Logs', items: simState.channels.filter((c) => c.category === 'Logs') },
    { title: 'Tickets', items: simState.channels.filter((c) => c.category === 'Tickets') },
  ];

  const selectedTranscript =
    simState.transcripts.find((t) => t.id === selectedTranscriptId) ?? simState.transcripts[0];

  return (
    <div className="flex flex-col lg:flex-row h-full min-h-0 gap-3 lg:gap-4">
      {/* Compact Mobile Channel & Role Switcher (prevents vertical viewport squish on 390px) */}
      <div className="flex lg:hidden items-center gap-2 shrink-0">
        <label htmlFor="mobile-channel-select" className="sr-only">
          Select Discord channel
        </label>
        <select
          id="mobile-channel-select"
          value={activeChannel.id}
          onChange={(e) => onUpdateState({ ...simState, activeChannelId: e.target.value })}
          className="flex-1 min-w-0 rounded-md bg-[#131720] border border-[#252D3D] px-3 py-2 text-xs font-medium text-white focus:outline-none focus:border-[#1E90FF]"
        >
          {simState.channels.map((ch) => {
            const count = simState.messages.filter((m) => m.channelId === ch.id).length;
            return (
              <option key={ch.id} value={ch.id}>
                #{ch.name} ({count})
              </option>
            );
          })}
        </select>

        <div className="flex items-center p-0.5 rounded-md bg-[#131720] border border-[#252D3D] shrink-0">
          <button
            type="button"
            onClick={() => onUpdateState({ ...simState, actingAsAdmin: true })}
            className={`px-2.5 py-1.5 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              simState.actingAsAdmin ? 'bg-[#DC143C] text-white' : 'text-[#94A3B8]'
            }`}
          >
            HC
          </button>
          <button
            type="button"
            onClick={() => onUpdateState({ ...simState, actingAsAdmin: false })}
            className={`px-2.5 py-1.5 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
              !simState.actingAsAdmin ? 'bg-[#1E90FF] text-white' : 'text-[#94A3B8]'
            }`}
          >
            Member
          </button>
        </div>
      </div>

      {/* Desktop Left Discord Channel Rail */}
      <aside className="hidden lg:flex w-60 shrink-0 rounded-lg bg-[#131720] border border-[#252D3D] flex-col overflow-hidden">
        <div className="px-4 py-3 border-b border-[#252D3D]">
          <div className="text-xs font-semibold text-white">KURGAN 06 Discord Server</div>
          <div className="mt-0.5 text-[11px] text-[#8B98AD] tabular-nums">
            {simState.members.length} operatives · {simState.modCases.length} mod cases
          </div>
        </div>

        {/* Persona Switcher (Test Admin vs Member permissions & Anti-Invite) */}
        <div className="px-3 py-2.5 border-b border-[#252D3D] space-y-1.5">
          <div className="text-[11px] font-medium text-[#94A3B8]">Test As Role</div>
          <div className="grid grid-cols-2 gap-1 p-0.5 rounded-md bg-[#0B0E14] border border-[#252D3D]">
            <button
              type="button"
              onClick={() => onUpdateState({ ...simState, actingAsAdmin: true })}
              className={`px-2 py-1.5 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                simState.actingAsAdmin
                  ? 'bg-[#DC143C] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              High Command
            </button>
            <button
              type="button"
              onClick={() => onUpdateState({ ...simState, actingAsAdmin: false })}
              className={`px-2 py-1.5 rounded text-[11px] font-medium transition-colors cursor-pointer whitespace-nowrap ${
                !simState.actingAsAdmin
                  ? 'bg-[#1E90FF] text-white'
                  : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              Member
            </button>
          </div>
        </div>

        {/* Channels */}
        <nav aria-label="Simulated Discord channels" className="flex-1 overflow-y-auto p-2 space-y-4">
          {groupedChannels.map((group) => {
            if (group.items.length === 0 && group.title === 'Tickets') return null;
            return (
              <div key={group.title}>
                <div className="px-2 pb-1 text-[11px] font-semibold text-[#64748B]">
                  {group.title}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((ch) => {
                    const active = ch.id === activeChannel.id;
                    const msgCount = simState.messages.filter((m) => m.channelId === ch.id).length;
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        onClick={() => onUpdateState({ ...simState, activeChannelId: ch.id })}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-xs transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#1A202D] text-white font-medium'
                            : 'text-[#94A3B8] hover:text-white hover:bg-[#1A202D]/50'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0 truncate">
                          {ch.locked ? (
                            <Lock className="w-3.5 h-3.5 text-[#DC143C] shrink-0" />
                          ) : (
                            <Hash className="w-3.5 h-3.5 text-[#64748B] shrink-0" />
                          )}
                          <span className="truncate">{ch.name}</span>
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-[#64748B] shrink-0">
                          {msgCount}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {simState.transcripts.length > 0 && (
            <div className="pt-2 border-t border-[#252D3D]">
              <div className="px-2 pb-1 text-[11px] font-semibold text-[#64748B]">
                Saved Transcripts
              </div>
              <div className="space-y-0.5">
                {simState.transcripts.map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => {
                      setSelectedTranscriptId(tr.id);
                      setActiveModal('transcript');
                    }}
                    className="w-full flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs text-[#7CC4FA] hover:bg-[#1A202D] transition-colors cursor-pointer truncate"
                  >
                    <FileText className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tr.channelName}.txt</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </nav>
      </aside>

      {/* Center Discord Chat Viewport */}
      <div className="flex-1 min-w-0 flex flex-col rounded-lg bg-[#0E121A] border border-[#252D3D] overflow-hidden">
        {/* Channel Header */}
        <div className="px-4 py-3 bg-[#131720] border-b border-[#252D3D] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Hash className="w-4 h-4 text-[#8B98AD] shrink-0" />
            <h2 className="font-display text-sm font-semibold text-white truncate">
              {activeChannel.name}
            </h2>
            {activeChannel.locked && (
              <span className="text-xs text-[#DC143C] font-medium">· Locked</span>
            )}
          </div>
          <div className="text-xs text-[#8B98AD]">
            Acting as{' '}
            <span className="text-white font-medium">
              {simState.actingAsAdmin ? `${config.nicknamePrefix} Viktor Volkov (High Command)` : 'alex_petrov (Member)'}
            </span>
          </div>
        </div>

        {/* Message Feed */}
        <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
          {channelMessages.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-sm font-medium text-[#CBD5E1]">No messages in #{activeChannel.name} yet</p>
              <p className="text-xs text-[#64748B]">
                Run a slash command below or type a message to test passive XP and Auto-Mod.
              </p>
            </div>
          ) : (
            channelMessages.map((msg) => (
              <div
                key={msg.id}
                className={`flex items-start gap-3 ${
                  msg.ephemeral ? 'rounded-md bg-[#1E90FF]/8 p-2.5 border border-[#1E90FF]/25' : ''
                }`}
              >
                {msg.authorTag === 'BOT' ? (
                  avatarFailed ? (
                    <div className="w-9 h-9 rounded-full bg-[#1A202D] border border-[#FFD700]/40 flex items-center justify-center shrink-0 font-display text-xs font-bold text-[#FFD700]">
                      K6
                    </div>
                  ) : (
                    <img
                      src={BOT_AVATAR_SRC}
                      alt="KURGAN 06 Bot Emblem"
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-9 h-9 rounded-full object-cover border border-[#252D3D] shrink-0"
                    />
                  )
                ) : (
                  <div className="w-9 h-9 rounded-full bg-[#1A202D] border border-[#252D3D] flex items-center justify-center shrink-0 text-xs font-semibold text-[#CBD5E1]">
                    {msg.authorName.slice(0, 2).toUpperCase()}
                  </div>
                )}

                <div className="flex-1 min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-sm font-semibold text-white">{msg.authorName}</span>
                    <span className="text-[11px] font-mono text-[#8B98AD]">
                      {msg.authorTag === 'BOT' ? 'APP' : msg.authorTag}
                    </span>
                    <span className="text-[11px] text-[#64748B] tabular-nums">{msg.timestamp}</span>
                    {msg.ephemeral && (
                      <span className="text-[11px] text-[#7CC4FA]">· Only visible to you</span>
                    )}
                  </div>

                  {msg.content && (
                    <p className="mt-0.5 text-sm text-[#DCE4F0] break-words">{msg.content}</p>
                  )}

                  {msg.embed && (
                    <DiscordEmbedCard
                      embed={msg.embed}
                      component={msg.component}
                      messageId={msg.id}
                      onOpenVerifyModal={() => setActiveModal('verify')}
                      onReviewVerification={(id, decision) =>
                        onUpdateState(reviewVerification(simState, config, id, decision))
                      }
                      onToggleWarRsvp={(id, status) =>
                        onUpdateState(toggleWarRsvp(simState, id, status))
                      }
                      onSelectTicketCategory={(category: TicketCategory) =>
                        onUpdateState(openTicket(simState, config, category))
                      }
                      onCloseTicket={(chId) =>
                        onUpdateState(closeTicketChannel(simState, config, chId))
                      }
                    />
                  )}
                </div>
              </div>
            ))
          )}
          <div ref={feedEndRef} />
        </div>

        {/* Slash Command Quick-Run Strip */}
        <div className="px-3 sm:px-4 py-2.5 bg-[#131720] border-t border-[#252D3D]">
          <div className="flex items-center gap-1.5 overflow-x-auto sm:flex-wrap sm:overflow-visible pb-1 sm:pb-0">
            <span className="inline-flex items-center gap-1 text-[11px] text-[#8B98AD] pr-1 whitespace-nowrap shrink-0">
              <Terminal className="w-3.5 h-3.5" />
              Commands:
            </span>
            <button
              type="button"
              onClick={() => onUpdateState(postRoster(simState, config))}
              className="px-2.5 py-1 rounded bg-[#1A202D] border border-[#252D3D] text-xs font-mono text-[#FFD700] hover:border-[#FFD700]/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              /kurgan roster
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('war')}
              className="px-2.5 py-1 rounded bg-[#1A202D] border border-[#252D3D] text-xs font-mono text-[#F87171] hover:border-[#DC143C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              /kurgan war_announce
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('strike')}
              className="px-2.5 py-1 rounded bg-[#1A202D] border border-[#252D3D] text-xs font-mono text-[#F87171] hover:border-[#DC143C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              /kurgan strike
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('rank_change')}
              className="px-2.5 py-1 rounded bg-[#1A202D] border border-[#252D3D] text-xs font-mono text-[#FFD700] hover:border-[#FFD700]/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              /kurgan promote|demote
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('mod')}
              className="px-2.5 py-1 rounded bg-[#1A202D] border border-[#252D3D] text-xs font-mono text-[#F87171] hover:border-[#DC143C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              /mod actions
            </button>
            <button
              type="button"
              onClick={() => onUpdateState(postUtilityCommand(simState, config, 'rank'))}
              className="px-2.5 py-1 rounded bg-[#1A202D] border border-[#252D3D] text-xs font-mono text-[#FFD700] hover:border-[#FFD700]/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              /rank
            </button>
            <button
              type="button"
              onClick={() => onUpdateState(postUtilityCommand(simState, config, 'leaderboard'))}
              className="px-2.5 py-1 rounded bg-[#1A202D] border border-[#252D3D] text-xs font-mono text-[#FFD700] hover:border-[#FFD700]/50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              /leaderboard
            </button>
            <button
              type="button"
              onClick={() => onUpdateState(postUtilityCommand(simState, config, 'serverinfo'))}
              className="px-2.5 py-1 rounded bg-[#1A202D] border border-[#252D3D] text-xs font-mono text-[#7CC4FA] hover:border-[#1E90FF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              /serverinfo
            </button>
            <button
              type="button"
              onClick={() => onUpdateState(postUtilityCommand(simState, config, 'botinfo'))}
              className="px-2.5 py-1 rounded bg-[#1A202D] border border-[#252D3D] text-xs font-mono text-[#7CC4FA] hover:border-[#1E90FF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              /botinfo
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('embed')}
              className="px-2.5 py-1 rounded bg-[#1A202D] border border-[#252D3D] text-xs font-mono text-[#7CC4FA] hover:border-[#1E90FF] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              /embed
            </button>
          </div>

          {/* Chat Input (also tests Passive XP & Anti-Invite filter) */}
          <form onSubmit={handleChatSubmit} className="mt-2 flex items-center gap-2">
            <label htmlFor="sim-chat-input" className="sr-only">
              Message #{activeChannel.name}
            </label>
            <input
              id="sim-chat-input"
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={`Message #${activeChannel.name} (tip: switch to Member & send discord.gg/test to test Anti-Invite)`}
              className="flex-1 rounded-md bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-xs text-white placeholder:text-[#64748B] focus:outline-none focus:border-[#1E90FF]"
            />
            <button
              type="submit"
              aria-label="Send message"
              className="inline-flex items-center gap-1.5 rounded-md bg-[#1E90FF] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#197FE6] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Send className="w-3.5 h-3.5" />
              <span>Send</span>
            </button>
          </form>
        </div>
      </div>

      {/* Modal Overlay */}
      {activeModal !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-lg bg-[#131720] border border-[#252D3D] p-5 space-y-4">
            {/* Verification Modal */}
            {activeModal === 'verify' && (
              <form onSubmit={handleVerifySubmit} className="space-y-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-4 h-4 text-[#1E90FF]" />
                    <h3 className="font-display text-base font-semibold text-white">
                      KURGAN 06 — Official Verification
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Close modal"
                    onClick={() => setActiveModal(null)}
                    className="text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {verifyError && (
                  <p className="rounded bg-[#DC143C]/15 border border-[#DC143C]/40 px-3 py-2 text-xs text-[#FCA5A5]">
                    {verifyError}
                  </p>
                )}

                <div className="space-y-3">
                  <div>
                    <label htmlFor="modal-rp-name" className="block text-xs font-medium text-[#CBD5E1] mb-1">
                      In-Game Name (RP Name)
                    </label>
                    <input
                      id="modal-rp-name"
                      type="text"
                      required
                      value={rpName}
                      onChange={(e) => setRpName(e.target.value)}
                      placeholder="e.g. Alex Petrov"
                      className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-sm text-white focus:outline-none focus:border-[#1E90FF]"
                    />
                  </div>
                  <div>
                    <label htmlFor="modal-ig-id" className="block text-xs font-medium text-[#CBD5E1] mb-1">
                      In-Game ID / Level
                    </label>
                    <input
                      id="modal-ig-id"
                      type="text"
                      required
                      value={inGameId}
                      onChange={(e) => setInGameId(e.target.value)}
                      placeholder="e.g. ID #4821 | Level 34"
                      className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-sm text-white focus:outline-none focus:border-[#1E90FF]"
                    />
                  </div>
                  <div>
                    <label htmlFor="modal-recruiter" className="block text-xs font-medium text-[#CBD5E1] mb-1">
                      Recruiter Name
                    </label>
                    <input
                      id="modal-recruiter"
                      type="text"
                      required
                      value={recruiter}
                      onChange={(e) => setRecruiter(e.target.value)}
                      placeholder="e.g. [K06] Dmitri Sokol"
                      className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-sm text-white focus:outline-none focus:border-[#1E90FF]"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setActiveModal(null)}
                    className="rounded-md bg-[#1A202D] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:text-white cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-md bg-[#1E90FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#197FE6] cursor-pointer"
                  >
                    Submit Verification
                  </button>
                </div>
              </form>
            )}

            {/* War Announce Modal */}
            {activeModal === 'war' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateState(
                    postWarAnnouncement(simState, config, {
                      eventType: warType,
                      time: warTime,
                      location: warLocation,
                      notes: warNotes,
                      ping: warPing,
                    })
                  );
                  setActiveModal(null);
                }}
                className="space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-white">/kurgan war_announce</h3>
                  <button type="button" aria-label="Close modal" onClick={() => setActiveModal(null)} className="text-[#94A3B8] hover:text-white cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="war-type" className="block text-xs text-[#94A3B8] mb-1">Event Type</label>
                    <select
                      id="war-type"
                      value={warType}
                      onChange={(e) => setWarType(e.target.value as WarEventType)}
                      className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-2.5 py-2 text-xs text-white"
                    >
                      <option value="Convoy">Convoy</option>
                      <option value="Graffiti War">Graffiti War</option>
                      <option value="Turf">Turf</option>
                      <option value="Meeting">Meeting</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="war-ping" className="block text-xs text-[#94A3B8] mb-1">Ping Target</label>
                    <select
                      id="war-ping"
                      value={warPing}
                      onChange={(e) => setWarPing(e.target.value as '@Faction' | '@everyone')}
                      className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-2.5 py-2 text-xs text-white"
                    >
                      <option value="@Faction">@Faction</option>
                      <option value="@everyone">@everyone</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="war-time" className="block text-xs text-[#94A3B8] mb-1">Time</label>
                  <input id="war-time" type="text" value={warTime} onChange={(e) => setWarTime(e.target.value)} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label htmlFor="war-loc" className="block text-xs text-[#94A3B8] mb-1">Location</label>
                  <input id="war-loc" type="text" value={warLocation} onChange={(e) => setWarLocation(e.target.value)} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label htmlFor="war-notes" className="block text-xs text-[#94A3B8] mb-1">Tactical Notes</label>
                  <textarea id="war-notes" rows={2} value={warNotes} onChange={(e) => setWarNotes(e.target.value)} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-xs text-white" />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setActiveModal(null)} className="rounded-md bg-[#1A202D] px-3.5 py-2 text-xs text-[#CBD5E1] cursor-pointer">Cancel</button>
                  <button type="submit" className="rounded-md bg-[#DC143C] px-4 py-2 text-xs font-semibold text-white cursor-pointer">Broadcast Alert</button>
                </div>
              </form>
            )}

            {/* Strike Modal */}
            {activeModal === 'strike' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateState(applyStrike(simState, config, strikeTarget, strikeAction, strikeReason));
                  setActiveModal(null);
                }}
                className="space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-white">/kurgan strike</h3>
                  <button type="button" aria-label="Close modal" onClick={() => setActiveModal(null)} className="text-[#94A3B8] hover:text-white cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div>
                  <label htmlFor="strike-user" className="block text-xs text-[#94A3B8] mb-1">Target Member</label>
                  <select id="strike-user" value={strikeTarget} onChange={(e) => setStrikeTarget(e.target.value)} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-2.5 py-2 text-xs text-white">
                    {simState.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nickname} ({m.strikes}/{config.strikeAlertThreshold} strikes)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="strike-action" className="block text-xs text-[#94A3B8] mb-1">Action</label>
                  <select id="strike-action" value={strikeAction} onChange={(e) => setStrikeAction(e.target.value as 'Add' | 'Remove')} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-2.5 py-2 text-xs text-white">
                    <option value="Add">Add Strike</option>
                    <option value="Remove">Remove Strike</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="strike-reason" className="block text-xs text-[#94A3B8] mb-1">Reason</label>
                  <input id="strike-reason" type="text" required value={strikeReason} onChange={(e) => setStrikeReason(e.target.value)} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-xs text-white" />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setActiveModal(null)} className="rounded-md bg-[#1A202D] px-3.5 py-2 text-xs text-[#CBD5E1] cursor-pointer">Cancel</button>
                  <button type="submit" className="rounded-md bg-[#DC143C] px-4 py-2 text-xs font-semibold text-white cursor-pointer">Apply Strike</button>
                </div>
              </form>
            )}

            {/* Promote / Demote Modal */}
            {activeModal === 'rank_change' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateState(changeMemberRank(simState, config, rankTarget, rankDirection, rankReason));
                  setActiveModal(null);
                }}
                className="space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-white">/kurgan promote &amp; demote</h3>
                  <button type="button" aria-label="Close modal" onClick={() => setActiveModal(null)} className="text-[#94A3B8] hover:text-white cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div>
                  <label htmlFor="rank-user" className="block text-xs text-[#94A3B8] mb-1">Operative</label>
                  <select id="rank-user" value={rankTarget} onChange={(e) => setRankTarget(e.target.value)} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-2.5 py-2 text-xs text-white">
                    {simState.members.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nickname} — Current: {m.rank}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rank-dir" className="block text-xs text-[#94A3B8] mb-1">Command</label>
                  <select id="rank-dir" value={rankDirection} onChange={(e) => setRankDirection(e.target.value as 'promote' | 'demote')} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-2.5 py-2 text-xs text-white">
                    <option value="promote">/kurgan promote (Rank Up)</option>
                    <option value="demote">/kurgan demote (Rank Down)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="rank-reason" className="block text-xs text-[#94A3B8] mb-1">Reason</label>
                  <input id="rank-reason" type="text" value={rankReason} onChange={(e) => setRankReason(e.target.value)} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-xs text-white" />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setActiveModal(null)} className="rounded-md bg-[#1A202D] px-3.5 py-2 text-xs text-[#CBD5E1] cursor-pointer">Cancel</button>
                  <button type="submit" className="rounded-md bg-[#FFD700] px-4 py-2 text-xs font-semibold text-[#0B0E14] cursor-pointer">Update Rank</button>
                </div>
              </form>
            )}

            {/* Moderation Modal */}
            {activeModal === 'mod' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateState(runModAction(simState, config, modAction, modTarget, modReason));
                  setActiveModal(null);
                }}
                className="space-y-3"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-[#DC143C]" />
                    <h3 className="font-display text-base font-semibold text-white">/mod Security Action</h3>
                  </div>
                  <button type="button" aria-label="Close modal" onClick={() => setActiveModal(null)} className="text-[#94A3B8] hover:text-white cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div>
                  <label htmlFor="mod-act" className="block text-xs text-[#94A3B8] mb-1">Action</label>
                  <select id="mod-act" value={modAction} onChange={(e) => setModAction(e.target.value as typeof modAction)} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-2.5 py-2 text-xs text-white">
                    <option value="Timeout">/mod timeout</option>
                    <option value="Kick">/mod kick</option>
                    <option value="Ban">/mod ban</option>
                    <option value="Unban">/mod unban</option>
                    <option value="Clear">/mod clear</option>
                    <option value="Lock">/mod lock</option>
                    <option value="Unlock">/mod unlock</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="mod-target" className="block text-xs text-[#94A3B8] mb-1">Target</label>
                  <input id="mod-target" type="text" value={modTarget} onChange={(e) => setModTarget(e.target.value)} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label htmlFor="mod-reason" className="block text-xs text-[#94A3B8] mb-1">Reason</label>
                  <input id="mod-reason" type="text" value={modReason} onChange={(e) => setModReason(e.target.value)} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-xs text-white" />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setActiveModal(null)} className="rounded-md bg-[#1A202D] px-3.5 py-2 text-xs text-[#CBD5E1] cursor-pointer">Cancel</button>
                  <button type="submit" className="rounded-md bg-[#DC143C] px-4 py-2 text-xs font-semibold text-white cursor-pointer">Run &amp; Log Case</button>
                </div>
              </form>
            )}

            {/* Custom Embed Modal */}
            {activeModal === 'embed' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateState(
                    postCustomEmbed(simState, config, {
                      title: embedTitle,
                      message: embedBody,
                      color: embedColor,
                    })
                  );
                  setActiveModal(null);
                }}
                className="space-y-3"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-white">/embed Custom Broadcast</h3>
                  <button type="button" aria-label="Close modal" onClick={() => setActiveModal(null)} className="text-[#94A3B8] hover:text-white cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div>
                  <label htmlFor="emb-title" className="block text-xs text-[#94A3B8] mb-1">Title</label>
                  <input id="emb-title" type="text" value={embedTitle} onChange={(e) => setEmbedTitle(e.target.value)} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-xs text-white" />
                </div>
                <div>
                  <label htmlFor="emb-color" className="block text-xs text-[#94A3B8] mb-1">Theme Color</label>
                  <select id="emb-color" value={embedColor} onChange={(e) => setEmbedColor(e.target.value as EmbedAccentColor)} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-2.5 py-2 text-xs text-white">
                    <option value="crimson">Crimson (0xDC143C)</option>
                    <option value="royal">Royal Blue (0x1E90FF)</option>
                    <option value="gold">Metallic Gold (0xFFD700)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="emb-body" className="block text-xs text-[#94A3B8] mb-1">Message</label>
                  <textarea id="emb-body" rows={3} value={embedBody} onChange={(e) => setEmbedBody(e.target.value)} className="w-full rounded bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-xs text-white" />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setActiveModal(null)} className="rounded-md bg-[#1A202D] px-3.5 py-2 text-xs text-[#CBD5E1] cursor-pointer">Cancel</button>
                  <button type="submit" className="rounded-md bg-[#1E90FF] px-4 py-2 text-xs font-semibold text-white cursor-pointer">Send Embed</button>
                </div>
              </form>
            )}

            {/* Ticket Transcript Viewer Modal */}
            {activeModal === 'transcript' && selectedTranscript && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-semibold text-white">
                    Transcript: {selectedTranscript.channelName}.txt
                  </h3>
                  <button type="button" aria-label="Close modal" onClick={() => setActiveModal(null)} className="text-[#94A3B8] hover:text-white cursor-pointer">
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <pre className="max-h-72 overflow-auto rounded bg-[#0B0E14] border border-[#252D3D] p-3 font-mono text-[11px] leading-relaxed text-[#CBD5E1]">
                  <code>{selectedTranscript.content}</code>
                </pre>
                <div className="flex justify-end">
                  <button type="button" onClick={() => setActiveModal(null)} className="rounded-md bg-[#1A202D] px-4 py-2 text-xs font-medium text-white cursor-pointer">
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
