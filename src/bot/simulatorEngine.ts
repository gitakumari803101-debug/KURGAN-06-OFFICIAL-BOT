import {
  BotConfig,
  EmbedAccentColor,
  RANK_HIERARCHY,
  RankName,
  SimMember,
  SimMessage,
  SimState,
  TicketCategory,
  WarEventType,
} from './types';

let idCounter = 100;
function nextId(prefix: string): string {
  idCounter += 1;
  return `${prefix}-${idCounter}`;
}

export function formatUtcStamp(): string {
  return 'Today at 21:04 UTC';
}

export function xpRequiredForLevel(level: number): number {
  return 100 * level * level + 150 * level + 100;
}

export function renderXpBar(xp: number, needed: number, segments = 12): string {
  const ratio = Math.max(0, Math.min(1, xp / Math.max(1, needed)));
  const filled = Math.round(ratio * segments);
  return `[${'█'.repeat(filled)}${'░'.repeat(segments - filled)}] ${Math.round(ratio * 100)}%`;
}

export function containsDiscordInvite(content: string): boolean {
  return /(?:https?:\/\/)?(?:www\.)?(?:discord\.(?:gg|io|me|li)|discord(?:app)?\.com\/invite)\/[A-Za-z0-9-]+/i.test(
    content
  );
}

export function createInitialSimState(config: BotConfig): SimState {
  const members: SimMember[] = [
    {
      id: 'u-leader',
      username: 'viktor_k06',
      nickname: `${config.nicknamePrefix} Viktor Volkov`,
      rank: 'Leader',
      strikes: 0,
      xp: 410,
      level: 14,
      isAdmin: true,
      verified: true,
    },
    {
      id: 'u-deputy',
      username: 'elena_moroz',
      nickname: `${config.nicknamePrefix} Elena Moroz`,
      rank: 'Deputy',
      strikes: 0,
      xp: 285,
      level: 11,
      isAdmin: true,
      verified: true,
    },
    {
      id: 'u-hc',
      username: 'dmitri_sokol',
      nickname: `${config.nicknamePrefix} Dmitri Sokol`,
      rank: 'High Command',
      strikes: 1,
      xp: 190,
      level: 9,
      isAdmin: true,
      verified: true,
    },
    {
      id: 'u-captain',
      username: 'roman_kovacs',
      nickname: `${config.nicknamePrefix} Roman Kovacs`,
      rank: 'Captains',
      strikes: 2,
      xp: 320,
      level: 7,
      isAdmin: false,
      verified: true,
    },
    {
      id: 'u-soldier',
      username: 'niko_belic',
      nickname: `${config.nicknamePrefix} Niko Belic`,
      rank: 'Soldiers',
      strikes: 0,
      xp: 145,
      level: 5,
      isAdmin: false,
      verified: true,
    },
    {
      id: 'u-recruit',
      username: 'alex_petrov',
      nickname: 'alex_petrov',
      rank: 'Recruits',
      strikes: 0,
      xp: 65,
      level: 2,
      isAdmin: false,
      verified: false,
    },
  ];

  const channels = [
    { id: 'ch-verify', name: 'verification', category: 'Operations' as const, locked: false },
    { id: 'ch-war', name: 'war-operations', category: 'Operations' as const, locked: false },
    { id: 'ch-support', name: 'support-desk', category: 'Operations' as const, locked: false },
    { id: 'ch-general', name: 'kurgan-lounge', category: 'Operations' as const, locked: false },
    { id: 'ch-verify-logs', name: config.channels.verificationLogs, category: 'Logs' as const, locked: false },
    { id: 'ch-rank-logs', name: config.channels.rankLogs, category: 'Logs' as const, locked: false },
    { id: 'ch-mod-logs', name: config.channels.modLogs, category: 'Logs' as const, locked: false },
  ];

  const messages: SimMessage[] = [
    {
      id: 'msg-init-verify',
      channelId: 'ch-verify',
      authorName: config.botName,
      authorTag: 'BOT',
      timestamp: formatUtcStamp(),
      embed: {
        color: 'royal',
        title: 'KURGAN 06 — OFFICIAL FACTION VERIFICATION',
        description:
          `Welcome to **KURGAN 06**. Complete the onboarding modal below to receive your \`${config.nicknamePrefix}\` tag, roles, and High Command clearance.\n` +
          `\`\`\`yaml\nStep 1: Click "Verify & Join" below\nStep 2: Enter RP Name, In-Game ID / Level, and Recruiter\nStep 3: High Command reviews your entry in #${config.channels.verificationLogs}\n\`\`\``,
        footer: config.footerText,
        timestamp: formatUtcStamp(),
      },
      component: { type: 'verify_panel' },
    },
    {
      id: 'msg-init-war',
      channelId: 'ch-war',
      authorName: config.botName,
      authorTag: 'BOT',
      timestamp: formatUtcStamp(),
      content: `@${config.roles.faction}`,
      embed: {
        color: 'crimson',
        title: 'WAR OPERATION ALERT — CONVOY',
        description: '```fix\nPRIORITY DEPLOYMENT ISSUED BY VIKTOR VOLKOV\n```',
        fields: [
          { name: 'Operation Type', value: 'Convoy', inline: true },
          { name: 'Deployment Time', value: '21:30 UTC', inline: true },
          { name: 'Rally Location', value: 'East Docks Warehouse', inline: true },
          {
            name: 'Tactical Briefing',
            value: '```yaml\nHeavy armor + matte black convoy vehicles. Radio freq 106.4 MHz.\n```',
            inline: false,
          },
        ],
        footer: config.footerText,
        timestamp: formatUtcStamp(),
      },
      component: {
        type: 'war_rsvp',
        warId: 'war-init-1',
        eventType: 'Convoy',
        time: '21:30 UTC',
        location: 'East Docks Warehouse',
        notes: 'Heavy armor + matte black convoy vehicles. Radio freq 106.4 MHz.',
        readyUsers: ['[K06] Viktor Volkov', '[K06] Elena Moroz'],
        cantJoinUsers: ['[K06] Niko Belic'],
      },
    },
    {
      id: 'msg-init-tickets',
      channelId: 'ch-support',
      authorName: config.botName,
      authorTag: 'BOT',
      timestamp: formatUtcStamp(),
      embed: {
        color: 'royal',
        title: 'KURGAN 06 — OFFICIAL SUPPORT & TICKET DESK',
        description:
          'Select a department below to open a private ticket channel visible only to you and High Command.\n' +
          '```yaml\n• Join Kurgan 06       : Recruitment & onboarding\n• Diplomacy / Alliance : External faction leadership talks\n• Report a Member      : Confidential internal reports\n• General Support      : Server inquiries & roles\n```',
        footer: config.footerText,
        timestamp: formatUtcStamp(),
      },
      component: { type: 'ticket_panel' },
    },
  ];

  return {
    activeChannelId: 'ch-verify',
    actingAsAdmin: true,
    currentUserId: 'u-recruit',
    channels,
    members,
    messages,
    modCases: [],
    transcripts: [],
    nextCaseId: 1,
  };
}

