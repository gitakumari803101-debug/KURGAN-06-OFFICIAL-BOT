import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ServerSecurityVault, validateDiscordTokenFormat } from './src/server/auth.ts';
import { LiveDiscordBotManager } from './src/server/liveBotRuntime.ts';
import type { BotConfig } from './src/bot/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = 3000;

const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '64kb' }));

const vault = new ServerSecurityVault();
const botManager = new LiveDiscordBotManager();

function getClientKey(req: Request): string {
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  if (!vault.verifySession(req.headers.authorization)) {
    res.status(401).json({ error: 'Admin authentication required.' });
    return;
  }
  next();
}

// =============================================================================
// ADMIN AUTHENTICATION ROUTES
// =============================================================================

app.get('/api/admin/state', (req: Request, res: Response) => {
  res.json({
    authMode: vault.getAuthMode(),
    authenticated: vault.verifySession(req.headers.authorization),
    hostStatus: botManager.getSnapshot().status,
    tokenConfigured: vault.getTokenStatus().configured,
  });
});

app.post('/api/admin/claim', (req: Request, res: Response) => {
  const result = vault.claimAdminPasscode(req.body?.passcode);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ sessionToken: result.sessionToken, authMode: vault.getAuthMode() });
});

app.post('/api/admin/login', (req: Request, res: Response) => {
  const result = vault.verifyAndLogin(req.body?.passcode, getClientKey(req));
  if (!result.ok) {
    res.status(result.status).json({ error: result.error });
    return;
  }
  res.json({ sessionToken: result.sessionToken, authMode: vault.getAuthMode() });
});

app.post('/api/admin/logout', (req: Request, res: Response) => {
  vault.revokeSession(req.headers.authorization);
  res.json({ ok: true });
});

// =============================================================================
// PROTECTED BOT HOSTING & SECRET TOKEN ROUTES
// =============================================================================

app.get('/api/bot/status', requireAdmin, (_req: Request, res: Response) => {
  res.json({
    host: botManager.getSnapshot(),
    token: vault.getTokenStatus(),
  });
});

app.post('/api/bot/token', requireAdmin, (req: Request, res: Response) => {
  const result = vault.setRuntimeToken(req.body?.token);
  if (!result.ok) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ token: result.status });
});

app.delete('/api/bot/token', requireAdmin, async (_req: Request, res: Response) => {
  const tokenStatusBefore = vault.getTokenStatus();
  if (tokenStatusBefore.source === 'runtime' && botManager.getSnapshot().status !== 'offline') {
    await botManager.disconnect();
  }
  const token = vault.clearRuntimeToken();
  res.json({
    token,
    host: botManager.getSnapshot(),
  });
});

app.post('/api/bot/host', requireAdmin, async (req: Request, res: Response) => {
  const token = vault.getActiveDiscordToken();
  if (!token) {
    res.status(400).json({
      error: 'No Discord bot token configured. Enter your secret token in the Token Panel first.',
    });
    return;
  }
  const configOverride =
    req.body && typeof req.body.config === 'object' && req.body.config !== null
      ? (req.body.config as Partial<BotConfig>)
      : undefined;

  const host = await botManager.host(token, configOverride);
  res.json({ host, token: vault.getTokenStatus() });
});

app.post('/api/bot/disconnect', requireAdmin, async (_req: Request, res: Response) => {
  const host = await botManager.disconnect();
  res.json({ host, token: vault.getTokenStatus() });
});

// =============================================================================
// VITE MIDDLEWARE (DEV) OR STATIC ASSETS (PROD)
// =============================================================================

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[KURGAN 06 Workbench] Full-stack server running on http://0.0.0.0:${PORT}`);
    const envToken = vault.getActiveDiscordToken();
    if (envToken) {
      const checked = validateDiscordTokenFormat(envToken);
      if (checked.ok) {
        console.log('[KURGAN 06 Workbench] DISCORD_TOKEN secret detected — auto-hosting live bot...');
        void botManager.host(checked.token);
      }
    }
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
