import React from 'react';
import {
  SimEmbed,
  SimInteractiveComponent,
  TicketCategory,
} from '../bot/types';

interface DiscordEmbedCardProps {
  embed: SimEmbed;
  component?: SimInteractiveComponent;
  messageId: string;
  onOpenVerifyModal: () => void;
  onReviewVerification: (messageId: string, decision: 'approved' | 'denied') => void;
  onToggleWarRsvp: (messageId: string, status: 'ready' | 'cant_join') => void;
  onSelectTicketCategory: (category: TicketCategory) => void;
  onCloseTicket: (channelId: string) => void;
}

const ACCENT_HEX: Record<SimEmbed['color'], string> = {
  crimson: '#DC143C',
  royal: '#1E90FF',
  gold: '#FFD700',
};

const TICKET_CATEGORIES: TicketCategory[] = [
  'Join Kurgan 06',
  'Diplomacy / Alliance',
  'Report a Member',
  'General Support',
];

function renderDiscordMarkdown(text: string): React.ReactNode {
  const parts = text.split(/(```[\s\S]*?```)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('```') && part.endsWith('```')) {
      const inner = part.slice(3, -3);
      const newlineIdx = inner.indexOf('\n');
      const lang = newlineIdx !== -1 ? inner.slice(0, newlineIdx).trim() : '';
      const codeBody = newlineIdx !== -1 ? inner.slice(newlineIdx + 1).trimEnd() : inner.trim();
      const toneClass =
        lang === 'fix'
          ? 'text-[#FFD700]'
          : lang === 'ini'
            ? 'text-[#7CC4FA]'
            : 'text-[#CBD5E1]';
      return (
        <pre
          key={idx}
          className={`my-2 overflow-x-auto rounded bg-[#0B0E14] px-3 py-2 font-mono text-xs leading-relaxed border border-[#252D3D] ${toneClass}`}
        >
          <code>{codeBody}</code>
        </pre>
      );
    }

    // Inline bold and inline code
    const lines = part.split('\n').filter((line, i, arr) => !(line === '' && (i === 0 || i === arr.length - 1)));
    return (
      <div key={idx} className="space-y-1">
        {lines.map((line, lIdx) => {
          const tokens = line.split(/(\*\*.*?\*\*|`.*?`)/g);
          return (
            <p key={lIdx} className="text-[13px] leading-relaxed text-[#D7DFEA]">
              {tokens.map((tok, tIdx) => {
                if (tok.startsWith('**') && tok.endsWith('**')) {
                  return (
                    <strong key={tIdx} className="font-semibold text-white">
                      {tok.slice(2, -2)}
                    </strong>
                  );
                }
                if (tok.startsWith('`') && tok.endsWith('`')) {
                  return (
                    <code
                      key={tIdx}
                      className="rounded bg-[#0B0E14] px-1.5 py-0.5 font-mono text-xs text-[#E6EDF5]"
                    >
                      {tok.slice(1, -1)}
                    </code>
                  );
                }
                return <React.Fragment key={tIdx}>{tok}</React.Fragment>;
              })}
            </p>
          );
        })}
      </div>
    );
  });
}