export function submitVerificationModal(
  state: SimState,
  config: BotConfig,
  payload: { rpName: string; inGameId: string; recruiter: string }
): { nextState: SimState; error?: string } {
  const rpName = payload.rpName.trim();
  const inGameId = payload.inGameId.trim();
  const recruiter = payload.recruiter.trim();
  if (!rpName || !inGameId || !recruiter) {
    return { nextState: state, error: 'All three verification modal fields are required.' };
  }

  const applicant = state.members.find((m) => m.id === state.currentUserId) ?? state.members[state.members.length - 1];
  const newNick = `${config.nicknamePrefix} ${rpName}`.slice(0, 32);
  const appId = nextId('app');

  const updatedMembers = state.members.map((m) =>
    m.id === applicant.id ? { ...m, nickname: newNick, verified: true } : m
  );

  const confirmMsg: SimMessage = {
    id: nextId('msg'),
    channelId: state.activeChannelId,
    authorName: config.botName,
    authorTag: 'BOT',
    timestamp: formatUtcStamp(),
    ephemeral: true,
    embed: {
      color: 'royal',
      title: 'VERIFICATION SUBMITTED',
      description:
        `Nickname updated to **${newNick}** and roles **@${config.roles.recruits}** / **@${config.roles.member}** assigned.\n` +
        `\`\`\`yaml\nNickname:  ${newNick}\nID/Level:  ${inGameId}\nRecruiter: ${recruiter}\n\`\`\``,
      footer: config.footerText,
      timestamp: formatUtcStamp(),
    },
  };

  const logMsg: SimMessage = {
    id: nextId('msg'),
    channelId: 'ch-verify-logs',
    authorName: config.botName,
    authorTag: 'BOT',
    timestamp: formatUtcStamp(),
    embed: {
      color: 'royal',
      title: 'INCOMING FACTION VERIFICATION',
      description:
        `\`\`\`ini\n` +
        `[ APPLICANT ]  ${applicant.username}\n` +
        `[ RP NAME   ]  ${rpName}\n` +
        `[ ID / LVL  ]  ${inGameId}\n` +
        `[ RECRUITER ]  ${recruiter}\n` +
        `[ STATUS    ]  PENDING HIGH COMMAND REVIEW\n` +
        `\`\`\``,
      fields: [
        {
          name: 'Auto-Onboarding Actions',
          value: `Nickname set to ${newNick} · Roles: @${config.roles.recruits}, @${config.roles.member}`,
          inline: false,
        },
      ],
      footer: config.footerText,
      timestamp: formatUtcStamp(),
    },
    component: {
      type: 'verify_review',
      applicationId: appId,
      applicantName: applicant.username,
      rpName,
      inGameId,
      recruiter,
      status: 'pending',
    },
  };

  return {
    nextState: {
      ...state,
      members: updatedMembers,
      messages: [...state.messages, confirmMsg, logMsg],
    },
  };
}

