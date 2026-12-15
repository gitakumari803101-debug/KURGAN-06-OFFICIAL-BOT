import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Power,
  PowerOff,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { BotConfig } from '../bot/types';

type AuthMode = 'env' | 'claimed' | 'unclaimed';
type HostConnectionState = 'offline' | 'connecting' | 'online' | 'error';

interface TokenStatus {
  configured: boolean;
  source: 'env' | 'runtime' | 'none';
  maskedPreview: string | null;
}

interface HostEventEntry {
  id: number;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  message: string;
}

interface BotHostSnapshot {
  status: HostConnectionState;
  botTag: string | null;
  botId: string | null;
  guildCount: number;
  pingMs: number;
  startedAt: string | null;
  lastError: string | null;
  events: HostEventEntry[];
}

interface BotHostPanelViewProps {
  config: BotConfig;
  sessionToken: string | null;
  onSessionChange: (token: string | null) => void;
  onOpenDeploymentGuide: () => void;
}

function formatStartedTime(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function statusDisplay(status: HostConnectionState): { label: string; colorClass: string } {
  switch (status) {
    case 'online':
      return { label: 'Online', colorClass: 'text-[#4ADE80]' };
    case 'connecting':
      return { label: 'Connecting', colorClass: 'text-[#60A5FA]' };
    case 'error':
      return { label: 'Connection Error', colorClass: 'text-[#F87171]' };
    case 'offline':
    default:
      return { label: 'Offline', colorClass: 'text-[#94A3B8]' };
  }
}

function tokenSourceLabel(source: TokenStatus['source']): string {
  if (source === 'runtime') return 'Configured (Server Memory)';
  if (source === 'env') return 'Configured (Environment Secret)';
  return 'Not Configured';
}

export const BotHostPanelView: React.FC<BotHostPanelViewProps> = ({
  config,
  sessionToken,
  onSessionChange,
  onOpenDeploymentGuide,
}) => {
  const [authMode, setAuthMode] = useState<AuthMode | null>(null);
  const [authenticated, setAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Admin gate inputs
  const [passcodeInput, setPasscodeInput] = useState('');
  const [confirmPasscodeInput, setConfirmPasscodeInput] = useState('');
  const [showPasscode, setShowPasscode] = useState(false);
  const [submittingAuth, setSubmittingAuth] = useState(false);

  // Bot & Token state
  const [tokenStatus, setTokenStatus] = useState<TokenStatus>({
    configured: false,
    source: 'none',
    maskedPreview: null,
  });
  const [hostState, setHostState] = useState<BotHostSnapshot>({
    status: 'offline',
    botTag: null,
    botId: null,
    guildCount: 0,
    pingMs: 0,
    startedAt: null,
    lastError: null,
    events: [],
  });

  // Secret token input state
  const [secretTokenInput, setSecretTokenInput] = useState('');
  const [showSecretInput, setShowSecretInput] = useState(false);
  const [tokenFeedback, setTokenFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [savingToken, setSavingToken] = useState(false);
  const [clearingToken, setClearingToken] = useState(false);

  // Host action state
  const [hostActionBusy, setHostActionBusy] = useState<'host' | 'disconnect' | 'refresh' | null>(
    null
  );
  const [hostFeedback, setHostFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [copiedInvite, setCopiedInvite] = useState(false);

  const authHeaders = useCallback(
    (tokenOverride?: string | null): Record<string, string> => {
      const tok = tokenOverride !== undefined ? tokenOverride : sessionToken;
      return tok ? { Authorization: `Bearer ${tok}` } : {};
    },
    [sessionToken]
  );

  const fetchBotStatus = useCallback(
    async (tokenOverride?: string | null) => {
      const tok = tokenOverride !== undefined ? tokenOverride : sessionToken;
      if (!tok) return;
      try {
        const res = await fetch('/api/bot/status', {
          headers: authHeaders(tok),
        });
        if (res.status === 401) {
          onSessionChange(null);
          setAuthenticated(false);
          return;
        }
        if (!res.ok) return;
        const data = (await res.json()) as { host: BotHostSnapshot; token: TokenStatus };
        setHostState(data.host);
        setTokenStatus(data.token);
      } catch {
        // Ignore transient poll errors; user can manually refresh
      }
    },
    [authHeaders, onSessionChange, sessionToken]
  );

  const loadAdminState = useCallback(async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/state', {
        headers: authHeaders(),
      });
      if (!res.ok) {
        throw new Error('Could not reach the bot host backend.');
      }
      const data = (await res.json()) as { authMode: AuthMode; authenticated: boolean };
      setAuthMode(data.authMode);
      setAuthenticated(data.authenticated);
      if (data.authenticated && sessionToken) {
        await fetchBotStatus(sessionToken);
      } else if (!data.authenticated && sessionToken) {
        onSessionChange(null);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to reach host server.');
    } finally {
      setAuthLoading(false);
    }
  }, [authHeaders, fetchBotStatus, onSessionChange, sessionToken]);

  useEffect(() => {
    void loadAdminState();
  }, [loadAdminState]);

  // Poll live status every 4 seconds while online or connecting
  useEffect(() => {
    if (!authenticated || !sessionToken) return;
    if (hostState.status !== 'online' && hostState.status !== 'connecting') return;
    const timer = window.setInterval(() => {
      void fetchBotStatus();
    }, 4000);
    return () => window.clearInterval(timer);
  }, [authenticated, fetchBotStatus, hostState.status, sessionToken]);

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);

    if (authMode === 'unclaimed') {
      if (passcodeInput.trim().length < 8) {
        setAuthError('Choose a passcode with at least 8 characters.');
        return;
      }
      if (passcodeInput !== confirmPasscodeInput) {
        setAuthError('Passcodes do not match.');
        return;
      }
    } else if (!passcodeInput.trim()) {
      setAuthError('Enter your admin passcode.');
      return;
    }

    setSubmittingAuth(true);
    try {
      const endpoint = authMode === 'unclaimed' ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: passcodeInput }),
      });
      const data = (await res.json()) as {
        sessionToken?: string;
        authMode?: AuthMode;
        error?: string;
      };
      if (!res.ok || !data.sessionToken) {
        setAuthError(data.error ?? 'Authentication failed.');
        return;
      }
      setPasscodeInput('');
      setConfirmPasscodeInput('');
      setShowPasscode(false);
      onSessionChange(data.sessionToken);
      setAuthMode(data.authMode ?? 'claimed');
      setAuthenticated(true);
      await fetchBotStatus(data.sessionToken);
    } catch {
      setAuthError('Network error while authenticating.');
    } finally {
      setSubmittingAuth(false);
    }
  };

  const handleLockPanel = async () => {
    try {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: authHeaders(),
      });
    } catch {
      // Clear local session regardless
    }
    onSessionChange(null);
    setAuthenticated(false);
    setSecretTokenInput('');
    setTokenFeedback(null);
    setHostFeedback(null);
  };

  const handleSaveSecretToken = async (e: React.FormEvent) => {
    e.preventDefault();
    setTokenFeedback(null);
    if (!secretTokenInput.trim()) {
      setTokenFeedback({ kind: 'err', text: 'Paste your Discord bot token before saving.' });
      return;
    }
    setSavingToken(true);
    try {
      const res = await fetch('/api/bot/token', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(),
        },
        body: JSON.stringify({ token: secretTokenInput }),
      });
      const data = (await res.json()) as { token?: TokenStatus; error?: string };
      if (res.status === 401) {
        onSessionChange(null);
        setAuthenticated(false);
        return;
      }
      if (!res.ok || !data.token) {
        setTokenFeedback({ kind: 'err', text: data.error ?? 'Failed to save bot token.' });
        return;
      }
      setTokenStatus(data.token);
      setSecretTokenInput('');
      setShowSecretInput(false);
      setTokenFeedback({
        kind: 'ok',
        text: 'Secret token saved in server memory. Ready to host.',
      });
    } catch {
      setTokenFeedback({ kind: 'err', text: 'Network error while saving token.' });
    } finally {
      setSavingToken(false);
    }
  };

  const handleClearToken = async () => {
    setTokenFeedback(null);
    setHostFeedback(null);
    setClearingToken(true);
    try {
      const res = await fetch('/api/bot/token', {
        method: 'DELETE',
        headers: authHeaders(),
      });
      const data = (await res.json()) as {
        token?: TokenStatus;
        host?: BotHostSnapshot;
        error?: string;
      };
      if (res.status === 401) {
        onSessionChange(null);
        setAuthenticated(false);
        return;
      }
      if (!res.ok || !data.token) {
        setTokenFeedback({ kind: 'err', text: data.error ?? 'Could not clear token.' });
        return;
      }
      setTokenStatus(data.token);
      if (data.host) setHostState(data.host);
      setSecretTokenInput('');
      setTokenFeedback({ kind: 'ok', text: 'Runtime bot token cleared from server memory.' });
    } catch {
      setTokenFeedback({ kind: 'err', text: 'Network error while clearing token.' });
    } finally {
      setClearingToken(false);
    }
  };

  const handleHostBot = async () => {
    setHostFeedback(null);
    setHostActionBusy('host');
    try {
      const res = await fetch('/api/bot/host', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders(),
        },
        body: JSON.stringify({ config }),
      });
      const data = (await res.json()) as {
        host?: BotHostSnapshot;
        token?: TokenStatus;
        error?: string;
      };
      if (res.status === 401) {
        onSessionChange(null);
        setAuthenticated(false);
        return;
      }
      if (!res.ok || !data.host) {
        setHostFeedback({ kind: 'err', text: data.error ?? 'Could not start the bot.' });
        return;
      }
      setHostState(data.host);
      if (data.token) setTokenStatus(data.token);
      if (data.host.status === 'online') {
        setHostFeedback({
          kind: 'ok',
          text: `Bot connected to Discord as ${data.host.botTag ?? config.botName}.`,
        });
      } else if (data.host.status === 'error') {
        setHostFeedback({
          kind: 'err',
          text: data.host.lastError ?? 'Discord rejected the connection.',
        });
      }
    } catch {
      setHostFeedback({ kind: 'err', text: 'Network error while starting bot host.' });
    } finally {
      setHostActionBusy(null);
    }
  };

  const handleDisconnectBot = async () => {
    setHostFeedback(null);
    setHostActionBusy('disconnect');
    try {
      const res = await fetch('/api/bot/disconnect', {
        method: 'POST',
        headers: authHeaders(),
      });
      const data = (await res.json()) as {
        host?: BotHostSnapshot;
        token?: TokenStatus;
        error?: string;
      };
      if (res.status === 401) {
        onSessionChange(null);
        setAuthenticated(false);
        return;
      }
      if (!res.ok || !data.host) {
        setHostFeedback({ kind: 'err', text: data.error ?? 'Failed to disconnect bot.' });
        return;
      }
      setHostState(data.host);
      if (data.token) setTokenStatus(data.token);
      setHostFeedback({ kind: 'ok', text: 'Bot cleanly disconnected from Discord Gateway.' });
    } catch {
      setHostFeedback({ kind: 'err', text: 'Network error while disconnecting bot.' });
    } finally {
      setHostActionBusy(null);
    }
  };

  const handleManualRefresh = async () => {
    setHostActionBusy('refresh');
    await fetchBotStatus();
    setHostActionBusy(null);
  };

  const inviteUrl = hostState.botId
    ? `https://discord.com/oauth2/authorize?client_id=${encodeURIComponent(
        hostState.botId
      )}&permissions=8&scope=bot%20applications.commands`
    : null;

  const handleCopyInvite = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopiedInvite(true);
      window.setTimeout(() => setCopiedInvite(false), 2000);
    } catch {
      // Clipboard blocked in restricted iframe
    }
  };

  // Loading state
  if (authLoading) {
    return (
      <div className="max-w-5xl mx-auto py-12">
        <div className="bg-[#131720] border border-[#252D3D] rounded-lg p-6 text-sm text-[#94A3B8]">
          Checking host server security state...
        </div>
      </div>
    );
  }

  // Admin Passcode Gate (Unclaimed or Locked)
  if (!authenticated) {
    const isSetup = authMode === 'unclaimed';
    return (
      <div className="max-w-lg mx-auto py-8">
        <div className="bg-[#131720] border border-[#252D3D] rounded-lg overflow-hidden">
          <div className="px-6 py-5 border-b border-[#252D3D] flex items-center gap-3">
            <div className="w-9 h-9 rounded-md bg-[#1A202D] border border-[#2E384D] flex items-center justify-center text-[#DC143C] shrink-0">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                {isSetup ? 'Set Admin Passcode' : 'Unlock Bot Hosting Panel'}
              </h2>
              <p className="text-xs text-[#94A3B8] mt-0.5">
                {isSetup
                  ? 'Create an admin passcode to protect your Discord bot token and Host / Disconnect controls.'
                  : 'Enter your admin passcode to manage the secret token and live Discord bot.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAdminSubmit} className="p-6 space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-passcode" className="block text-xs font-medium text-[#CBD5E1]">
                {isSetup ? 'New Admin Passcode (min. 8 characters)' : 'Admin Passcode'}
              </label>
              <div className="relative">
                <input
                  id="admin-passcode"
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="off"
                  value={passcodeInput}
                  onChange={(e) => setPasscodeInput(e.target.value)}
                  placeholder={isSetup ? 'Enter a strong passcode' : 'Enter passcode'}
                  className="w-full rounded-md bg-[#0B0E14] border border-[#252D3D] px-3 py-2 pr-10 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#1E90FF]"
                />
                <button
                  type="button"
                  aria-label={showPasscode ? 'Hide passcode' : 'Show passcode'}
                  onClick={() => setShowPasscode((v) => !v)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white cursor-pointer"
                >
                  {showPasscode ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {isSetup && (
              <div className="space-y-1.5">
                <label
                  htmlFor="admin-passcode-confirm"
                  className="block text-xs font-medium text-[#CBD5E1]"
                >
                  Confirm Passcode
                </label>
                <input
                  id="admin-passcode-confirm"
                  type={showPasscode ? 'text' : 'password'}
                  autoComplete="off"
                  value={confirmPasscodeInput}
                  onChange={(e) => setConfirmPasscodeInput(e.target.value)}
                  placeholder="Re-enter passcode"
                  className="w-full rounded-md bg-[#0B0E14] border border-[#252D3D] px-3 py-2 text-sm text-white placeholder-[#64748B] focus:outline-none focus:border-[#1E90FF]"
                />
              </div>
            )}

            {authError && (
              <div className="rounded-md bg-[#2A1419] border border-[#DC143C]/40 px-3 py-2 text-xs text-[#FCA5A5] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC143C]" />
                <span>{authError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submittingAuth}
              className="w-full rounded-md bg-[#DC143C] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {submittingAuth
                ? 'Verifying...'
                : isSetup
                ? 'Set Passcode & Open Hosting Panel'
                : 'Unlock Hosting Panel'}
            </button>

            <p className="text-[11px] text-[#64748B] leading-relaxed">
              Your session stays strictly in browser memory and clears when the tab closes. For
              shared or deployed instances, you can also pre-set{' '}
              <code className="font-mono text-[#94A3B8]">ADMIN_PASSCODE</code> in Secrets.
            </p>
          </form>
        </div>
      </div>
    );
  }

  const stateMeta = statusDisplay(hostState.status);
  const isRunningOrConnecting =
    hostState.status === 'online' || hostState.status === 'connecting';

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Top Summary Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-[#252D3D]">
        <div>
          <h2 className="font-display text-lg font-bold text-white">
            Live Bot Hosting &amp; Secret Token Control
          </h2>
          <p className="text-xs text-[#94A3B8] mt-0.5">
            Enter your Discord Public Bot token securely in server memory, then host or disconnect
            KURGAN 06 directly from this website.
          </p>
        </div>
        <button
          type="button"
          onClick={handleLockPanel}
          className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-md border border-[#252D3D] bg-[#131720] px-3 py-1.5 text-xs font-medium text-[#CBD5E1] hover:text-white hover:border-[#38445C] transition-colors cursor-pointer whitespace-nowrap"
        >
          <Lock className="w-3.5 h-3.5 text-[#94A3B8]" />
          <span>Lock Panel</span>
        </button>
      </div>

      {/* Main 2-Panel Control Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* PANEL 1: SECRET TOKEN PANEL */}
        <section
          aria-labelledby="secret-token-heading"
          className="lg:col-span-5 bg-[#131720] border border-[#252D3D] rounded-lg overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[#252D3D] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <KeyRound className="w-4 h-4 text-[#FFD700] shrink-0" />
              <h3 id="secret-token-heading" className="font-display text-sm font-bold text-white">
                Secret Bot Token Panel
              </h3>
            </div>
            <span
              className={`text-xs font-medium whitespace-nowrap ${
                tokenStatus.configured ? 'text-[#4ADE80]' : 'text-[#94A3B8]'
              }`}
            >
              {tokenStatus.configured ? 'Token Loaded' : 'No Token'}
            </span>
          </div>

          <div className="p-5 space-y-5">
            {/* Current Masked Token Status */}
            <div className="rounded-md bg-[#0B0E14] border border-[#1E2534] p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#8B98AD]">Token Status</span>
                <span className="text-[#E6EDF5] font-medium">
                  {tokenSourceLabel(tokenStatus.source)}
                </span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-[#8B98AD]">Masked Key</span>
                <span className="font-mono text-[#CBD5E1] tabular-nums">
                  {tokenStatus.maskedPreview ?? 'Not set'}
                </span>
              </div>
            </div>

            {/* Secret Input Form */}
            <form onSubmit={handleSaveSecretToken} className="space-y-3.5">
              <div className="space-y-1.5">
                <label
                  htmlFor="discord-secret-token"
                  className="block text-xs font-medium text-[#CBD5E1]"
                >
                  Discord Bot Token
                </label>
                <div className="relative">
                  <input
                    id="discord-secret-token"
                    type={showSecretInput ? 'text' : 'password'}
                    autoComplete="off"
                    spellCheck={false}
                    value={secretTokenInput}
                    onChange={(e) => setSecretTokenInput(e.target.value)}
                    placeholder="Paste your Discord bot token"
                    className="w-full rounded-md bg-[#0B0E14] border border-[#252D3D] px-3 py-2 pr-10 font-mono text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#1E90FF]"
                  />
                  <button
                    type="button"
                    aria-label={showSecretInput ? 'Hide secret token' : 'Show secret token'}
                    onClick={() => setShowSecretInput((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8] hover:text-white cursor-pointer"
                  >
                    {showSecretInput ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {tokenFeedback && (
                <div
                  className={`rounded-md px-3 py-2 text-xs flex items-start gap-2 border ${
                    tokenFeedback.kind === 'ok'
                      ? 'bg-[#0F2418] border-[#22C55E]/35 text-[#86EFAC]'
                      : 'bg-[#2A1419] border-[#DC143C]/40 text-[#FCA5A5]'
                  }`}
                >
                  {tokenFeedback.kind === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#4ADE80]" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC143C]" />
                  )}
                  <span>{tokenFeedback.text}</span>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="submit"
                  disabled={savingToken}
                  className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-2 rounded-md bg-[#1E90FF] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1877D8] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{savingToken ? 'Saving...' : 'Save Secret Token'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleClearToken}
                  disabled={clearingToken || tokenStatus.source !== 'runtime'}
                  className="inline-flex items-center justify-center gap-1.5 rounded-md border border-[#252D3D] bg-[#1A202D] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] hover:text-white hover:border-[#DC143C]/60 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{clearingToken ? 'Clearing...' : 'Clear Token'}</span>
                </button>
              </div>
            </form>

            {/* Security Notice */}
            <div className="pt-3 border-t border-[#1E2534] space-y-1.5 text-[11px] text-[#8B98AD] leading-relaxed">
              <p>
                Your bot token is transmitted directly to this server and kept strictly in runtime
                memory. It is never stored in browser storage, never written to disk, and never
                shown back in full.
              </p>
              <p>
                Enable <span className="text-[#CBD5E1]">Presence</span>,{' '}
                <span className="text-[#CBD5E1]">Server Members</span>, and{' '}
                <span className="text-[#CBD5E1]">Message Content</span> intents in the Discord
                Developer Portal before hosting.
              </p>
            </div>
          </div>
        </section>

        {/* PANEL 2: BOT HOST & DISCONNECT CONTROL PANEL */}
        <section
          aria-labelledby="host-control-heading"
          className="lg:col-span-7 bg-[#131720] border border-[#252D3D] rounded-lg overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[#252D3D] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <Power className="w-4 h-4 text-[#DC143C] shrink-0" />
              <h3 id="host-control-heading" className="font-display text-sm font-bold text-white">
                Bot Host &amp; Disconnect Panel
              </h3>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className={`text-xs font-semibold ${stateMeta.colorClass}`}>
                Status: {stateMeta.label}
              </span>
              <button
                type="button"
                aria-label="Refresh bot host status"
                onClick={handleManualRefresh}
                disabled={hostActionBusy !== null}
                className="p-1.5 rounded border border-[#252D3D] text-[#94A3B8] hover:text-white hover:bg-[#1A202D] disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${hostActionBusy === 'refresh' ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          </div>

          <div className="p-5 space-y-5">
            {/* Primary Host / Disconnect Action Row */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleHostBot}
                disabled={
                  hostActionBusy !== null || !tokenStatus.configured || isRunningOrConnecting
                }
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#16A34A] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#15803D] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                <Power className="w-4 h-4" />
                <span>{hostActionBusy === 'host' ? 'Connecting...' : 'Host Bot'}</span>
              </button>

              <button
                type="button"
                onClick={handleDisconnectBot}
                disabled={hostActionBusy !== null || !isRunningOrConnecting}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#DC143C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#B91C1C] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap"
              >
                <PowerOff className="w-4 h-4" />
                <span>
                  {hostActionBusy === 'disconnect' ? 'Disconnecting...' : 'Disconnect Bot'}
                </span>
              </button>
            </div>

            {!tokenStatus.configured && (
              <p className="text-xs text-[#94A3B8]">
                Save a Discord bot token in the Secret Bot Token Panel on the left to enable{' '}
                <span className="text-white font-medium">Host Bot</span>.
              </p>
            )}

            {hostFeedback && (
              <div
                className={`rounded-md px-3 py-2 text-xs flex items-start gap-2 border ${
                  hostFeedback.kind === 'ok'
                    ? 'bg-[#0F2418] border-[#22C55E]/35 text-[#86EFAC]'
                    : 'bg-[#2A1419] border-[#DC143C]/40 text-[#FCA5A5]'
                }`}
              >
                {hostFeedback.kind === 'ok' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-[#4ADE80]" />
                ) : (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC143C]" />
                )}
                <span>{hostFeedback.text}</span>
              </div>
            )}

            {hostState.lastError && !hostFeedback && (
              <div className="rounded-md bg-[#2A1419] border border-[#DC143C]/40 px-3 py-2 text-xs text-[#FCA5A5] flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#DC143C]" />
                <span>{hostState.lastError}</span>
              </div>
            )}

            {/* 4-Metric Tabular Telemetry Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-md bg-[#0B0E14] border border-[#1E2534] p-3">
                <div className="text-[11px] text-[#8B98AD]">Connected Bot</div>
                <div className="mt-1 text-xs font-semibold text-white truncate">
                  {hostState.botTag ?? 'Not connected'}
                </div>
              </div>
              <div className="rounded-md bg-[#0B0E14] border border-[#1E2534] p-3">
                <div className="text-[11px] text-[#8B98AD]">Servers Joined</div>
                <div className="mt-1 text-sm font-mono font-semibold text-white tabular-nums">
                  {hostState.status === 'online' ? hostState.guildCount : '—'}
                </div>
              </div>
              <div className="rounded-md bg-[#0B0E14] border border-[#1E2534] p-3">
                <div className="text-[11px] text-[#8B98AD]">Gateway Ping</div>
                <div className="mt-1 text-sm font-mono font-semibold text-white tabular-nums">
                  {hostState.status === 'online' ? `${hostState.pingMs} ms` : '—'}
                </div>
              </div>
              <div className="rounded-md bg-[#0B0E14] border border-[#1E2534] p-3">
                <div className="text-[11px] text-[#8B98AD]">Started At</div>
                <div className="mt-1 text-sm font-mono font-semibold text-white tabular-nums">
                  {formatStartedTime(hostState.startedAt)}
                </div>
              </div>
            </div>

            {/* Public Bot Invite Link (shown once online) */}
            {inviteUrl && (
              <div className="rounded-md bg-[#0B0E14] border border-[#1E90FF]/35 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white">
                    Public Bot Invite Link (Any Server)
                  </div>
                  <div className="text-[11px] font-mono text-[#60A5FA] truncate mt-0.5">
                    {inviteUrl}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="self-start sm:self-auto inline-flex items-center gap-1.5 rounded-md border border-[#252D3D] bg-[#131720] px-3 py-1.5 text-xs font-medium text-white hover:border-[#1E90FF] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedInvite ? 'Copied Link' : 'Copy Invite'}</span>
                </button>
              </div>
            )}

            {/* Live Gateway Activity Feed */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold text-[#CBD5E1]">Gateway Activity Log</h4>
                <span className="text-[11px] text-[#64748B] tabular-nums">
                  {hostState.events.length} event{hostState.events.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="rounded-md bg-[#0B0E14] border border-[#1E2534] h-44 overflow-y-auto p-3 font-mono text-[11px] space-y-1.5">
                {hostState.events.length === 0 ? (
                  <div className="text-[#64748B]">
                    No live gateway events yet. Save your token and press Host Bot to connect
                    KURGAN 06 to Discord.
                  </div>
                ) : (
                  hostState.events.map((ev) => (
                    <div key={ev.id} className="flex items-start gap-2 leading-relaxed">
                      <span className="text-[#64748B] shrink-0 tabular-nums">
                        {formatStartedTime(ev.timestamp)}
                      </span>
                      <span
                        className={
                          ev.level === 'error'
                            ? 'text-[#FCA5A5]'
                            : ev.level === 'warn'
                            ? 'text-[#FDE047]'
                            : 'text-[#CBD5E1]'
                        }
                      >
                        {ev.message}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* 24/7 Note */}
            <div className="pt-3 border-t border-[#1E2534] flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-[#8B98AD]">
              <span>
                Live hosting runs while this app server stays awake. For guaranteed 24/7 uptime,
                deploy the included Python package to Render, Koyeb, Railway, or a VPS.
              </span>
              <button
                type="button"
                onClick={onOpenDeploymentGuide}
                className="self-start sm:self-auto text-[#60A5FA] hover:text-white font-medium whitespace-nowrap cursor-pointer"
              >
                Open 24/7 Guide
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
};