export const DiscordEmbedCard: React.FC<DiscordEmbedCardProps> = ({
  embed,
  component,
  messageId,
  onOpenVerifyModal,
  onReviewVerification,
  onToggleWarRsvp,
  onSelectTicketCategory,
  onCloseTicket,
}) => {
  const accentColor = ACCENT_HEX[embed.color];

  return (
    <div className="mt-1.5 max-w-xl">
      {/* Authentic Discord Embed Container */}
      <div className="flex overflow-hidden rounded-md bg-[#1A202D] border border-[#252D3D]">
        <div
          className="w-1 shrink-0"
          style={{ backgroundColor: accentColor }}
          aria-hidden="true"
        />
        <div className="flex-1 px-4 py-3 min-w-0">
          <h4 className="font-display text-sm font-semibold text-white tracking-wide">
            {embed.title}
          </h4>

          {embed.description && (
            <div className="mt-1.5">{renderDiscordMarkdown(embed.description)}</div>
          )}

          {embed.fields && embed.fields.length > 0 && (
            <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {embed.fields.map((field, idx) => (
                <div
                  key={idx}
                  className={field.inline ? 'col-span-1' : 'col-span-1 sm:col-span-3'}
                >
                  <div className="text-xs font-semibold text-[#94A3B8]">{field.name}</div>
                  <div className="mt-0.5 text-[13px] text-[#E6EDF5] whitespace-pre-line">
                    {renderDiscordMarkdown(field.value)}
                  </div>
                </div>
              ))}
            </div>
          )}

          {component?.type === 'war_rsvp' && (
            <div className="mt-3 grid grid-cols-2 gap-3 pt-2.5 border-t border-[#252D3D]">
              <div>
                <div className="text-xs font-semibold text-[#94A3B8] tabular-nums">
                  I&apos;m Ready ({component.readyUsers.length})
                </div>
                <div className="mt-1 text-xs text-[#E6EDF5] space-y-0.5">
                  {component.readyUsers.length > 0 ? (
                    component.readyUsers.map((u) => <div key={u}>• {u}</div>)
                  ) : (
                    <div className="text-[#64748B]">None yet</div>
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs font-semibold text-[#94A3B8] tabular-nums">
                  Can&apos;t Join ({component.cantJoinUsers.length})
                </div>
                <div className="mt-1 text-xs text-[#E6EDF5] space-y-0.5">
                  {component.cantJoinUsers.length > 0 ? (
                    component.cantJoinUsers.map((u) => <div key={u}>• {u}</div>)
                  ) : (
                    <div className="text-[#64748B]">None yet</div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="mt-3 flex items-center gap-2 text-[11px] text-[#8B98AD]">
            <span>{embed.footer}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{embed.timestamp}</span>
          </div>
        </div>
      </div>

      {/* Interactive Discord UI Action Row */}
      {component?.type === 'verify_panel' && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onOpenVerifyModal}
            className="rounded-md bg-[#1E90FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#197FE6] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E90FF]"
          >
            Verify &amp; Join
          </button>
        </div>
      )}

      {component?.type === 'verify_review' && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={component.status !== 'pending'}
            onClick={() => onReviewVerification(messageId, 'approved')}
            className="rounded-md bg-[#16A34A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Approve
          </button>
          <button
            type="button"
            disabled={component.status !== 'pending'}
            onClick={() => onReviewVerification(messageId, 'denied')}
            className="rounded-md bg-[#DC143C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-45 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Deny
          </button>
          {component.status !== 'pending' && (
            <span className="text-xs text-[#94A3B8]">
              Reviewed ({component.status}) by {component.reviewer}
            </span>
          )}
        </div>
      )}

      {component?.type === 'war_rsvp' && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onToggleWarRsvp(messageId, 'ready')}
            className="rounded-md bg-[#16A34A] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#15803D] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            I&apos;m Ready
          </button>
          <button
            type="button"
            onClick={() => onToggleWarRsvp(messageId, 'cant_join')}
            className="rounded-md bg-[#252D3D] px-3.5 py-1.5 text-xs font-semibold text-[#E6EDF5] hover:bg-[#334155] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Can&apos;t Join
          </button>
        </div>
      )}

      {component?.type === 'ticket_panel' && (
        <div className="mt-2 max-w-xs">
          <label htmlFor={`ticket-select-${messageId}`} className="sr-only">
            Select a support department
          </label>
          <select
            id={`ticket-select-${messageId}`}
            defaultValue=""
            onChange={(e) => {
              const val = e.target.value as TicketCategory;
              if (val) {
                onSelectTicketCategory(val);
                e.target.value = '';
              }
            }}
            className="w-full rounded-md bg-[#131720] border border-[#252D3D] px-3 py-2 text-xs text-[#E6EDF5] focus:outline-none focus:border-[#1E90FF] cursor-pointer"
          >
            <option value="" disabled>
              Select a KURGAN 06 support department...
            </option>
            {TICKET_CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
      )}

      {component?.type === 'ticket_close' && !component.closed && (
        <div className="mt-2">
          <button
            type="button"
            onClick={() => onCloseTicket(component.ticketChannelId)}
            className="rounded-md bg-[#DC143C] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[#B91C1C] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Close Ticket
          </button>
        </div>
      )}
    </div>
  );
};