export function reviewVerification(
  state: SimState,
  config: BotConfig,
  messageId: string,
  decision: 'approved' | 'denied'
): SimState {
  if (!state.actingAsAdmin) {
    const err: SimMessage = {
      id: nextId('msg'),
      channelId: state.activeChannelId,
      authorName: config.botName,
      authorTag: 'BOT',
      timestamp: formatUtcStamp(),
      ephemeral: true,
      embed: {
        color: 'crimson',
        title: 'ACCESS DENIED',
        description: '```fix\nOnly High Command or Administrators can approve or deny verification applications.\n```',
        footer: config.footerText,
        timestamp: formatUtcStamp(),
      },
    };
    return { ...state, messages: [...state.messages, err] };
  }

  const reviewer = `${config.nicknamePrefix} Viktor Volkov`;
  const messages = state.messages.map((msg) => {
    if (msg.id !== messageId || msg.component?.type !== 'verify_review') return msg;
    const comp = msg.component;
    return {
      ...msg,
      embed: {
        color: (decision === 'approved' ? 'gold' : 'crimson') as EmbedAccentColor,
        title: `VERIFICATION ${decision.toUpperCase()}`,
        description:
          `\`\`\`ini\n` +
          `[ APPLICANT ]  ${comp.applicantName}\n` +
          `[ RP NAME   ]  ${comp.rpName}\n` +
          `[ ID / LVL  ]  ${comp.inGameId}\n` +
          `[ RECRUITER ]  ${comp.recruiter}\n` +
          `[ DECISION  ]  ${decision.toUpperCase()} BY ${reviewer}\n` +
          `\`\`\``,
        footer: config.footerText,
        timestamp: formatUtcStamp(),
      },
      component: {
        ...comp,
        status: decision,
        reviewer,
      },
    };
  });

  return { ...state, messages };
}

export function toggleWarRsvp(
  state: SimState,
  messageId: string,
  status: 'ready' | 'cant_join'
): SimState {
  const actor = state.actingAsAdmin
    ? state.members[0]
    : state.members.find((m) => m.id === state.currentUserId) ?? state.members[state.members.length - 1];
  const actorLabel = actor.nickname;

  const messages = state.messages.map((msg) => {
    if (msg.id !== messageId || msg.component?.type !== 'war_rsvp') return msg;
    const comp = msg.component;
    const nextReady = comp.readyUsers.filter((u) => u !== actorLabel);
    const nextCant = comp.cantJoinUsers.filter((u) => u !== actorLabel);
    if (status === 'ready') {
      nextReady.push(actorLabel);
    } else {
      nextCant.push(actorLabel);
    }
    return {
      ...msg,
      component: {
        ...comp,
        readyUsers: nextReady,
        cantJoinUsers: nextCant,
      },
    };
  });

  return { ...state, messages };
}

export function postWarAnnouncement(
  state: SimState,
  config: BotConfig,
  payload: { eventType: WarEventType; time: string; location: string; notes: string; ping: '@Faction' | '@everyone' }
): SimState {
  if (!state.actingAsAdmin) {
    return appendPermissionError(state, config, '/kurgan war_announce requires High Command clearance.');
  }
  const msg: SimMessage = {
    id: nextId('msg'),
    channelId: state.activeChannelId,
    authorName: config.botName,
    authorTag: 'BOT',
    timestamp: formatUtcStamp(),
    content: payload.ping === '@everyone' ? '@everyone' : `@${config.roles.faction}`,
    embed: {
      color: 'crimson',
      title: `WAR OPERATION ALERT — ${payload.eventType.toUpperCase()}`,
      description: '```fix\nPRIORITY DEPLOYMENT ISSUED BY HIGH COMMAND\n```',
      fields: [
        { name: 'Operation Type', value: payload.eventType, inline: true },
        { name: 'Deployment Time', value: payload.time, inline: true },
        { name: 'Rally Location', value: payload.location, inline: true },
        { name: 'Tactical Briefing', value: `\`\`\`yaml\n${payload.notes}\n\`\`\``, inline: false },
      ],
      footer: config.footerText,
      timestamp: formatUtcStamp(),
    },
    component: {
      type: 'war_rsvp',
      warId: nextId('war'),
      eventType: payload.eventType,
      time: payload.time,
      location: payload.location,
      notes: payload.notes,
      readyUsers: [],
      cantJoinUsers: [],
    },
  };
  return { ...state, messages: [...state.messages, msg] };
}

