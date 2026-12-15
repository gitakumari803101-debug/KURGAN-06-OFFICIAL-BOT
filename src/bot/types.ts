export type RankName =
  | 'Leader'
  | 'Deputy'
  | 'High Command'
  | 'Captains'
  | 'Soldiers'
  | 'Recruits';

export const RANK_HIERARCHY: RankName[] = [
  'Leader',
  'Deputy',
  'High Command',
  'Captains',
  'Soldiers',
  'Recruits',
];

export type WarEventType = 'Convoy' | 'Graffiti War' | 'Turf' | 'Meeting';

export type TicketCategory =
  | 'Join Kurgan 06'
  | 'Diplomacy / Alliance'
  | 'Report a Member'
  | 'General Support';

export type EmbedAccentColor = 'crimson' | 'royal' | 'gold';

export interface BotConfig {
  botName: string;
  footerText: string;
  commandPrefix: string;
  nicknamePrefix: string;
  publicBotGlobalSync: boolean;
  keepAliveEnabled: boolean;
  keepAlivePort: number;
  databasePath: string;
  strikeAlertThreshold: number;
  xpCooldownSeconds: number;
  xpMin: number;
  xpMax: number;
  antiInviteEnabled: boolean;
  antiSpamEnabled: boolean;
  channels: {
    verificationLogs: string;
    rankLogs: string;
    modLogs: string;
    ticketLogs: string;
    ticketCategory: string;
  };
  roles: {
    leader: string;
    deputy: string;
    highCommand: string;
    captains: string;
    soldiers: string;
    recruits: string;
    member: string;
    faction: string;
  };
  milestones: Array<{ level: number; roleName: string }>;
}

export const DEFAULT_BOT_CONFIG: BotConfig = {
  botName: 'KURGAN 06 | OFFICIAL BOT',
  footerText: 'KURGAN 06 • Official Faction System',
  commandPrefix: '!',
  nicknamePrefix: '[K06]',
  publicBotGlobalSync: true,
  keepAliveEnabled: true,
  keepAlivePort: 8080,
  databasePath: 'kurgan06.db',
  strikeAlertThreshold: 3,
  xpCooldownSeconds: 60,
  xpMin: 15,
  xpMax: 25,
  antiInviteEnabled: true,
  antiSpamEnabled: true,
  channels: {
    verificationLogs: 'verification-logs',
    rankLogs: 'rank-logs',
    modLogs: 'mod-logs',
    ticketLogs: 'ticket-logs',
    ticketCategory: 'Support Tickets',
  },
  roles: {
    leader: 'Leader',
    deputy: 'Deputy',
    highCommand: 'High Command',
    captains: 'Captains',
    soldiers: 'Soldiers',
    recruits: 'Recruits',
    member: 'Member',
    faction: 'Faction',
  },
  milestones: [
    { level: 5, roleName: 'Active Enforcer' },
    { level: 10, roleName: 'Veteran Operative' },
    { level: 20, roleName: 'Kurgan Elite' },
  ],
};

export interface SimMember {
  id: string;
  username: string;
  nickname: string;
  rank: RankName;
  strikes: number;
  xp: number;
  level: number;
  isAdmin: boolean;
  verified: boolean;
  timedOutUntil?: string;
}

export interface EmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

export interface SimEmbed {
  color: EmbedAccentColor;
  title: string;
  description?: string;
  fields?: EmbedField[];
  footer: string;
  timestamp: string;
}

export type SimInteractiveComponent =
  | { type: 'verify_panel' }
  | {
      type: 'verify_review';
      applicationId: string;
      applicantName: string;
      rpName: string;
      inGameId: string;
      recruiter: string;
      status: 'pending' | 'approved' | 'denied';
      reviewer?: string;
    }
  | {
      type: 'war_rsvp';
      warId: string;
      eventType: WarEventType;
      time: string;
      location: string;
      notes: string;
      readyUsers: string[];
      cantJoinUsers: string[];
    }
  | { type: 'ticket_panel' }
  | {
      type: 'ticket_close';
      ticketChannelId: string;
      category: TicketCategory;
      openedBy: string;
      closed: boolean;
    };

export interface SimMessage {
  id: string;
  channelId: string;
  authorName: string;
  authorTag: 'BOT' | 'HIGH COMMAND' | 'MEMBER';
  timestamp: string;
  content?: string;
  embed?: SimEmbed;
  component?: SimInteractiveComponent;
  ephemeral?: boolean;
}

export interface SimChannel {
  id: string;
  name: string;
  category: 'Operations' | 'Logs' | 'Tickets';
  locked: boolean;
  isTicket?: boolean;
  ticketCategory?: TicketCategory;
  openedBy?: string;
}

export interface SimModCase {
  caseId: number;
  action: string;
  moderator: string;
  target: string;
  reason: string;
  timestamp: string;
}

export interface SimTranscript {
  id: string;
  channelName: string;
  category: TicketCategory;
  closedBy: string;
  timestamp: string;
  content: string;
}

export interface SimState {
  activeChannelId: string;
  actingAsAdmin: boolean;
  currentUserId: string;
  channels: SimChannel[];
  members: SimMember[];
  messages: SimMessage[];
  modCases: SimModCase[];
  transcripts: SimTranscript[];
  nextCaseId: number;
}
