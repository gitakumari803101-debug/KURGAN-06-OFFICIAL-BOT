import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_BOT_CONFIG } from './types';
import {
  generateEnvTemplate,
  generateModularPackage,
  generateRequirementsTxt,
  generateSingleFileMainPy,
} from './pythonGenerator';
import {
  applyStrike,
  changeMemberRank,
  closeTicketChannel,
  containsDiscordInvite,
  createInitialSimState,
  openTicket,
  postUtilityCommand,
  renderXpBar,
  reviewVerification,
  sendSimulatedUserChat,
  submitVerificationModal,
  toggleWarRsvp,
  xpRequiredForLevel,
} from './simulatorEngine';

test('generated main.py contains all required KURGAN 06 modules, commands, and persistent views', () => {
  const code = generateSingleFileMainPy(DEFAULT_BOT_CONFIG);

  // Palette & identity
  assert.match(code, /KURGAN 06 \| OFFICIAL BOT/);
  assert.match(code, /KURGAN 06 • Official Faction System/);
  assert.match(code, /0xDC143C/);
  assert.match(code, /0x1E90FF/);
  assert.match(code, /0xFFD700/);

  // Persistence & lifecycle
  assert.match(code, /import aiosqlite/);
  assert.match(code, /from dotenv import load_dotenv/);
  assert.match(code, /async def setup_hook/);
  assert.match(code, /self\.add_view\(VerificationPanelView\(self\)\)/);
  assert.match(code, /self\.add_view\(VerificationReviewView\(self\)\)/);
  assert.match(code, /self\.add_view\(WarRSVPView\(self\)\)/);
  assert.match(code, /self\.add_view\(TicketPanelView\(self\)\)/);
  assert.match(code, /self\.add_view\(TicketCloseView\(self\)\)/);
  assert.match(code, /@bot\.tree\.error/);

  // Required commands across all 5 modules
  const requiredSnippets = [
    'name="setup_channels"',
    'name="setup_verify"',
    'name="roster"',
    'name="war_announce"',
    'name="strike"',
    'name="promote"',
    'name="demote"',
    'name="setup_tickets"',
    'name="kick"',
    'name="ban"',
    'name="unban"',
    'name="timeout"',
    'name="clear"',
    'name="lock"',
    'name="unlock"',
    'name="rank"',
    'name="leaderboard"',
    'name="serverinfo"',
    'name="botinfo"',
    'name="embed"',
  ];
  for (const snippet of requiredSnippets) {
    assert.ok(code.includes(snippet), `Expected main.py to include ${snippet}`);
  }

  // Public Bot global sync (no GUILD_ID env var required) & 24/7 keep-alive health server
  assert.doesNotMatch(code, /os\.getenv\("GUILD_ID"/);
  assert.match(code, /await self\.tree\.sync\(\)/);
  assert.match(code, /async def start_keep_alive_server/);
  assert.match(code, /guild_case_num/);
});

test('custom bot configuration propagates into generated Python, .env, Dockerfile, and Procfile', () => {
  const custom = {
    ...DEFAULT_BOT_CONFIG,
    nicknamePrefix: '[K6-OPS]',
    keepAlivePort: 9090,
    strikeAlertThreshold: 4,
  };
  const code = generateSingleFileMainPy(custom);
  const env = generateEnvTemplate(custom);
  const req = generateRequirementsTxt();
  const pkg = generateModularPackage(custom);

  assert.match(code, /NICKNAME_PREFIX: str = "\[K6-OPS\]"/);
  assert.match(code, /STRIKE_ALERT_THRESHOLD: int = 4/);
  assert.match(code, /os\.getenv\("PORT", "9090"\)/);
  assert.doesNotMatch(env, /^GUILD_ID=/m);
  assert.match(env, /PORT="9090"/);
  assert.match(req, /discord\.py>=2\.4\.0/);
  assert.match(req, /aiosqlite>=0\.20\.0/);
  assert.match(req, /python-dotenv>=1\.0\.1/);
  assert.equal(pkg.length, 6);
  assert.ok(pkg.some((f) => f.path === 'Dockerfile'));
  assert.ok(pkg.some((f) => f.path === 'Procfile'));
});

test('verification flow updates nickname, logs to #verification-logs, and handles High Command approval', () => {
  const initial = createInitialSimState(DEFAULT_BOT_CONFIG);

  // Validation rejects empty fields
  const bad = submitVerificationModal(initial, DEFAULT_BOT_CONFIG, {
    rpName: '',
    inGameId: '42',
    recruiter: 'Dmitri',
  });
  assert.ok(bad.error);

  // Valid submission
  const { nextState, error } = submitVerificationModal(initial, DEFAULT_BOT_CONFIG, {
    rpName: 'Sasha Orlov',
    inGameId: 'ID #7701 | Level 29',
    recruiter: '[K06] Dmitri Sokol',
  });
  assert.equal(error, undefined);

  const applicant = nextState.members.find((m) => m.id === initial.currentUserId);
  assert.equal(applicant?.nickname, '[K06] Sasha Orlov');

  const logMsg = nextState.messages.find(
    (m) => m.channelId === 'ch-verify-logs' && m.component?.type === 'verify_review'
  );
  assert.ok(logMsg, 'Expected verification log entry in #verification-logs');

  const approvedState = reviewVerification(nextState, DEFAULT_BOT_CONFIG, logMsg.id, 'approved');
  const reviewed = approvedState.messages.find((m) => m.id === logMsg.id);
  assert.equal(reviewed?.component?.type === 'verify_review' && reviewed.component.status, 'approved');
});

test('war RSVP, 3-strike High Command escalation, and promote/demote work accurately', () => {
  let state = createInitialSimState(DEFAULT_BOT_CONFIG);

  // RSVP toggle
  state = toggleWarRsvp(state, 'msg-init-war', 'cant_join');
  const warMsg = state.messages.find((m) => m.id === 'msg-init-war');
  assert.ok(warMsg?.component?.type === 'war_rsvp');
  assert.ok(warMsg.component.cantJoinUsers.includes('[K06] Viktor Volkov'));

  // Strike reaching 3 triggers High Command escalation (Roman starts at 2 strikes)
  state = applyStrike(state, DEFAULT_BOT_CONFIG, 'u-captain', 'Add', 'Missed briefing');
  const captain = state.members.find((m) => m.id === 'u-captain');
  assert.equal(captain?.strikes, 3);
  const escalation = state.messages.find((m) =>
    m.embed?.title.includes('HIGH COMMAND ESCALATION')
  );
  assert.ok(escalation, 'Expected High Command escalation embed at 3 strikes');

  // Promote Soldier -> Captains and log to #rank-logs
  state = changeMemberRank(state, DEFAULT_BOT_CONFIG, 'u-soldier', 'promote', 'Field leadership');
  const soldier = state.members.find((m) => m.id === 'u-soldier');
  assert.equal(soldier?.rank, 'Captains');
  const rankLog = state.messages.find((m) => m.channelId === 'ch-rank-logs');
  assert.ok(rankLog, 'Expected rank change log in #rank-logs');
});

test('ticket lifecycle saves transcript and anti-invite filter blocks non-admin links', () => {
  let state = createInitialSimState(DEFAULT_BOT_CONFIG);

  // Open & close ticket
  state = openTicket(state, DEFAULT_BOT_CONFIG, 'Diplomacy / Alliance');
  const ticketCh = state.channels.find((c) => c.isTicket);
  assert.ok(ticketCh, 'Expected private ticket channel');

  state = closeTicketChannel(state, DEFAULT_BOT_CONFIG, ticketCh.id);
  assert.equal(state.channels.some((c) => c.id === ticketCh.id), false);
  assert.equal(state.transcripts.length, 1);
  assert.match(state.transcripts[0].content, /Diplomacy \/ Alliance/);

  // Anti-invite check
  assert.equal(containsDiscordInvite('join https://discord.gg/rival123 now'), true);
  assert.equal(containsDiscordInvite('meet at East Docks'), false);

  state = { ...state, actingAsAdmin: false, activeChannelId: 'ch-general' };
  const beforeCases = state.modCases.length;
  state = sendSimulatedUserChat(state, DEFAULT_BOT_CONFIG, 'check out discord.gg/spam99');
  assert.equal(state.modCases.length, beforeCases + 1);

  // XP & Rank bar math
  assert.equal(xpRequiredForLevel(0), 100);
  assert.equal(renderXpBar(50, 100, 10), '[█████░░░░░] 50%');
  state = postUtilityCommand(state, DEFAULT_BOT_CONFIG, 'rank');
  assert.ok(state.messages.some((m) => m.embed?.title.startsWith('OPERATIVE PROFILE')));
});