export function applyStrike(
  state: SimState,
  config: BotConfig,
  targetMemberId: string,
  action: 'Add' | 'Remove',
  reason: string
): SimState {
  if (!state.actingAsAdmin) {
    return appendPermissionError(state, config, '/kurgan strike requires High Command clearance.');
  }
  const target = state.members.find((m) => m.id === targetMemberId);
  if (!target) return state;

  const newStrikes = action === 'Add' ? target.strikes + 1 : Math.max(0, target.strikes - 1);
  const updatedMembers = state.members.map((m) =>
    m.id === target.id ? { ...m, strikes: newStrikes } : m
  );

  const caseId = state.nextCaseId;
  const strikeMsg: SimMessage = {
    id: nextId('msg'),
    channelId: state.activeChannelId,
    authorName: config.botName,
    authorTag: 'BOT',
    timestamp: formatUtcStamp(),
    embed: {
      color: action === 'Add' ? 'crimson' : 'royal',
      title: `FACTION STRIKE ${action === 'Add' ? 'ISSUED' : 'REMOVED'}`,
      description:
        `\`\`\`ini\n` +
        `[ OPERATIVE ]  ${target.nickname}\n` +
        `[ ACTION    ]  ${action.toUpperCase()} STRIKE\n` +
        `[ TOTAL     ]  ${newStrikes} / ${config.strikeAlertThreshold}\n` +
        `[ REASON    ]  ${reason}\n` +
        `\`\`\``,
      footer: config.footerText,
      timestamp: formatUtcStamp(),
    },
  };

  const modLogMsg: SimMessage = {
    id: nextId('msg'),
    channelId: 'ch-mod-logs',
    authorName: config.botName,
    authorTag: 'BOT',
    timestamp: formatUtcStamp(),
    embed: {
      color: 'crimson',
      title: `MODERATION CASE #${String(caseId).padStart(4, '0')} — FACTION STRIKE (${action.toUpperCase()})`,
      description:
        `\`\`\`ini\n` +
        `[ CASE ID   ]  #${String(caseId).padStart(4, '0')}\n` +
        `[ MODERATOR ]  ${state.members[0].nickname}\n` +
        `[ TARGET    ]  ${target.nickname}\n` +
        `[ REASON    ]  ${reason}\n` +
        `[ STRIKES   ]  ${newStrikes} / ${config.strikeAlertThreshold}\n` +
        `\`\`\``,
      footer: config.footerText,
      timestamp: formatUtcStamp(),
    },
  };

  const extraMessages: SimMessage[] = [strikeMsg, modLogMsg];

  if (action === 'Add' && newStrikes >= config.strikeAlertThreshold) {
    const escalation: SimMessage = {
      id: nextId('msg'),
      channelId: state.activeChannelId,
      authorName: config.botName,
      authorTag: 'BOT',
      timestamp: formatUtcStamp(),
      content: `@${config.roles.highCommand}`,
      embed: {
        color: 'crimson',
        title: `HIGH COMMAND ESCALATION — ${config.strikeAlertThreshold} STRIKE LIMIT REACHED`,
        description:
          `**${target.nickname}** has reached **${newStrikes} active strikes**.\n` +
          '```fix\nIMMEDIATE DISCIPLINARY REVIEW / BLOOD-OUT RECOMMENDED\n```',
        footer: config.footerText,
        timestamp: formatUtcStamp(),
      },
    };
    extraMessages.push(escalation);
  }

  return {
    ...state,
    members: updatedMembers,
    messages: [...state.messages, ...extraMessages],
    nextCaseId: caseId + 1,
    modCases: [
      ...state.modCases,
      {
        caseId,
        action: `Strike (${action})`,
        moderator: state.members[0].nickname,
        target: target.nickname,
        reason,
        timestamp: formatUtcStamp(),
      },
    ],
  };
}

