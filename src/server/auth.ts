import crypto from 'node:crypto';

export interface TokenStatus {
  configured: boolean;
  source: 'env' | 'runtime' | 'none';
  maskedPreview: string | null;
}

export interface AuthStateSummary {
  authMode: 'env' | 'claimed' | 'unclaimed';
  authenticated: boolean;
}

interface SessionRecord {
  createdAt: number;
  expiresAt: number;
}

interface ClaimedHash {
  salt: string;
  hash: string;
}

const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
const RATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
const MAX_ATTEMPTS_PER_WINDOW = 10;

function sha256Buffer(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

export function validateDiscordTokenFormat(raw: unknown): { ok: true; token: string } | { ok: false; error: string } {
  if (typeof raw !== 'string') {
    return { ok: false, error: 'Token must be a string.' };
  }
  const trimmed = raw.trim();
  if (trimmed.length < 50 || trimmed.length > 200) {
    return { ok: false, error: 'Discord bot token length appears invalid (expected 50–200 characters).' };
  }
  if (/\s/.test(trimmed)) {
    return { ok: false, error: 'Discord bot token must not contain spaces or line breaks.' };
  }
  // Discord bot tokens consist of 3 dot-separated base64url-like segments
  const segments = trimmed.split('.');
  if (segments.length !== 3 || segments.some((s) => s.length < 4)) {
    return { ok: false, error: 'Invalid Discord bot token format (expected 3 dot-separated segments).' };
  }
  return { ok: true, token: trimmed };
}

export function maskSecretTail(secret: string): string {
  const tail = secret.slice(-4);
  return `••••••••••••••••${tail}`;
}

export function sanitizeSecretFromText(text: string, secret: string | null): string {
  if (!secret || secret.length < 8) return text;
  return text.split(secret).join('[REDACTED_TOKEN]');
}

export class ServerSecurityVault {
  private claimedAdmin: ClaimedHash | null = null;
  private sessions = new Map<string, SessionRecord>();
  private runtimeDiscordToken: string | null = null;
  private loginAttempts = new Map<string, number[]>();

  private getEnvPasscode(): string | null {
    const val = (process.env.ADMIN_PASSCODE ?? '').trim();
    return val.length > 0 ? val : null;
  }

  private getEnvDiscordToken(): string | null {
    const val = (process.env.DISCORD_TOKEN ?? '').trim();
    return val.length > 0 ? val : null;
  }

  getAuthMode(): 'env' | 'claimed' | 'unclaimed' {
    if (this.getEnvPasscode()) return 'env';
    if (this.claimedAdmin) return 'claimed';
    return 'unclaimed';
  }

  isRateLimited(clientKey: string): boolean {
    const now = Date.now();
    const recent = (this.loginAttempts.get(clientKey) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
    this.loginAttempts.set(clientKey, recent);
    return recent.length >= MAX_ATTEMPTS_PER_WINDOW;
  }

  private recordFailure(clientKey: string): void {
    const now = Date.now();
    const recent = (this.loginAttempts.get(clientKey) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
    recent.push(now);
    this.loginAttempts.set(clientKey, recent);
  }

  claimAdminPasscode(rawPasscode: unknown): { ok: true; sessionToken: string } | { ok: false; error: string } {
    if (this.getAuthMode() !== 'unclaimed') {
      return { ok: false, error: 'Admin passcode is already configured.' };
    }
    if (typeof rawPasscode !== 'string' || rawPasscode.trim().length < 8) {
      return { ok: false, error: 'Admin passcode must be at least 8 characters.' };
    }
    const clean = rawPasscode.trim();
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(clean, salt, 64).toString('hex');
    this.claimedAdmin = { salt, hash };
    return { ok: true, sessionToken: this.issueSession() };
  }

  verifyAndLogin(
    rawPasscode: unknown,
    clientKey: string
  ): { ok: true; sessionToken: string } | { ok: false; error: string; status: number } {
    if (this.isRateLimited(clientKey)) {
      return { ok: false, error: 'Too many failed attempts. Try again in 5 minutes.', status: 429 };
    }
    if (typeof rawPasscode !== 'string' || rawPasscode.trim().length === 0) {
      return { ok: false, error: 'Passcode is required.', status: 400 };
    }
    const candidate = rawPasscode.trim();
    const envPass = this.getEnvPasscode();

    if (envPass) {
      const valid = crypto.timingSafeEqual(sha256Buffer(candidate), sha256Buffer(envPass));
      if (!valid) {
        this.recordFailure(clientKey);
        return { ok: false, error: 'Invalid admin passcode.', status: 401 };
      }
      return { ok: true, sessionToken: this.issueSession() };
    }

    if (!this.claimedAdmin) {
      return { ok: false, error: 'Admin passcode has not been set up yet.', status: 409 };
    }

    const derived = crypto.scryptSync(candidate, this.claimedAdmin.salt, 64);
    const stored = Buffer.from(this.claimedAdmin.hash, 'hex');
    if (derived.length !== stored.length || !crypto.timingSafeEqual(derived, stored)) {
      this.recordFailure(clientKey);
      return { ok: false, error: 'Invalid admin passcode.', status: 401 };
    }
    return { ok: true, sessionToken: this.issueSession() };
  }

  private issueSession(): string {
    const token = crypto.randomBytes(32).toString('hex');
    const now = Date.now();
    this.sessions.set(token, { createdAt: now, expiresAt: now + SESSION_TTL_MS });
    return token;
  }

  verifySession(bearerHeader: string | undefined): boolean {
    if (!bearerHeader || !bearerHeader.startsWith('Bearer ')) return false;
    const token = bearerHeader.slice(7).trim();
    if (!token) return false;
    const record = this.sessions.get(token);
    if (!record) return false;
    if (Date.now() > record.expiresAt) {
      this.sessions.delete(token);
      return false;
    }
    return true;
  }

  revokeSession(bearerHeader: string | undefined): void {
    if (!bearerHeader || !bearerHeader.startsWith('Bearer ')) return;
    const token = bearerHeader.slice(7).trim();
    if (token) this.sessions.delete(token);
  }

  setRuntimeToken(rawToken: unknown): { ok: true; status: TokenStatus } | { ok: false; error: string } {
    const validated = validateDiscordTokenFormat(rawToken);
    if (!validated.ok) return validated;
    this.runtimeDiscordToken = validated.token;
    return { ok: true, status: this.getTokenStatus() };
  }

  clearRuntimeToken(): TokenStatus {
    this.runtimeDiscordToken = null;
    return this.getTokenStatus();
  }

  getActiveDiscordToken(): string | null {
    return this.runtimeDiscordToken ?? this.getEnvDiscordToken();
  }

  getTokenStatus(): TokenStatus {
    if (this.runtimeDiscordToken) {
      return {
        configured: true,
        source: 'runtime',
        maskedPreview: maskSecretTail(this.runtimeDiscordToken),
      };
    }
    const envTok = this.getEnvDiscordToken();
    if (envTok) {
      return {
        configured: true,
        source: 'env',
        maskedPreview: maskSecretTail(envTok),
      };
    }
    return {
      configured: false,
      source: 'none',
      maskedPreview: null,
    };
  }
}
