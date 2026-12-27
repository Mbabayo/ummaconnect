import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import {
  ChevronDown,
  Copy,
  History,
  Home,
  Layers,
  Maximize2,
  Menu,
  Minimize2,
  Radio,
  Settings,
  ShieldCheck,
  Tv,
  Video,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { db } from '../../lib/firebase';
import {
  type FbAuthStatus,
  type FbHistoryRecord,
  type FbLiveServerConfig,
  type FbPageRecord,
  type VideoOrientation,
  type VideoQuality,
} from '../../lib/fbLiveTypes';
import { FbLivePagesPanel } from './FbLivePagesPanel';
import { FbLiveStudioPanel } from './FbLiveStudioPanel';
import { FbLiveHistoryPanel } from './FbLiveHistoryPanel';
import { FbLiveWatchPanel } from './FbLiveWatchPanel';
import { syncPublicFbChannel } from '../../lib/fbPublicChannels';

type FbTab = 'watch' | 'home' | 'pages' | 'studio' | 'history' | 'settings';

export function FbLiveView() {
  const { user, showToast, setRoute } = useApp();
  const [tab, setTab] = useState<FbTab>('watch');
  const [liveCount, setLiveCount] = useState(0);
  const [navDrawerOpen, setNavDrawerOpen] = useState(false);
  const [fullScreenStudio, setFullScreenStudio] = useState(false);
  const [config, setConfig] = useState<FbLiveServerConfig | null>(null);
  const [authStatus, setAuthStatus] = useState<FbAuthStatus | null>(null);
  const [pages, setPages] = useState<FbPageRecord[]>([]);
  const [selectedPageIds, setSelectedPageIds] = useState<string[]>([]);
  const [history, setHistory] = useState<FbHistoryRecord[]>([]);

  // User streaming preferences
  const [defaultOrientation, setDefaultOrientation] = useState<VideoOrientation>('landscape');
  const [defaultQuality, setDefaultQuality] = useState<VideoQuality>('720p');
  const [autoAdaptiveBitrate, setAutoAdaptiveBitrate] = useState(true);
  const [recordLocallyByDefault, setRecordLocallyByDefault] = useState(true);
  const [countdownSeconds, setCountdownSeconds] = useState(3);
  const [lowerThirdName, setLowerThirdName] = useState('');
  const [lowerThirdOrg, setLowerThirdOrg] = useState('UMMAH CONNECT');
  const [watermarkText, setWatermarkText] = useState('UMMAH CONNECT');
  const [savingSettings, setSavingSettings] = useState(false);

  const getToken = useCallback(async (): Promise<string> => {
    if (!user) throw new Error('Sign in required.');
    return user.getIdToken();
  }, [user]);

  const loadConfig = useCallback(async () => {
    try {
      const resp = await fetch('/api/fb-live/config');
      if (resp.ok) {
        setConfig((await resp.json()) as FbLiveServerConfig);
      }
    } catch {
      // ignore
    }
  }, []);

  const loadAccountAndPages = useCallback(async () => {
    if (!user) {
      setAuthStatus(null);
      setPages([]);
      return;
    }
    try {
      const token = await user.getIdToken();
      const [statusResp, pagesResp] = await Promise.all([
        fetch('/api/fb-live/auth/status', { headers: { Authorization: `Bearer ${token}` } }),
        fetch('/api/fb-live/pages', { headers: { Authorization: `Bearer ${token}` } }),
      ]);
      if (statusResp.ok) {
        setAuthStatus((await statusResp.json()) as FbAuthStatus);
      }
      if (pagesResp.ok) {
        const data = (await pagesResp.json()) as { pages?: FbPageRecord[] };
        const list = data.pages || [];
        setPages(list);
        if (user.emailVerified && list.length > 0) {
          list.forEach((p) => {
            void syncPublicFbChannel(user.uid, p);
          });
        }
        setSelectedPageIds((prev) => {
          const valid = prev.filter((id) => list.some((p) => p.pageId === id));
          return valid.length > 0 ? valid : list[0] ? [list[0].pageId] : [];
        });
      }
    } catch {
      // ignore
    }
  }, [user]);

  const loadHistory = useCallback(async () => {
    if (!user) {
      setHistory([]);
      return;
    }
    try {
      const snap = await getDocs(
        query(
          collection(db, 'broadcast_history'),
          where('ownerUid', '==', user.uid),
          limit(40),
        ),
      );
      const rows: FbHistoryRecord[] = snap.docs.map((dc) => {
        const d = dc.data();
        return {
          historyId: dc.id,
          ownerUid: String(d.ownerUid || ''),
          sessionId: String(d.sessionId || ''),
          pageNames: Array.isArray(d.pageNames) ? d.pageNames.map(String) : [],
          title: String(d.title || 'Live Broadcast'),
          description: d.description ? String(d.description) : '',
          category: String(d.category || 'General'),
          orientation: d.orientation === 'portrait' ? 'portrait' : 'landscape',
          quality: (d.quality || '720p') as VideoQuality,
          durationSeconds: Number(d.durationSeconds || 0),
          status: (d.status || 'completed') as FbHistoryRecord['status'],
          fbVideoUrl: d.fbVideoUrl ? String(d.fbVideoUrl) : undefined,
          recordingId: d.recordingId ? String(d.recordingId) : undefined,
          peakViewers: Number(d.peakViewers || 0),
          startedAtLabel: d.startedAtLabel ? String(d.startedAtLabel) : undefined,
          endedAtLabel: d.endedAtLabel ? String(d.endedAtLabel) : undefined,
        };
      });
      rows.reverse();
      setHistory(rows);
    } catch {
      // ignore
    }
  }, [user]);

  const loadSettings = useCallback(async () => {
    if (!user) return;
    setLowerThirdName((prev) => prev || user.displayName || '');
    try {
      const snap = await getDoc(doc(db, 'user_streaming_settings', user.uid));
      if (snap.exists()) {
        const d = snap.data();
        setDefaultOrientation(d.defaultOrientation === 'portrait' ? 'portrait' : 'landscape');
        setDefaultQuality((d.defaultQuality || '720p') as VideoQuality);
        setAutoAdaptiveBitrate(Boolean(d.autoAdaptiveBitrate ?? true));
        setRecordLocallyByDefault(Boolean(d.recordLocallyByDefault ?? true));
        setCountdownSeconds(Number(d.countdownSeconds ?? 3));
        if (d.lowerThirdName) setLowerThirdName(String(d.lowerThirdName));
        if (d.lowerThirdOrg) setLowerThirdOrg(String(d.lowerThirdOrg));
        if (d.watermarkText) setWatermarkText(String(d.watermarkText));
      }
    } catch {
      // ignore
    }
  }, [user]);

  useEffect(() => {
    loadConfig();
    const checkPublicLive = async () => {
      try {
        const resp = await fetch('/api/fb-live/public/live', { cache: 'no-store' });
        if (!resp.ok) return;
        const data = (await resp.json()) as { broadcasts?: unknown[] };
        setLiveCount(Array.isArray(data.broadcasts) ? data.broadcasts.length : 0);
      } catch {
        // ignore
      }
    };
    void checkPublicLive();
    const timer = window.setInterval(() => void checkPublicLive(), 8000);
    return () => window.clearInterval(timer);
  }, [loadConfig]);

  useEffect(() => {
    loadAccountAndPages();
    loadHistory();
    loadSettings();
  }, [loadAccountAndPages, loadHistory, loadSettings]);

  const toggleSelectPage = (pageId: string) => {
    setSelectedPageIds((prev) =>
      prev.includes(pageId) ? prev.filter((id) => id !== pageId) : [...prev, pageId],
    );
  };

  const handleDeleteHistory = async (historyId: string) => {
    await deleteDoc(doc(db, 'broadcast_history', historyId));
    setHistory((prev) => prev.filter((h) => h.historyId !== historyId));
    showToast('History entry deleted.');
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      showToast('Please sign in with a verified account to save settings.');
      return;
    }
    setSavingSettings(true);
    try {
      await setDoc(doc(db, 'user_streaming_settings', user.uid), {
        ownerUid: user.uid,
        defaultOrientation,
        defaultQuality,
        autoAdaptiveBitrate,
        recordLocallyByDefault,
        countdownSeconds,
        lowerThirdName: lowerThirdName.slice(0, 100),
        lowerThirdOrg: lowerThirdOrg.slice(0, 100),
        watermarkText: watermarkText.slice(0, 60),
        suspended: false,
        updatedAt: serverTimestamp(),
      });
      showToast('Studio preferences saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const copyRedirectUri = async () => {
    const uri = config?.redirectUri || `${window.location.origin}/auth/callback`;
    await navigator.clipboard.writeText(uri).catch(() => {});
    showToast('OAuth callback URL copied.');
  };

  const isVerifiedMember = Boolean(user && user.emailVerified);
  const canGoLiveFb = Boolean(isVerifiedMember && pages.length > 0);

  const navItems: { id: FbTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'watch', label: liveCount > 0 ? `Watch Live (${liveCount})` : 'Watch Live', icon: Tv },
    ...(canGoLiveFb ? [{ id: 'home' as FbTab, label: 'Home', icon: Home }] : []),
    ...(isVerifiedMember ? [{ id: 'pages' as FbTab, label: 'My Pages', icon: Layers }] : []),
    ...(canGoLiveFb ? [{ id: 'studio' as FbTab, label: 'Studio', icon: Video }] : []),
    ...(canGoLiveFb ? [{ id: 'history' as FbTab, label: 'History', icon: History }] : []),
    ...(canGoLiveFb ? [{ id: 'settings' as FbTab, label: 'Settings', icon: Settings }] : []),
  ];

  const activeNavItem = navItems.find((i) => i.id === tab) || navItems[0];
  const ActiveNavIcon = activeNavItem.icon;

  const openFullScreenStudio = () => {
    if (!user) {
      setNavDrawerOpen(false);
      setRoute('profile');
      showToast('Please sign in with a registered account to go live.');
      return;
    }
    if (!user.emailVerified) {
      setNavDrawerOpen(false);
      setRoute('profile');
      showToast('Please verify your email address in Profile before going live.');
      return;
    }
    if (pages.length === 0) {
      setNavDrawerOpen(false);
      setTab('pages');
      showToast('Connect your Facebook Page first before going live.');
      return;
    }
    setNavDrawerOpen(false);
    setTab('studio');
    setFullScreenStudio(true);
  };

  // Guests & unverified viewers see ONLY the TV screen — no Sign In, no Home, no studio chrome
  if (!isVerifiedMember) {
    return (
      <div className="pb-10">
        <FbLiveWatchPanel onNotify={showToast} isBroadcaster={false} />
      </div>
    );
  }

  return (
    <div className={fullScreenStudio && tab === 'studio' ? 'fixed inset-0 z-40 bg-[#021F11] flex flex-col' : 'space-y-4 pb-10'}>
      {/* Compact Header Banner (shown only to broadcasters with connected Pages; hidden in full-screen studio) */}
      {canGoLiveFb && !(fullScreenStudio && tab === 'studio') && (
        <header className="rounded-3xl bg-gradient-to-r from-[#043D20] via-[#0B5D3B] to-[#064E3B] text-white p-4 sm:p-5 border-2 border-[#C99A2E]/70 shadow-lg flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15]">
              <Radio className="w-3.5 h-3.5 text-red-400" /> UMMAH CONNECT Live Video Studio
            </div>
            <h1 className="text-lg sm:text-2xl font-extrabold">Facebook Live Broadcasting Studio</h1>
            <p className="text-xs sm:text-sm text-emerald-50/90 max-w-2xl">
              Stream live lectures, khutbahs &amp; programmes directly to your Facebook Pages with full-screen studio, overlays &amp; recording.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openFullScreenStudio}
              className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer"
            >
              <Maximize2 className="w-4 h-4" /> Full Screen Studio
            </button>
          </div>
        </header>
      )}

      {/* Professional Dropdown Drawer Bar */}
      <div className={fullScreenStudio && tab === 'studio' ? 'relative z-[46] px-3 pt-2.5 pb-1.5 bg-gradient-to-b from-black/80 to-transparent flex items-center justify-between gap-2' : 'relative z-30'}>
        <div className={fullScreenStudio && tab === 'studio' ? 'flex items-center gap-2 w-full justify-between' : 'uc-surface rounded-2xl p-2 border uc-border shadow-sm flex items-center justify-between gap-2'}>
          <button
            type="button"
            onClick={() => setNavDrawerOpen((o) => !o)}
            aria-expanded={navDrawerOpen}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer transition-all ${
              fullScreenStudio && tab === 'studio'
                ? 'bg-[#043D20]/90 hover:bg-[#0B5D3B] text-[#FACC15] border border-[#C99A2E]/60 backdrop-blur-md'
                : 'bg-[#0B5D3B] hover:bg-[#084A2F] text-[#FACC15] shadow-sm'
            }`}
          >
            {navDrawerOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            <ActiveNavIcon className="w-3.5 h-3.5" />
            <span>{activeNavItem.label}</span>
            <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${navDrawerOpen ? 'rotate-180' : ''}`} />
          </button>

          {/* Compact Desktop Quick Switcher (hidden in full-screen for maximum space) */}
          {!(fullScreenStudio && tab === 'studio') && (
            <div className="hidden md:flex items-center gap-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setNavDrawerOpen(false);
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      active ? 'bg-emerald-100 text-[#044726]' : 'hover:bg-emerald-50 uc-text-muted'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {item.label}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
            <span className={`hidden sm:inline-flex text-[11px] font-bold px-2.5 py-1 rounded-full ${
              fullScreenStudio && tab === 'studio'
                ? 'bg-black/50 text-emerald-100 border border-white/15'
                : 'bg-emerald-50 text-[#044726] border border-emerald-200'
            }`}>
              {pages.length} {pages.length === 1 ? 'Page' : 'Pages'}
            </span>
            {canGoLiveFb && (
              <button
                type="button"
                onClick={() => {
                  if (tab !== 'studio') {
                    openFullScreenStudio();
                  } else {
                    setFullScreenStudio((fs) => !fs);
                  }
                }}
                className={`px-3 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  fullScreenStudio && tab === 'studio'
                    ? 'bg-[#FACC15] text-emerald-950 hover:bg-amber-300 shadow'
                    : 'uc-surface-alt border uc-border hover:border-[#0B5D3B] text-[#044726]'
                }`}
                title={fullScreenStudio && tab === 'studio' ? 'Exit full screen view' : 'Open full screen view'}
              >
                {fullScreenStudio && tab === 'studio' ? (
                  <>
                    <Minimize2 className="w-3.5 h-3.5" />
                    <span>Exit Full Screen</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Full Screen</span>
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Dropdown Navigation Drawer Overlay */}
        {navDrawerOpen && (
          <>
            <div
              className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[1px]"
              onClick={() => setNavDrawerOpen(false)}
              aria-hidden="true"
            />
            <div className="absolute left-0 right-0 sm:right-auto sm:w-80 top-full mt-2 z-50 rounded-2xl bg-[#043D20]/97 text-white border-2 border-[#C99A2E]/70 shadow-2xl overflow-hidden backdrop-blur-md">
              <div className="px-4 py-3 border-b border-white/15 flex items-center justify-between">
                <div>
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#FACC15]">
                    Facebook Live Menu
                  </div>
                  <div className="text-[11px] text-emerald-100/80">
                    {authStatus?.connected
                      ? `Connected: ${authStatus.accountName}`
                      : `${pages.length} connected Page${pages.length === 1 ? '' : 's'}`}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setNavDrawerOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-white/10 text-emerald-100 cursor-pointer"
                  aria-label="Close menu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-2 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = tab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setNavDrawerOpen(false);
                        if (item.id !== 'studio') setFullScreenStudio(false);
                      }}
                      className={`w-full px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold flex items-center justify-between cursor-pointer transition-all ${
                        active
                          ? 'bg-[#FACC15] text-emerald-950 shadow'
                          : 'hover:bg-white/10 text-white'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Icon className="w-4 h-4" />
                        {item.label}
                      </span>
                      {item.id === 'watch' && liveCount > 0 && (
                        <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-red-600 text-white animate-pulse">
                          LIVE {liveCount}
                        </span>
                      )}
                      {item.id === 'pages' && (
                        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${active ? 'bg-emerald-950/15 text-emerald-950' : 'bg-white/15 text-[#FACC15]'}`}>
                          {pages.length}
                        </span>
                      )}
                      {item.id === 'history' && (
                        <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${active ? 'bg-emerald-950/15 text-emerald-950' : 'bg-white/15 text-emerald-100'}`}>
                          {history.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="p-2 border-t border-white/15 bg-black/20">
                <button
                  type="button"
                  onClick={() => {
                    if (fullScreenStudio && tab === 'studio') {
                      setFullScreenStudio(false);
                      setNavDrawerOpen(false);
                    } else if (canGoLiveFb) {
                      openFullScreenStudio();
                    } else {
                      setNavDrawerOpen(false);
                      setTab('watch');
                    }
                  }}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer ${
                    canGoLiveFb ? 'bg-red-600 hover:bg-red-700 text-white' : 'bg-[#FACC15] hover:bg-amber-300 text-emerald-950'
                  }`}
                >
                  {fullScreenStudio && tab === 'studio' ? (
                    <>
                      <Minimize2 className="w-4 h-4" /> Exit Full Screen Studio
                    </>
                  ) : canGoLiveFb ? (
                    <>
                      <Maximize2 className="w-4 h-4" /> Launch Full Screen Studio
                    </>
                  ) : (
                    <>
                      <Tv className="w-4 h-4" /> Watch Live Broadcasts
                    </>
                  )}
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Tab Content */}
      {tab === 'watch' && (
        <FbLiveWatchPanel
          onNotify={showToast}
          onGoToStudio={() => openFullScreenStudio()}
          isBroadcaster={canGoLiveFb}
        />
      )}

      {tab === 'home' && canGoLiveFb && (
        <div className="space-y-4">
          {liveCount > 0 && (
            <button
              type="button"
              onClick={() => setTab('watch')}
              className="w-full rounded-2xl p-4 bg-gradient-to-r from-red-700 via-red-600 to-[#043D20] text-white border-2 border-[#FACC15]/70 shadow-lg flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 text-left">
                <span className="px-2.5 py-1 rounded-full bg-white text-red-700 text-[11px] font-extrabold animate-pulse">
                  LIVE NOW
                </span>
                <div>
                  <div className="text-sm font-extrabold">
                    {liveCount} Live {liveCount === 1 ? 'Broadcast' : 'Broadcasts'} On Air
                  </div>
                  <div className="text-xs text-red-100">Tap to watch directly inside UMMAH CONNECT</div>
                </div>
              </div>
              <Tv className="w-6 h-6 text-[#FACC15] shrink-0" />
            </button>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="uc-surface rounded-2xl p-4 border uc-border">
              <p className="text-xs uc-text-muted font-semibold">OAuth Provider</p>
              <p className="text-sm font-extrabold mt-1 text-[#044726]">
                {authStatus?.connected
                  ? `Connected (${authStatus.accountName})`
                  : config?.activeOAuthProviderName
                    ? `Ready: ${config.activeOAuthProviderName}`
                    : 'Direct RTMPS Ready (OAuth needs keys)'}
              </p>
            </div>
            <div className="uc-surface rounded-2xl p-4 border uc-border">
              <p className="text-xs uc-text-muted font-semibold">Connected Pages</p>
              <p className="text-2xl font-extrabold mt-1 text-[#044726]">{pages.length}</p>
            </div>
            <div className="uc-surface rounded-2xl p-4 border uc-border">
              <p className="text-xs uc-text-muted font-semibold">Direct RTMPS Relay</p>
              <p className="text-sm font-extrabold mt-1 text-emerald-700">
                {config?.ffmpegAvailable ? 'Ready Now (No App Review)' : 'Checking…'}
              </p>
            </div>
            <div className="uc-surface rounded-2xl p-4 border uc-border">
              <p className="text-xs uc-text-muted font-semibold">Past Broadcasts</p>
              <p className="text-2xl font-extrabold mt-1 text-[#044726]">{history.length}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <button
              type="button"
              onClick={() => setTab('pages')}
              className="uc-surface rounded-2xl p-5 border uc-border hover:border-[#0B5D3B] text-left space-y-2 cursor-pointer transition-all"
            >
              <Layers className="w-6 h-6 text-[#0B5D3B]" />
              <h3 className="text-sm font-extrabold text-[#044726]">1. Connect Facebook Pages</h3>
              <p className="text-xs uc-text-muted">
                Connect instantly via Facebook Live Producer RTMPS stream key, or sign in via official Meta OAuth once configured.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setTab('studio')}
              className="uc-surface rounded-2xl p-5 border uc-border hover:border-[#0B5D3B] text-left space-y-2 cursor-pointer transition-all"
            >
              <Video className="w-6 h-6 text-red-600" />
              <h3 className="text-sm font-extrabold text-[#044726]">2. Launch Live Studio</h3>
              <p className="text-xs uc-text-muted">
                Switch cameras, share screen, add lower thirds, watermarks, logo overlays, background audio &amp; go live in HD.
              </p>
            </button>
            <button
              type="button"
              onClick={() => setTab('history')}
              className="uc-surface rounded-2xl p-5 border uc-border hover:border-[#0B5D3B] text-left space-y-2 cursor-pointer transition-all"
            >
              <History className="w-6 h-6 text-[#C99A2E]" />
              <h3 className="text-sm font-extrabold text-[#044726]">3. Replay &amp; Download</h3>
              <p className="text-xs uc-text-muted">
                Review past broadcasts, replay locally saved recordings, download videos, and share links.
              </p>
            </button>
          </div>
        </div>
      )}

      {tab === 'pages' && (
        <FbLivePagesPanel
          config={config}
          authStatus={authStatus}
          pages={pages}
          selectedPageIds={selectedPageIds}
          onToggleSelectPage={toggleSelectPage}
          getToken={getToken}
          onRefreshAll={loadAccountAndPages}
          onNotify={showToast}
          onGoToStudio={() => setTab('studio')}
          isSignedIn={Boolean(user)}
          isEmailVerified={Boolean(user?.emailVerified)}
        />
      )}

      {tab === 'studio' && (
        canGoLiveFb ? (
          <div className={fullScreenStudio ? 'flex-1 min-h-0 flex flex-col px-2 sm:px-3 pb-2 overflow-y-auto' : ''}>
            <FbLiveStudioPanel
              userUid={user?.uid || null}
              userName={user?.displayName || 'Broadcaster'}
              isEmailVerified={Boolean(user?.emailVerified)}
              pages={pages}
              selectedPageIds={selectedPageIds}
              onToggleSelectPage={toggleSelectPage}
              defaultOrientation={defaultOrientation}
              defaultQuality={defaultQuality}
              defaultRecordLocally={recordLocallyByDefault}
              defaultCountdown={countdownSeconds}
              defaultLowerThirdName={lowerThirdName}
              defaultLowerThirdOrg={lowerThirdOrg}
              defaultWatermark={watermarkText}
              getToken={getToken}
              onNotify={showToast}
              onBroadcastFinished={loadHistory}
              onGoToPages={() => {
                setFullScreenStudio(false);
                setTab('pages');
              }}
              isFullScreen={fullScreenStudio}
              onToggleFullScreen={() => setFullScreenStudio((fs) => !fs)}
            />
          </div>
        ) : (
          <div className="uc-surface rounded-2xl p-8 text-center border border-amber-300 bg-amber-50/60 space-y-3">
            <h2 className="text-base font-extrabold text-[#044726]">Broadcaster Access Required</h2>
            <p className="text-xs sm:text-sm uc-text-muted max-w-md mx-auto">
              Only registered, verified UMMAH CONNECT users with a connected Facebook Page in their profile can go live on screen.
            </p>
            <div className="flex flex-wrap justify-center gap-2">
              {!user ? (
                <button
                  type="button"
                  onClick={() => setRoute('profile')}
                  className="px-4 py-2 rounded-xl bg-[#0B5D3B] text-white text-xs font-extrabold cursor-pointer"
                >
                  Sign In / Register
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setTab('pages')}
                  className="px-4 py-2 rounded-xl bg-[#0B5D3B] text-white text-xs font-extrabold cursor-pointer"
                >
                  Connect My Facebook Page
                </button>
              )}
              <button
                type="button"
                onClick={() => setTab('watch')}
                className="px-4 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-bold cursor-pointer"
              >
                Watch Live Instead
              </button>
            </div>
          </div>
        )
      )}

      {tab === 'history' && (
        <FbLiveHistoryPanel
          history={history}
          onDeleteHistory={handleDeleteHistory}
          onNotify={showToast}
        />
      )}

      {tab === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <form onSubmit={handleSaveSettings} className="uc-surface rounded-2xl p-5 border uc-border space-y-3.5">
            <h2 className="text-base font-extrabold text-[#044726]">Default Studio Settings</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Default Orientation</label>
                <select
                  value={defaultOrientation}
                  onChange={(e) => setDefaultOrientation(e.target.value as VideoOrientation)}
                  className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border text-xs"
                >
                  <option value="landscape">Landscape (16:9)</option>
                  <option value="portrait">Portrait (9:16)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Default Quality</label>
                <select
                  value={defaultQuality}
                  onChange={(e) => setDefaultQuality(e.target.value as VideoQuality)}
                  className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border text-xs"
                >
                  <option value="360p">360p</option>
                  <option value="480p">480p</option>
                  <option value="720p">720p</option>
                  <option value="1080p">1080p</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Default Lower Third Presenter Name</label>
              <input
                value={lowerThirdName}
                onChange={(e) => setLowerThirdName(e.target.value)}
                className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Default Organization / Channel</label>
              <input
                value={lowerThirdOrg}
                onChange={(e) => setLowerThirdOrg(e.target.value)}
                className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Default Watermark Text</label>
              <input
                value={watermarkText}
                onChange={(e) => setWatermarkText(e.target.value)}
                className="w-full px-3 py-2 rounded-xl uc-surface-alt border uc-border text-xs"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={autoAdaptiveBitrate}
                onChange={(e) => setAutoAdaptiveBitrate(e.target.checked)}
              />
              Enable adaptive bitrate monitoring
            </label>
            <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={recordLocallyByDefault}
                onChange={(e) => setRecordLocallyByDefault(e.target.checked)}
              />
              Record broadcasts locally by default
            </label>
            <button
              type="submit"
              disabled={savingSettings}
              className="px-5 py-2 rounded-xl bg-[#0B5D3B] text-white text-xs font-extrabold cursor-pointer"
            >
              {savingSettings ? 'Saving…' : 'Save Preferences'}
            </button>
          </form>

          <div className="uc-surface rounded-2xl p-5 border uc-border space-y-3">
            <h2 className="text-base font-extrabold text-[#044726] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0B5D3B]" /> Integration &amp; Security Details
            </h2>
            <p className="text-xs uc-text-muted leading-relaxed">
              Your Facebook Page keys and OAuth tokens are encrypted server-side with AES-256-GCM and never exposed to client code or database records.
            </p>
            <div className="space-y-1.5">
              <div className="text-xs font-bold">OAuth Redirect URI (Restream / Meta App Setup)</div>
              <div className="flex items-center gap-2">
                <code className="flex-1 text-[11px] bg-slate-100 px-2.5 py-2 rounded-lg break-all">
                  {config?.redirectUri || `${window.location.origin}/auth/callback`}
                </code>
                <button
                  type="button"
                  onClick={copyRedirectUri}
                  className="p-2 rounded-lg uc-surface-alt border uc-border cursor-pointer"
                  title="Copy URL"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
            <div className="space-y-1 text-xs uc-text-muted pt-2 border-t uc-border">
              <div><strong>Encryption Key:</strong> {config?.persistentVaultKeyConfigured ? 'Persistent (configured)' : 'Ephemeral session key (set FB_TOKEN_ENCRYPTION_KEY to persist across restarts)'}</div>
              <div><strong>Webhook Endpoint:</strong> <span className="font-mono">{config?.webhookPath || '/api/fb-live/webhook'}</span> (HMAC-SHA256 verified)</div>
              <div><strong>Required Meta Permissions (for OAuth mode):</strong> {config?.requiredMetaPermissions.join(', ')}</div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