export function changeMemberRank(
  state: SimState,
  config: BotConfig,
  targetMemberId: string,
  direction: 'promote' | 'demote',
  reason: string
): SimState {
  if (!state.actingAsAdmin) {
    return appendPermissionError(state, config, `/kurgan ${direction} requires High Command clearance.`);
  }
  const target = state.members.find((m) => m.id === targetMemberId);
  if (!target) return state;

  const currentIdx = RANK_HIERARCHY.indexOf(target.rank);
  const newIdx = direction === 'promote' ? currentIdx - 1 : currentIdx + 1;
  if (newIdx < 0 || newIdx >= RANK_HIERARCHY.length) {
    return appendPermissionError(
      state,
      config,
      `${target.nickname} is already at the ${direction === 'promote' ? 'highest' : 'lowest'} hierarchy tier.`
    );
  }

  const newRank: RankName = RANK_HIERARCHY[newIdx];
  const updatedMembers = state.members.map((m) =>
    m.id === target.id ? { ...m, rank: newRank } : m
  );

  const embedMsg = (channelId: string): SimMessage => ({
    id: nextId('msg'),
    channelId,
    authorName: config.botName,
    authorTag: 'BOT',
    timestamp: formatUtcStamp(),
    embed: {
      color: direction === 'promote' ? 'gold' : 'crimson',
      title: `OPERATIVE ${direction === 'promote' ? 'PROMOTED' : 'DEMOTED'}`,
      description:
        `\`\`\`ini\n` +
        `[ OPERATIVE ]  ${target.nickname}\n` +
        `[ PREVIOUS  ]  ${target.rank}\n` +
        `[ NEW RANK  ]  ${newRank}\n` +
        `[ REASON    ]  ${reason}\n` +
        `\`\`\``,
      footer: config.footerText,
      timestamp: formatUtcStamp(),
    },
  });

  return {
    ...state,
    members: updatedMembers,
    messages: [...state.messages, embedMsg(state.activeChannelId), embedMsg('ch-rank-logs')],
  };
}

export function postRoster(state: SimState, config: BotConfig): SimState {
  const fields = RANK_HIERARCHY.map((rank) => {
    const membersInRank = state.members.filter((m) => m.rank === rank);
    return {
      name: `${rank} (${membersInRank.length})`,
      value: membersInRank.length > 0 ? membersInRank.map((m) => `• ${m.nickname}`).join('\n') : 'No active personnel',
      inline: false,
    };
  });

  const msg: SimMessage = {
    id: nextId('msg'),
    channelId: state.activeChannelId,
    authorName: config.botName,
    authorTag: 'BOT',
    timestamp: formatUtcStamp(),
    embed: {
      color: 'gold',
      title: 'KURGAN 06 — ACTIVE FACTION ROSTER',
      description: '```fix\nOFFICIAL CHAIN OF COMMAND • KURGAN 06\n```',
      fields: [
        ...fields,
        {
          name: 'Faction Headcount',
          value: `\`\`\`ini\n[ TOTAL ACTIVE OPERATIVES ]  ${state.members.length}\n\`\`\``,
          inline: false,
        },
      ],
      footer: config.footerText,
      timestamp: formatUtcStamp(),
    },
  };

  return { ...state, messages: [...state.messages, msg] };
}

export function openTicket(state: SimState, config: BotConfig, category: TicketCategory): SimState {
  const actor = state.actingAsAdmin
    ? state.members[0]
    : state.members.find((m) => m.id === state.currentUserId) ?? state.members[state.members.length - 1];
  const channelName = `ticket-${actor.username.toLowerCase().replace(/[^a-z0-9-]/g, '')}`;
  const existing = state.channels.find((c) => c.name === channelName);
  if (existing) {
    return { ...state, activeChannelId: existing.id };
  }

  const newChannelId = nextId('ch-ticket');
  const newChannel = {
    id: newChannelId,
    name: channelName,
    category: 'Tickets' as const,
    locked: false,
    isTicket: true,
    ticketCategory: category,
    openedBy: actor.nickname,
  };

  const welcomeMsg: SimMessage = {
    id: nextId('msg'),
    channelId: newChannelId,
    authorName: config.botName,
    authorTag: 'BOT',
    timestamp: formatUtcStamp(),
    content: `@${actor.username} @${config.roles.highCommand}`,
    embed: {
      color: 'royal',
      title: `KURGAN 06 SUPPORT — ${category.toUpperCase()}`,
      description:
        `Private channel created. Visible only to **${actor.nickname}** and **@${config.roles.highCommand}**.\n` +
        `\`\`\`ini\n[ DEPARTMENT ]  ${category}\n[ OPENED BY  ]  ${actor.nickname}\n\`\`\``,
      footer: config.footerText,
      timestamp: formatUtcStamp(),
    },
    component: {
      type: 'ticket_close',
      ticketChannelId: newChannelId,
      category,
      openedBy: actor.nickname,
      closed: false,
    },
  };

  return {
    ...state,
    activeChannelId: newChannelId,
    channels: [...state.channels, newChannel],
    messages: [...state.messages, welcomeMsg],
  };
}

