import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ServerSecurityVault,
  maskSecretTail,
  sanitizeSecretFromText,
  validateDiscordTokenFormat,
} from './auth.ts';

const SAMPLE_SEG_A = 'syntheticUnitTestSegmentA01';
const SAMPLE_VALID_TOKEN = [
  SAMPLE_SEG_A,
  'segTwo',
  'syntheticUnitTestSegmentC00003456',
].join('.');

test('validateDiscordTokenFormat accepts valid 3-segment token and rejects malformed values', () => {
  const ok = validateDiscordTokenFormat(`  ${SAMPLE_VALID_TOKEN}  `);
  assert.equal(ok.ok, true);
  if (ok.ok) assert.equal(ok.token, SAMPLE_VALID_TOKEN);

  assert.equal(validateDiscordTokenFormat('short').ok, false);
  assert.equal(validateDiscordTokenFormat('no-dots-at-all-'.repeat(5)).ok, false);
  assert.equal(
    validateDiscordTokenFormat(`${SAMPLE_VALID_TOKEN.slice(0, 20)} ${SAMPLE_VALID_TOKEN.slice(21)}`)
      .ok,
    false
  );
  assert.equal(validateDiscordTokenFormat(null).ok, false);
});

test('maskSecretTail and sanitizeSecretFromText never leak full secret', () => {
  const masked = maskSecretTail(SAMPLE_VALID_TOKEN);
  assert.equal(masked.endsWith('3456'), true);
  assert.equal(masked.includes(SAMPLE_SEG_A), false);

  const sanitized = sanitizeSecretFromText(
    `Login failed for token ${SAMPLE_VALID_TOKEN} on gateway`,
    SAMPLE_VALID_TOKEN
  );
  assert.equal(sanitized.includes(SAMPLE_VALID_TOKEN), false);
  assert.equal(sanitized.includes('[REDACTED_TOKEN]'), true);
});

test('ServerSecurityVault enforces first-run claim, login, logout, and rate-limiting', () => {
  const prevPass = process.env.ADMIN_PASSCODE;
  const prevTok = process.env.DISCORD_TOKEN;
  delete process.env.ADMIN_PASSCODE;
  delete process.env.DISCORD_TOKEN;

  try {
    const vault = new ServerSecurityVault();
    assert.equal(vault.getAuthMode(), 'unclaimed');

    // Rejects short passcode
    assert.equal(vault.claimAdminPasscode('short').ok, false);

    // First-run claim succeeds and returns a valid Bearer session
    const claimed = vault.claimAdminPasscode('Kurgan06-Admin!');
    assert.equal(claimed.ok, true);
    if (!claimed.ok) return;

    assert.equal(vault.getAuthMode(), 'claimed');
    assert.equal(vault.verifySession(`Bearer ${claimed.sessionToken}`), true);

    // Second claim is rejected
    assert.equal(vault.claimAdminPasscode('AnotherPass123').ok, false);

    // Revoking session invalidates token
    vault.revokeSession(`Bearer ${claimed.sessionToken}`);
    assert.equal(vault.verifySession(`Bearer ${claimed.sessionToken}`), false);

    // Valid login succeeds
    const loginOk = vault.verifyAndLogin('Kurgan06-Admin!', '127.0.0.1');
    assert.equal(loginOk.ok, true);

    // 10 invalid attempts trigger 429 rate limit
    for (let i = 0; i < 10; i++) {
      const bad = vault.verifyAndLogin('wrong-passcode', '10.0.0.5');
      assert.equal(bad.ok, false);
      if (!bad.ok) assert.equal(bad.status, 401);
    }
    const limited = vault.verifyAndLogin('Kurgan06-Admin!', '10.0.0.5');
    assert.equal(limited.ok, false);
    if (!limited.ok) assert.equal(limited.status, 429);
  } finally {
    if (prevPass !== undefined) process.env.ADMIN_PASSCODE = prevPass;
    if (prevTok !== undefined) process.env.DISCORD_TOKEN = prevTok;
  }
});

test('ServerSecurityVault stores runtime Discord token in memory and returns masked status only', () => {
  const prevTok = process.env.DISCORD_TOKEN;
  delete process.env.DISCORD_TOKEN;

  try {
    const vault = new ServerSecurityVault();
    assert.deepEqual(vault.getTokenStatus(), {
      configured: false,
      source: 'none',
      maskedPreview: null,
    });

    const saved = vault.setRuntimeToken(SAMPLE_VALID_TOKEN);
    assert.equal(saved.ok, true);
    if (saved.ok) {
      assert.equal(saved.status.configured, true);
      assert.equal(saved.status.source, 'runtime');
      assert.equal(saved.status.maskedPreview?.endsWith('3456'), true);
      assert.equal(saved.status.maskedPreview?.includes(SAMPLE_SEG_A), false);
    }

    assert.equal(vault.getActiveDiscordToken(), SAMPLE_VALID_TOKEN);

    const cleared = vault.clearRuntimeToken();
    assert.equal(cleared.configured, false);
    assert.equal(cleared.source, 'none');
    assert.equal(vault.getActiveDiscordToken(), null);
  } finally {
    if (prevTok !== undefined) process.env.DISCORD_TOKEN = prevTok;
  }
});
