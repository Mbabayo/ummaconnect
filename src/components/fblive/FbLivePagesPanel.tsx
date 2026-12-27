import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  KeyRound,
  Link2,
  Lock,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Unlink,
} from 'lucide-react';
import {
  isTrustedOAuthOrigin,
  type FbAuthStatus,
  type FbLiveServerConfig,
  type FbPageRecord,
} from '../../lib/fbLiveTypes';
import { removePublicFbChannel, setPublicChannelActiveVideo } from '../../lib/fbPublicChannels';

interface FbLivePagesPanelProps {
  config: FbLiveServerConfig | null;
  authStatus: FbAuthStatus | null;
  pages: FbPageRecord[];
  selectedPageIds: string[];
  onToggleSelectPage: (pageId: string) => void;
  getToken: () => Promise<string>;
  onRefreshAll: () => Promise<void>;
  onNotify: (msg: string) => void;
  onGoToStudio: () => void;
  isSignedIn: boolean;
  isEmailVerified: boolean;
}

export function FbLivePagesPanel({
  config,
  authStatus,
  pages,
  selectedPageIds,
  onToggleSelectPage,
  getToken,
  onRefreshAll,
  onNotify,
  onGoToStudio,
  isSignedIn,
  isEmailVerified,
}: FbLivePagesPanelProps) {
  const [connectingOAuth, setConnectingOAuth] = useState(false);
  const [oauthError, setOauthError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [showRtmpsForm, setShowRtmpsForm] = useState(false);
  const [savingRtmps, setSavingRtmps] = useState(false);

  // Direct RTMPS destination form state (sent to server once, encrypted, cleared from memory)
  const [pageName, setPageName] = useState('');
  const [pageUsername, setPageUsername] = useState('');
  const [pageCategory, setPageCategory] = useState('Religious Organization');
  const [rtmpsUrl, setRtmpsUrl] = useState('rtmps://live-api-s.facebook.com:443/rtmp/');
  const [streamKey, setStreamKey] = useState('');
  const [rtmpsError, setRtmpsError] = useState<string | null>(null);
  const [liveLinkInputs, setLiveLinkInputs] = useState<Record<string, string>>({});
  const [liveLinkBusy, setLiveLinkBusy] = useState<string | null>(null);

  const popupRef = useRef<Window | null>(null);
  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (!popupRef.current || event.source !== popupRef.current) return;
      if (event.data?.type === 'FB_OAUTH_AUTH_SUCCESS') {
        stopPolling();
        popupRef.current = null;
        setConnectingOAuth(false);
        setOauthError(null);
        onNotify('Facebook account connected successfully.');
        onRefreshAll().catch(() => {});
      } else if (event.data?.type === 'FB_OAUTH_AUTH_ERROR') {
        stopPolling();
        popupRef.current = null;
        setConnectingOAuth(false);
        setOauthError(event.data.error || 'Facebook authentication failed.');
      }
    };
    window.addEventListener('message', handleMessage);
    return () => {
      window.removeEventListener('message', handleMessage);
      stopPolling();
    };
  }, [onNotify, onRefreshAll]);

  const handleConnectFacebookOAuth = async () => {
    if (!isSignedIn || !isEmailVerified) {
      setOauthError('Please sign in with a verified UMMAH CONNECT account first.');
      return;
    }
    setOauthError(null);
    setConnectingOAuth(true);
    try {
      const token = await getToken();
      const resp = await fetch('/api/fb-live/auth/url', {
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      const data = (await resp.json()) as { url?: string; error?: string };
      if (!resp.ok || !data.url) {
        setConnectingOAuth(false);
        setOauthError(data.error || 'Official Facebook OAuth is not configured yet.');
        return;
      }

      const popup = window.open(data.url, 'fb_oauth_popup', 'width=620,height=720');
      if (!popup) {
        setConnectingOAuth(false);
        setOauthError('Popup blocked by browser. Please allow popups for this site and try again.');
        return;
      }

      popupRef.current = popup;
      stopPolling();
      pollTimerRef.current = window.setInterval(async () => {
        if (!popup.closed) return;
        stopPolling();
        popupRef.current = null;
        setConnectingOAuth(false);
        await onRefreshAll().catch(() => {});
      }, 500);
    } catch (err) {
      setConnectingOAuth(false);
      setOauthError(err instanceof Error ? err.message : 'Unable to start Facebook login.');
    }
  };

  const handleDisconnectAccount = async () => {
    try {
      const token = await getToken();
      const resp = await fetch('/api/fb-live/auth/disconnect', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        credentials: 'include',
      });
      if (!resp.ok) throw new Error('Unable to disconnect Facebook account.');
      onNotify('Facebook account disconnected.');
      await onRefreshAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Disconnect failed.');
    }
  };

  const handleRefreshConnection = async () => {
    setRefreshing(true);
    try {
      if (authStatus?.connected) {
        const token = await getToken();
        const resp = await fetch('/api/fb-live/auth/refresh', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await resp.json()) as { refreshedPages?: number; error?: string };
        if (!resp.ok) {
          setOauthError(data.error || 'Could not refresh Facebook Pages.');
        } else {
          onNotify(`Refreshed ${data.refreshedPages ?? 0} Facebook Page(s).`);
        }
      }
      await onRefreshAll();
    } finally {
      setRefreshing(false);
    }
  };

  const handleSaveRtmpsPage = async (e: React.FormEvent) => {
    e.preventDefault();
    setRtmpsError(null);
    if (!isSignedIn || !isEmailVerified) {
      setRtmpsError('Please sign in with a verified UMMAH CONNECT account first.');
      return;
    }
    setSavingRtmps(true);
    try {
      const token = await getToken();
      const resp = await fetch('/api/fb-live/pages/rtmps', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          pageName,
          pageUsername,
          pageCategory,
          rtmpsUrl,
          streamKey,
          connectionType: 'direct_rtmps',
        }),
      });
      const data = (await resp.json()) as { error?: string; page?: FbPageRecord };
      if (!resp.ok) {
        setRtmpsError(data.error || 'Failed to save Page destination.');
        return;
      }
      // Immediately clear plaintext stream key from browser memory
      setStreamKey('');
      setPageName('');
      setPageUsername('');
      setShowRtmpsForm(false);
      onNotify(`Page "${data.page?.pageName}" connected securely.`);
      await onRefreshAll();
      if (data.page?.pageId && !selectedPageIds.includes(data.page.pageId)) {
        onToggleSelectPage(data.page.pageId);
      }
    } catch (err) {
      setRtmpsError(err instanceof Error ? err.message : 'Network error saving destination.');
    } finally {
      setSavingRtmps(false);
    }
  };

  const handleRemovePage = async (pageId: string, name: string) => {
    try {
      const token = await getToken();
      const resp = await fetch(`/api/fb-live/pages/${pageId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!resp.ok) throw new Error('Unable to remove Page.');
      await removePublicFbChannel(pageId);
      onNotify(`Disconnected "${name}".`);
      await onRefreshAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to disconnect Page.');
    }
  };

  const handlePublishLiveLink = async (pageId: string) => {
    const url = (liveLinkInputs[pageId] || '').trim();
    if (!url) {
      onNotify('Paste your active Facebook Live video link first.');
      return;
    }
    setLiveLinkBusy(pageId);
    const res = await setPublicChannelActiveVideo(pageId, url);
    setLiveLinkBusy(null);
    if (!res.ok) {
      onNotify(res.error || 'Could not publish live video link.');
      return;
    }
    setLiveLinkInputs((prev) => ({ ...prev, [pageId]: '' }));
    onNotify('Live video is now playing on the TV screen for all viewers!');
  };

  const handleClearLiveLink = async (pageId: string) => {
    setLiveLinkBusy(pageId);
    const res = await setPublicChannelActiveVideo(pageId, null);
    setLiveLinkBusy(null);
    if (res.ok) {
      onNotify('Removed active live video from the TV screen.');
    } else {
      onNotify(res.error || 'Could not clear live video link.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Account Connection Card */}
      <section className="uc-surface rounded-2xl p-5 sm:p-6 border uc-border">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-extrabold text-[#044726]">
              {config?.activeOAuthProvider === 'restream'
                ? 'Restream & Facebook Connection'
                : 'Facebook Account Connection'}
            </h2>
            <p className="text-xs sm:text-sm uc-text-muted max-w-2xl">
              {config?.activeOAuthProvider === 'restream'
                ? 'Automatically using your configured Restream OAuth connection to sync Facebook Pages and broadcast live. Separate from your UMMAH CONNECT sign-in.'
                : 'Your Facebook connection is completely separate from your UMMAH CONNECT sign-in. We never ask for or store Facebook passwords.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {authStatus?.connected ? (
              <>
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-100 text-emerald-900 text-xs font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Connected: {authStatus.accountName}
                </span>
                <button
                  type="button"
                  onClick={handleDisconnectAccount}
                  className="px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-800 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Unlink className="w-3.5 h-3.5" /> Disconnect Account
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={handleConnectFacebookOAuth}
                disabled={connectingOAuth}
                className="px-4 py-2.5 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-60 text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 shadow-sm cursor-pointer"
              >
                <Link2 className="w-4 h-4" />
                {connectingOAuth
                  ? config?.activeOAuthProvider === 'restream'
                    ? 'Opening Restream Login…'
                    : 'Opening Facebook Login…'
                  : config?.activeOAuthProvider === 'restream'
                    ? 'CONNECT VIA RESTREAM'
                    : 'CONNECT FACEBOOK ACCOUNT'}
              </button>
            )}
          </div>
        </div>

        {/* Expired Token Warning */}
        {authStatus?.expired && (
          <div className="mt-4 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              Your Facebook authorization has expired. Please reconnect to keep publishing automatically.
            </span>
            <button
              type="button"
              onClick={handleConnectFacebookOAuth}
              className="px-3 py-1.5 rounded-lg bg-amber-600 text-white font-bold shrink-0 cursor-pointer"
            >
              Reconnect
            </button>
          </div>
        )}

        {/* Honest OAuth Status Feedback */}
        {oauthError && (
          <div role="alert" className="mt-4 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-1">
            <div className="font-bold flex items-center gap-1.5">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
              OAuth Notice
            </div>
            <p>{oauthError}</p>
          </div>
        )}

        {!config?.activeOAuthProvider && !authStatus?.connected && (
          <div className="mt-4 p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 text-emerald-950 text-xs flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-[#0B5D3B] shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="font-bold">Direct RTMPS Ready Right Now — Automatic OAuth Activates Once Keys Are Added</p>
              <p className="opacity-90">
                Automatic OAuth activates as soon as you add Restream (<span className="font-mono">STREAMING_PROVIDER_CLIENT_ID</span> / <span className="font-mono">STREAMING_PROVIDER_CLIENT_SECRET</span>) or Meta (<span className="font-mono">META_APP_ID</span> / <span className="font-mono">META_APP_SECRET</span>) credentials in <strong>Settings &gt; Secrets</strong>. Until then, Direct RTMPS works right now via <strong>CONNECT PAGE</strong> below.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* MY FACEBOOK PAGES */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-extrabold text-[#044726]">MY FACEBOOK PAGES</h2>
            <p className="text-xs uc-text-muted">
              Select one or more authorized Pages to broadcast to from the Studio.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRefreshConnection}
              disabled={refreshing}
              className="px-3 py-2 rounded-xl uc-surface border uc-border text-xs font-bold inline-flex items-center gap-1.5 hover:bg-emerald-50 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              REFRESH CONNECTION
            </button>
            <button
              type="button"
              onClick={() => setShowRtmpsForm((v) => !v)}
              className="px-3.5 py-2 rounded-xl bg-[#0B5D3B] hover:bg-[#084A2F] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              CONNECT PAGE
            </button>
          </div>
        </div>

        {/* Direct RTMPS Form */}
        {showRtmpsForm && (
          <form onSubmit={handleSaveRtmpsPage} className="uc-surface rounded-2xl p-5 border-2 border-[#C99A2E]/60 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-sm font-extrabold text-[#044726] flex items-center gap-1.5">
                  <KeyRound className="w-4 h-4 text-[#C99A2E]" /> Connect Facebook Page via Official RTMPS
                </h3>
                <p className="text-xs uc-text-muted mt-0.5">
                  Open Facebook Live Producer → Select your Page → Copy <strong>Server URL</strong> &amp; <strong>Stream Key</strong>. Your key is encrypted server-side with AES-256-GCM and never sent back to the browser.
                </p>
              </div>
              <a
                href="https://www.facebook.com/live/producer/"
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-[#1877F2] inline-flex items-center gap-1 shrink-0 hover:underline"
              >
                Live Producer <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {rtmpsError && (
              <p role="alert" className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl p-2.5">
                {rtmpsError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Page Name *</label>
                <input
                  required
                  value={pageName}
                  onChange={(e) => setPageName(e.target.value)}
                  placeholder="e.g. Ummah Connect Kano"
                  className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Page Username or URL (for TV Viewers)</label>
                <input
                  value={pageUsername}
                  onChange={(e) => setPageUsername(e.target.value)}
                  placeholder="@ummahconnectkano or page URL"
                  className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Category</label>
                <input
                  value={pageCategory}
                  onChange={(e) => setPageCategory(e.target.value)}
                  placeholder="Religious Organization"
                  className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">RTMPS Server URL *</label>
                <input
                  required
                  value={rtmpsUrl}
                  onChange={(e) => setRtmpsUrl(e.target.value)}
                  placeholder="rtmps://live-api-s.facebook.com:443/rtmp/"
                  className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Stream Key * (Encrypted on Server)</label>
                <input
                  required
                  type="password"
                  autoComplete="off"
                  value={streamKey}
                  onChange={(e) => setStreamKey(e.target.value)}
                  placeholder="FB-1234567890-0-..."
                  className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-mono"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowRtmpsForm(false)}
                className="px-4 py-2 rounded-xl uc-surface-alt text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingRtmps}
                className="px-5 py-2 rounded-xl bg-[#0B5D3B] hover:bg-[#084A2F] disabled:opacity-60 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                {savingRtmps ? 'Encrypting & Saving…' : 'Save Encrypted Page Destination'}
              </button>
            </div>
          </form>
        )}

        {/* Connected Pages Grid */}
        {pages.length === 0 ? (
          <div className="uc-surface rounded-2xl p-8 text-center border border-dashed uc-border space-y-2">
            <p className="text-sm font-bold text-[#044726]">No Facebook Pages connected yet</p>
            <p className="text-xs uc-text-muted max-w-md mx-auto">
              Click <strong>CONNECT PAGE</strong> to link a Page immediately with your Facebook Live Producer RTMPS key, or <strong>CONNECT FACEBOOK ACCOUNT</strong> once Meta OAuth is configured.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {pages.map((page) => {
              const selected = selectedPageIds.includes(page.pageId);
              return (
                <article
                  key={page.pageId}
                  className={`uc-surface rounded-2xl p-4 border-2 transition-all ${
                    selected ? 'border-[#0B5D3B] shadow-md bg-emerald-50/40' : 'uc-border'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {page.photoUrl ? (
                      <img
                        src={page.photoUrl}
                        alt={page.pageName}
                        className="w-12 h-12 rounded-xl object-cover border border-[#C99A2E]/40 shrink-0"
                      />
                    ) : (
                      <div className="w-12 h-12 rounded-xl bg-[#0B5D3B] text-[#FACC15] flex items-center justify-center font-extrabold text-lg shrink-0">
                        {page.pageName.slice(0, 1).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-extrabold truncate">{page.pageName}</h3>
                        <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-900 shrink-0">
                          {page.connectionType === 'meta_oauth'
                            ? 'Meta OAuth'
                            : page.connectionType === 'restream'
                              ? 'Restream'
                              : 'RTMPS Ready'}
                        </span>
                      </div>
                      <p className="text-xs uc-text-muted truncate">
                        {page.pageUsername ? `@${page.pageUsername}` : 'Page'} · {page.pageCategory || 'Community'}
                      </p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] uc-text-muted">
                        <span>Host: <span className="font-mono">{page.rtmpsHost}</span></span>
                        <span>Key: <span className="font-mono">{page.keyMask}</span></span>
                        {page.lastConnectedAt && (
                          <span>Connected: {new Date(page.lastConnectedAt).toLocaleDateString()}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t uc-border space-y-2">
                    <label className="block text-[11px] font-bold text-[#044726]">
                      Show Live Facebook Video on TV Screen
                    </label>
                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-1.5">
                      <input
                        value={liveLinkInputs[page.pageId] || ''}
                        onChange={(e) =>
                          setLiveLinkInputs((prev) => ({ ...prev, [page.pageId]: e.target.value }))
                        }
                        placeholder="Paste Facebook Live video link (…/videos/… or fb.watch/…)"
                        className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg uc-surface-alt border uc-border text-xs"
                      />
                      <button
                        type="button"
                        disabled={liveLinkBusy === page.pageId}
                        onClick={() => void handlePublishLiveLink(page.pageId)}
                        className="px-3 py-1.5 rounded-lg bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-60 text-white text-xs font-bold shrink-0 cursor-pointer"
                      >
                        {liveLinkBusy === page.pageId ? 'Saving…' : 'Show on TV'}
                      </button>
                      <button
                        type="button"
                        disabled={liveLinkBusy === page.pageId}
                        onClick={() => void handleClearLiveLink(page.pageId)}
                        className="px-2.5 py-1.5 rounded-lg uc-surface-alt border uc-border text-xs font-semibold shrink-0 cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t uc-border flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleSelectPage(page.pageId)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                        selected
                          ? 'bg-[#0B5D3B] text-[#FACC15]'
                          : 'uc-surface-alt border uc-border hover:border-[#0B5D3B]'
                      }`}
                    >
                      {selected ? '✓ SELECTED FOR LIVE' : 'SELECT PAGE'}
                    </button>
                    <div className="flex items-center gap-2">
                      {selected && (
                        <button
                          type="button"
                          onClick={onGoToStudio}
                          className="px-3 py-1.5 rounded-xl bg-amber-400 text-emerald-950 text-xs font-bold cursor-pointer"
                        >
                          Open Studio
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemovePage(page.pageId, page.pageName)}
                        className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-700 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> DISCONNECT PAGE
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Transparent Provider Compatibility Matrix */}
      {config && (
        <section className="uc-surface rounded-2xl p-5 border uc-border space-y-3">
          <h3 className="text-sm font-extrabold text-[#044726]">Supported Integration Providers &amp; Requirements</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {config.supportedProviders.map((prov) => (
              <div key={prov.id} className="rounded-xl p-3.5 uc-surface-alt border uc-border space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold">{prov.name}</span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                      prov.availableNow
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-slate-200 text-slate-700'
                    }`}
                  >
                    {prov.availableNow ? 'Active' : 'Setup Needed'}
                  </span>
                </div>
                <p className="text-[11px] uc-text-muted leading-relaxed">{prov.summary}</p>
                <div className="flex flex-wrap gap-1.5 pt-1 text-[10px] font-semibold">
                  {prov.requiresAppReview ? (
                    <span className="text-amber-800 bg-amber-100 px-1.5 py-0.5 rounded">Meta App Review</span>
                  ) : (
                    <span className="text-emerald-800 bg-emerald-100 px-1.5 py-0.5 rounded">No App Review</span>
                  )}
                  {prov.requiresPaidPlan && (
                    <span className="text-purple-800 bg-purple-100 px-1.5 py-0.5 rounded">Paid Subscription</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