export function closeTicketChannel(state: SimState, config: BotConfig, ticketChannelId: string): SimState {
  const ticketCh = state.channels.find((c) => c.id === ticketChannelId);
  if (!ticketCh) return state;

  const channelMessages = state.messages.filter((m) => m.channelId === ticketChannelId);
  const transcriptLines = [
    `=== ${config.botName} — TICKET TRANSCRIPT ===`,
    `Channel: #${ticketCh.name}`,
    `Department: ${ticketCh.ticketCategory ?? 'Support'}`,
    `Closed By: ${state.actingAsAdmin ? state.members[0].nickname : ticketCh.openedBy ?? 'User'}`,
    `Timestamp: ${formatUtcStamp()}`,
    '========================================================',
    ...channelMessages.map((m) => `[${m.timestamp}] ${m.authorName}: ${m.content ?? m.embed?.title ?? ''}`),
  ];

  const transcript = {
    id: nextId('tr'),
    channelName: ticketCh.name,
    category: ticketCh.ticketCategory ?? ('General Support' as TicketCategory),
    closedBy: state.actingAsAdmin ? state.members[0].nickname : ticketCh.openedBy ?? 'User',
    timestamp: formatUtcStamp(),
    content: transcriptLines.join('\n'),
  };

  const archiveLog: SimMessage = {
    id: nextId('msg'),
    channelId: 'ch-mod-logs',
    authorName: config.botName,
    authorTag: 'BOT',
    timestamp: formatUtcStamp(),
    embed: {
      color: 'royal',
      title: 'TICKET CLOSED & TRANSCRIPT ARCHIVED',
      description:
        `\`\`\`yaml\nChannel:    #${ticketCh.name}\nDepartment: ${transcript.category}\nClosed By:  ${transcript.closedBy}\nTranscript: ${transcript.channelName}.txt (${transcriptLines.length} lines)\n\`\`\``,
      footer: config.footerText,
      timestamp: formatUtcStamp(),
    },
  };

  return {
    ...state,
    activeChannelId: 'ch-mod-logs',
    channels: state.channels.filter((c) => c.id !== ticketChannelId),
    messages: [...state.messages.filter((m) => m.channelId !== ticketChannelId), archiveLog],
    transcripts: [transcript, ...state.transcripts],
  };
}

export function runModAction(
  state: SimState,
  config: BotConfig,
  action: 'Kick' | 'Ban' | 'Unban' | 'Timeout' | 'Clear' | 'Lock' | 'Unlock',
  targetLabel: string,
  reason: string
): SimState {
  if (!state.actingAsAdmin) {
    return appendPermissionError(state, config, `/mod ${action.toLowerCase()} requires moderation permissions.`);
  }
  const caseId = state.nextCaseId;
  let channels = state.channels;
  if (action === 'Lock' || action === 'Unlock') {
    channels = state.channels.map((c) =>
      c.id === state.activeChannelId ? { ...c, locked: action === 'Lock' } : c
    );
  }

  const reply: SimMessage = {
    id: nextId('msg'),
    channelId: state.activeChannelId,
    authorName: config.botName,
    authorTag: 'BOT',
    timestamp: formatUtcStamp(),
    embed: {
      color: action === 'Unlock' || action === 'Unban' ? 'royal' : 'crimson',
      title: `MODERATION ACTION: ${action.toUpperCase()} — CASE #${String(caseId).padStart(4, '0')}`,
      description:
        `\`\`\`ini\n` +
        `[ CASE ID   ]  #${String(caseId).padStart(4, '0')}\n` +
        `[ MODERATOR ]  ${state.members[0].nickname}\n` +
        `[ TARGET    ]  ${targetLabel}\n` +
        `[ REASON    ]  ${reason}\n` +
        `\`\`\``,
      footer: config.footerText,
      timestamp: formatUtcStamp(),
    },
  };

  const logEntry: SimMessage = { ...reply, id: nextId('msg'), channelId: 'ch-mod-logs' };

  return {
    ...state,
    channels,
    nextCaseId: caseId + 1,
    messages: [...state.messages, reply, logEntry],
    modCases: [
      ...state.modCases,
      {
        caseId,
        action,
        moderator: state.members[0].nickname,
        target: targetLabel,
        reason,
        timestamp: formatUtcStamp(),
      },
    ],
  };
}

export function sendSimulatedUserChat(
  state: SimState,
  config: BotConfig,
  content: string
): SimState {
  const trimmed = content.trim();
  if (!trimmed) return state;

  const currentChannel = state.channels.find((c) => c.id === state.activeChannelId);
  if (currentChannel?.locked && !state.actingAsAdmin) {
    return appendPermissionError(state, config, `#${currentChannel.name} is locked by moderation.`);
  }

  const sender = state.actingAsAdmin
    ? state.members[0]
    : state.members.find((m) => m.id === state.currentUserId) ?? state.members[state.members.length - 1];

  // Anti-Invite check for non-admins
  if (config.antiInviteEnabled && !state.actingAsAdmin && containsDiscordInvite(trimmed)) {
    const caseId = state.nextCaseId;
    const warningMsg: SimMessage = {
      id: nextId('msg'),
      channelId: state.activeChannelId,
      authorName: config.botName,
      authorTag: 'BOT',
      timestamp: formatUtcStamp(),
      embed: {
        color: 'crimson',
        title: 'UNAUTHORIZED INVITE REMOVED',
        description: `**${sender.nickname}**, posting unauthorized Discord invite links is blocked by KURGAN 06 Auto-Mod.`,
        footer: config.footerText,
        timestamp: formatUtcStamp(),
      },
    };
    const logMsg: SimMessage = {
      id: nextId('msg'),
      channelId: 'ch-mod-logs',
      authorName: config.botName,
      authorTag: 'BOT',
      timestamp: formatUtcStamp(),
      embed: {
        color: 'crimson',
        title: `MODERATION CASE #${String(caseId).padStart(4, '0')} — AUTO-MOD (ANTI-INVITE)`,
        description:
          `\`\`\`ini\n` +
          `[ CASE ID   ]  #${String(caseId).padStart(4, '0')}\n` +
          `[ MODERATOR ]  ${config.botName}\n` +
          `[ TARGET    ]  ${sender.nickname}\n` +
          `[ REASON    ]  Deleted unauthorized invite link in #${currentChannel?.name ?? 'channel'}\n` +
          `\`\`\``,
        footer: config.footerText,
        timestamp: formatUtcStamp(),
      },
    };
    return {
      ...state,
      nextCaseId: caseId + 1,
      messages: [...state.messages, warningMsg, logMsg],
      modCases: [
        ...state.modCases,
        {
          caseId,
          action: 'Auto-Mod (Anti-Invite)',
          moderator: config.botName,
          target: sender.nickname,
          reason: `Unauthorized invite in #${currentChannel?.name ?? 'channel'}`,
          timestamp: formatUtcStamp(),
        },
      ],
    };
  }

  // Normal message + passive XP gain
  const gain = Math.round((config.xpMin + config.xpMax) / 2);
  let nextXp = sender.xp + gain;
  let nextLevel = sender.level;
  let leveledUp = false;
  while (nextXp >= xpRequiredForLevel(nextLevel)) {
    nextXp -= xpRequiredForLevel(nextLevel);
    nextLevel += 1;
    leveledUp = true;
  }

  const updatedMembers = state.members.map((m) =>
    m.id === sender.id ? { ...m, xp: nextXp, level: nextLevel } : m
  );

  const userMsg: SimMessage = {
    id: nextId('msg'),
    channelId: state.activeChannelId,
    authorName: sender.nickname,
    authorTag: state.actingAsAdmin ? 'HIGH COMMAND' : 'MEMBER',
    timestamp: formatUtcStamp(),
    content: trimmed,
  };

  const nextMsgs = [...state.messages, userMsg];
  if (leveledUp) {
    nextMsgs.push({
      id: nextId('msg'),
      channelId: state.activeChannelId,
      authorName: config.botName,
      authorTag: 'BOT',
      timestamp: formatUtcStamp(),
      embed: {
        color: 'gold',
        title: 'ACTIVITY LEVEL UP',
        description: `**${sender.nickname}** advanced to **Level ${nextLevel}** in KURGAN 06!`,
        footer: config.footerText,
        timestamp: formatUtcStamp(),
      },
    });
  }

  return { ...state, members: updatedMembers, messages: nextMsgs };
}

export function postUtilityCommand(
  state: SimState,
  config: BotConfig,
  command: 'rank' | 'leaderboard' | 'serverinfo' | 'botinfo'
): SimState {
  const actor = state.actingAsAdmin
    ? state.members[0]
    : state.members.find((m) => m.id === state.currentUserId) ?? state.members[state.members.length - 1];

  let embedMsg: SimMessage;

  if (command === 'rank') {
    const needed = xpRequiredForLevel(actor.level);
    const bar = renderXpBar(actor.xp, needed);
    embedMsg = {
      id: nextId('msg'),
      channelId: state.activeChannelId,
      authorName: config.botName,
      authorTag: 'BOT',
      timestamp: formatUtcStamp(),
      embed: {
        color: 'gold',
        title: `OPERATIVE PROFILE — ${actor.nickname}`,
        description:
          `\`\`\`ini\n[ FACTION RANK ]  ${actor.rank}\n[ LEVEL        ]  ${actor.level}\n[ XP PROGRESS  ]  ${actor.xp} / ${needed} XP\n\`\`\`\n` +
          `Progress: ${bar}`,
        footer: config.footerText,
        timestamp: formatUtcStamp(),
      },
    };
  } else if (command === 'leaderboard') {
    const sorted = [...state.members].sort((a, b) => b.level - a.level || b.xp - a.xp);
    const lines = sorted.map(
      (m, i) => `${String(i + 1).padStart(2, '0')}. ${m.nickname.padEnd(22)} | LVL ${String(m.level).padEnd(2)} | ${m.xp} XP`
    );
    embedMsg = {
      id: nextId('msg'),
      channelId: state.activeChannelId,
      authorName: config.botName,
      authorTag: 'BOT',
      timestamp: formatUtcStamp(),
      embed: {
        color: 'gold',
        title: 'KURGAN 06 — TOP 10 ACTIVITY LEADERBOARD',
        description: `\`\`\`fix\n${lines.join('\n')}\n\`\`\``,
        footer: config.footerText,
        timestamp: formatUtcStamp(),
      },
    };
  } else if (command === 'serverinfo') {
    embedMsg = {
      id: nextId('msg'),
      channelId: state.activeChannelId,
      authorName: config.botName,
      authorTag: 'BOT',
      timestamp: formatUtcStamp(),
      embed: {
        color: 'royal',
        title: 'SERVER DOSSIER — KURGAN 06 OFFICIAL',
        description:
          `\`\`\`yaml\nBot Mode:   Public Bot (Multi-Server Global Sync)\nMembers:    ${state.members.length} Active Operatives\nChannels:   ${state.channels.length} Text Channels\nRoles:      ${RANK_HIERARCHY.length + 2} Configured Faction Roles\n\`\`\``,
        footer: config.footerText,
        timestamp: formatUtcStamp(),
      },
    };
  } else {
    embedMsg = {
      id: nextId('msg'),
      channelId: state.activeChannelId,
      authorName: config.botName,
      authorTag: 'BOT',
      timestamp: formatUtcStamp(),
      embed: {
        color: 'royal',
        title: config.botName,
        description:
          `\`\`\`ini\n[ MODE       ]  Public Bot (Global Slash Sync — No Guild ID)\n[ KEEP-ALIVE ]  ${config.keepAliveEnabled ? `HTTP Health Server on :${config.keepAlivePort}` : 'Disabled'}\n[ FRAMEWORK  ]  discord.py v2.4+ (app_commands + discord.ui)\n[ STORAGE    ]  SQLite (aiosqlite: ${config.databasePath})\n[ VIEWS      ]  5 Persistent Views Registered in setup_hook()\n\`\`\``,
        footer: config.footerText,
        timestamp: formatUtcStamp(),
      },
    };
  }

  return { ...state, messages: [...state.messages, embedMsg] };
}

export function postCustomEmbed(
  state: SimState,
  config: BotConfig,
  payload: { title: string; message: string; color: EmbedAccentColor }
): SimState {
  if (!state.actingAsAdmin) {
    return appendPermissionError(state, config, '/embed requires High Command or Administrator permissions.');
  }
  const msg: SimMessage = {
    id: nextId('msg'),
    channelId: state.activeChannelId,
    authorName: config.botName,
    authorTag: 'BOT',
    timestamp: formatUtcStamp(),
    embed: {
      color: payload.color,
      title: payload.title.trim() || 'KURGAN 06 ANNOUNCEMENT',
      description: payload.message.trim() || 'Official broadcast from High Command.',
      footer: config.footerText,
      timestamp: formatUtcStamp(),
    },
  };
  return { ...state, messages: [...state.messages, msg] };
}

function appendPermissionError(state: SimState, config: BotConfig, reason: string): SimState {
  const err: SimMessage = {
    id: nextId('msg'),
    channelId: state.activeChannelId,
    authorName: config.botName,
    authorTag: 'BOT',
    timestamp: formatUtcStamp(),
    ephemeral: true,
    embed: {
      color: 'crimson',
      title: 'COMMAND ERROR',
      description: `\`\`\`fix\n${reason}\n\`\`\``,
      footer: config.footerText,
      timestamp: formatUtcStamp(),
    },
  };
  return { ...state, messages: [...state.messages, err] };
}
