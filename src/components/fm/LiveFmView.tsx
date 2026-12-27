import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  ChevronDown,
  Download,
  History,
  MapPin,
  Mic,
  Pin,
  Play,
  Radio,
  Search,
  Settings,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../../lib/firebase';
import { useApp } from '../../context/AppContext';
import { useFmPlayer } from '../../context/FmPlayerContext';
import {
  DEFAULT_BROADCASTING_RULES,
  FM_CATEGORIES,
  formatDurationShort,
  formatListenerCount,
  getCategoryMeta,
  sanitizeSafeHttpUrl,
  toFirestoreSafeId,
  type FmApplication,
  type FmBroadcast,
  type FmProfile,
  type FmRecording,
  type FmStation,
} from '../../lib/fmTypes';
import {
  FM_MOSQUE_BANNER,
  FM_RADIO_HERO,
  FmLiveBadge,
  FmSignalBars,
  FmStationLogo,
} from './FmVisualHelpers';
import { FmStationProfileView } from './FmStationProfileView';
import { FmBroadcasterStudioView } from './FmBroadcasterStudioView';
import { FmAdminPanelView } from './FmAdminPanelView';

type FmSubTab = 'live' | 'stations' | 'recordings' | 'studio' | 'admin';

export function LiveFmView({
  externalReportTarget,
  onClearExternalReport,
}: {
  externalReportTarget?: { type: 'broadcast' | 'station' | 'recording'; id: string; label: string } | null;
  onClearExternalReport?: () => void;
}) {
  const { user, isAdmin, setRoute, showToast } = useApp();
  const {
    liveBroadcasts,
    notifications,
    unreadNotifCount,
    playLiveBroadcast,
    playRecording,
    downloadRecording,
    markNotificationRead,
    markAllNotificationsRead,
    shareItem,
    shortcutPinned,
    toggleRadioShortcut,
  } = useFmPlayer();

  const [subTab, setSubTab] = useState<FmSubTab>('live');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showAllCats, setShowAllCats] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [countryFilter, setCountryFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');

  const [stations, setStations] = useState<FmStation[]>([]);
  const [recordings, setRecordings] = useState<FmRecording[]>([]);
  const [myApplication, setMyApplication] = useState<FmApplication | null>(null);
  const [myProfile, setMyProfile] = useState<FmProfile | null>(null);
  const [selectedStation, setSelectedStation] = useState<FmStation | null>(null);

  const [showNotifDrawer, setShowNotifDrawer] = useState(false);
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    type: 'broadcast' | 'station' | 'recording' | 'user';
    id: string;
    label: string;
  } | null>(null);

  // Broadcaster application form
  const [appStationName, setAppStationName] = useState('');
  const [appUsername, setAppUsername] = useState('');
  const [appLogoUrl, setAppLogoUrl] = useState('');
  const [appDesc, setAppDesc] = useState('');
  const [appCategory, setAppCategory] = useState('islamic_lectures');
  const [appCountry, setAppCountry] = useState('Nigeria');
  const [appState, setAppState] = useState('Kano');
  const [appCity, setAppCity] = useState('Kano City');
  const [appContact, setAppContact] = useState('');
  const [appRulesAccepted, setAppRulesAccepted] = useState(false);
  const [submittingApp, setSubmittingApp] = useState(false);

  // Extended listener profile form
  const [profFullName, setProfFullName] = useState('');
  const [profUsername, setProfUsername] = useState('');
  const [profPhone, setProfPhone] = useState('');
  const [profPhoto, setProfPhoto] = useState('');
  const [profCountry, setProfCountry] = useState('Nigeria');
  const [profState, setProfState] = useState('Kano');
  const [profCity, setProfCity] = useState('Kano City');
  const [profBio, setProfBio] = useState('');

  // Abuse report form
  const [repReason, setRepReason] = useState('Inappropriate content');
  const [repDetails, setRepDetails] = useState('');

  useEffect(() => {
    if (externalReportTarget) {
      setReportTarget(externalReportTarget);
      onClearExternalReport?.();
    }
  }, [externalReportTarget, onClearExternalReport]);

  const loadDirectory = useCallback(async () => {
    try {
      const stSnap = await getDocs(query(collection(db, 'fmStations'), limit(80)));
      const stRows: FmStation[] = stSnap.docs
        .map((dc) => {
          const d = dc.data();
          return {
            stationId: dc.id,
            ownerUid: String(d.ownerUid || ''),
            ownerName: String(d.ownerName || ''),
            name: String(d.name || ''),
            username: String(d.username || ''),
            logoUrl: d.logoUrl ? String(d.logoUrl) : undefined,
            coverUrl: d.coverUrl ? String(d.coverUrl) : undefined,
            description: String(d.description || ''),
            category: String(d.category || 'other'),
            country: String(d.country || ''),
            state: String(d.state || ''),
            city: String(d.city || ''),
            contactInfo: d.contactInfo ? String(d.contactInfo) : undefined,
            socialUrl: d.socialUrl ? String(d.socialUrl) : undefined,
            accentColor: d.accentColor ? String(d.accentColor) : undefined,
            isLive: Boolean(d.isLive),
            activeBroadcastId: d.activeBroadcastId ? String(d.activeBroadcastId) : undefined,
            followersCount: Number(d.followersCount || 0),
            totalListeners: Number(d.totalListeners || 0),
            totalBroadcasts: Number(d.totalBroadcasts || 0),
            totalListeningMinutes: Number(d.totalListeningMinutes || 0),
            status: (d.status === 'suspended' ? 'suspended' : 'active') as FmStation['status'],
          };
        })
        .filter((s) => s.status === 'active' || s.ownerUid === user?.uid || isAdmin);
      setStations(stRows);
    } catch {
      // ignore empty/rules
    }

    try {
      const recSnap = await getDocs(
        query(collection(db, 'fmRecordings'), orderBy('createdAt', 'desc'), limit(40))
      );
      setRecordings(
        recSnap.docs
          .map((dc) => {
            const d = dc.data();
            return {
              recordingId: dc.id,
              broadcastId: String(d.broadcastId || ''),
              stationId: String(d.stationId || ''),
              stationName: String(d.stationName || ''),
              stationUsername: String(d.stationUsername || ''),
              stationLogoUrl: d.stationLogoUrl ? String(d.stationLogoUrl) : undefined,
              hostUid: String(d.hostUid || ''),
              hostName: String(d.hostName || ''),
              title: String(d.title || ''),
              description: String(d.description || ''),
              category: String(d.category || 'other'),
              coverUrl: d.coverUrl ? String(d.coverUrl) : undefined,
              dateLabel: String(d.dateLabel || ''),
              startTimeLabel: String(d.startTimeLabel || ''),
              endTimeLabel: String(d.endTimeLabel || ''),
              durationSeconds: Number(d.durationSeconds || 0),
              fileSizeBytes: Number(d.fileSizeBytes || 0),
              mimeType: String(d.mimeType || 'audio/webm'),
              storagePath: d.storagePath ? String(d.storagePath) : undefined,
              storageUrl: d.storageUrl ? String(d.storageUrl) : undefined,
              localOnly: Boolean(d.localOnly),
              permission: (d.permission as FmRecording['permission']) || 'public_download',
              playCount: Number(d.playCount || 0),
              downloadCount: Number(d.downloadCount || 0),
              status: (d.status === 'hidden' ? 'hidden' : 'active') as FmRecording['status'],
            };
          })
          .filter(
            (r) =>
              r.status === 'active' &&
              (r.permission === 'public_download' ||
                r.permission === 'public_stream' ||
                r.hostUid === user?.uid ||
                isAdmin ||
                (r.permission === 'approved_only' && Boolean(user?.emailVerified)))
          )
      );
    } catch {
      // ignore
    }

    if (user) {
      try {
        const appSnap = await getDoc(doc(db, 'fmApplications', user.uid));
        if (appSnap.exists()) {
          const d = appSnap.data();
          setMyApplication({
            uid: appSnap.id,
            fullName: String(d.fullName || ''),
            email: d.email ? String(d.email) : undefined,
            stationName: String(d.stationName || ''),
            stationUsername: String(d.stationUsername || ''),
            logoUrl: d.logoUrl ? String(d.logoUrl) : undefined,
            description: String(d.description || ''),
            category: String(d.category || 'other'),
            country: String(d.country || ''),
            state: String(d.state || ''),
            city: String(d.city || ''),
            contactInfo: String(d.contactInfo || ''),
            rulesAccepted: Boolean(d.rulesAccepted),
            status: (d.status as FmApplication['status']) || 'pending',
            reviewNote: d.reviewNote ? String(d.reviewNote) : undefined,
          });
        } else {
          setMyApplication(null);
        }
      } catch {
        setMyApplication(null);
      }

      try {
        const pSnap = await getDoc(doc(db, 'fmProfiles', user.uid));
        if (pSnap.exists()) {
          const d = pSnap.data();
          const prof: FmProfile = {
            uid: pSnap.id,
            fullName: String(d.fullName || ''),
            username: String(d.username || ''),
            email: d.email ? String(d.email) : undefined,
            phone: d.phone ? String(d.phone) : undefined,
            photoURL: d.photoURL ? String(d.photoURL) : undefined,
            country: String(d.country || 'Nigeria'),
            state: String(d.state || 'Kano'),
            city: String(d.city || 'Kano City'),
            bio: d.bio ? String(d.bio) : undefined,
            suspended: Boolean(d.suspended),
          };
          setMyProfile(prof);
          setProfFullName(prof.fullName);
          setProfUsername(prof.username);
          setProfPhone(prof.phone || '');
          setProfPhoto(prof.photoURL || '');
          setProfCountry(prof.country);
          setProfState(prof.state);
          setProfCity(prof.city);
          setProfBio(prof.bio || '');
        } else {
          setProfFullName(user.displayName || '');
          setProfUsername((user.email?.split('@')[0] || 'listener').replace(/[^a-zA-Z0-9_]/g, '').slice(0, 24));
        }
      } catch {
        // ignore
      }
    }
  }, [isAdmin, user]);

  useEffect(() => {
    void loadDirectory();
  }, [loadDirectory]);

  const myStation = useMemo(
    () => stations.find((s) => s.ownerUid === user?.uid) ?? null,
    [stations, user?.uid]
  );

  const filteredLive = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return liveBroadcasts.filter((b) => {
      if (selectedCategory !== 'all' && b.category !== selectedCategory) return false;
      if (countryFilter && !b.country.toLowerCase().includes(countryFilter.toLowerCase())) return false;
      if (stateFilter && !b.state.toLowerCase().includes(stateFilter.toLowerCase())) return false;
      if (!q) return true;
      return `${b.stationName} ${b.stationUsername} ${b.title} ${b.hostName} ${b.country} ${b.state} ${b.city} ${b.category}`
        .toLowerCase()
        .includes(q);
    });
  }, [liveBroadcasts, searchQuery, selectedCategory, countryFilter, stateFilter]);

  const filteredStations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return stations.filter((s) => {
      if (selectedCategory !== 'all' && s.category !== selectedCategory) return false;
      if (countryFilter && !s.country.toLowerCase().includes(countryFilter.toLowerCase())) return false;
      if (stateFilter && !s.state.toLowerCase().includes(stateFilter.toLowerCase())) return false;
      if (!q) return true;
      return `${s.name} ${s.username} ${s.ownerName} ${s.country} ${s.state} ${s.city} ${s.description}`
        .toLowerCase()
        .includes(q);
    });
  }, [stations, searchQuery, selectedCategory, countryFilter, stateFilter]);

  const filteredRecordings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return recordings.filter((r) => {
      if (selectedCategory !== 'all' && r.category !== selectedCategory) return false;
      if (!q) return true;
      return `${r.title} ${r.stationName} ${r.hostName} ${r.description}`.toLowerCase().includes(q);
    });
  }, [recordings, searchQuery, selectedCategory]);

  const handleOpenApply = () => {
    if (!user) {
      showToast('Sign in first to apply to become a broadcaster.');
      setRoute('profile');
      return;
    }
    if (!user.emailVerified) {
      showToast('Please verify your email address before applying.');
      return;
    }
    setShowApplyModal(true);
  };

  const handleSubmitApplication = async () => {
    if (!user) return;
    const cleanUser = appUsername.trim().replace(/^@/, '').replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
    if (!appStationName.trim() || cleanUser.length < 3 || !appDesc.trim() || !appContact.trim()) {
      showToast('Complete all required station fields (username min 3 characters).');
      return;
    }
    if (!appRulesAccepted) {
      showToast('You must agree to the broadcasting rules.');
      return;
    }
    setSubmittingApp(true);
    try {
      await setDoc(doc(db, 'fmApplications', user.uid), {
        uid: user.uid,
        fullName: (myProfile?.fullName || user.displayName || user.email?.split('@')[0] || 'Broadcaster').slice(0, 120),
        email: user.email || '',
        stationName: appStationName.trim().slice(0, 100),
        stationUsername: cleanUser.slice(0, 40),
        logoUrl: sanitizeSafeHttpUrl(appLogoUrl),
        description: appDesc.trim().slice(0, 1000),
        category: appCategory,
        country: appCountry.trim().slice(0, 80),
        state: appState.trim().slice(0, 80),
        city: appCity.trim().slice(0, 80),
        contactInfo: appContact.trim().slice(0, 200),
        rulesAccepted: true,
        status: 'pending',
        reviewNote: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setShowApplyModal(false);
      showToast('Application submitted! Super Admin will review and notify you.');
      void loadDirectory();
    } catch {
      showToast('Unable to submit application. Ensure your email is verified.');
    } finally {
      setSubmittingApp(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!user) return;
    const cleanUser = profUsername.trim().replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 40);
    if (!profFullName.trim() || cleanUser.length < 2) {
      showToast('Enter your full name and a valid username.');
      return;
    }
    try {
      await setDoc(
        doc(db, 'fmProfiles', user.uid),
        {
          uid: user.uid,
          fullName: profFullName.trim().slice(0, 120),
          username: cleanUser,
          email: user.email || '',
          phone: profPhone.trim().slice(0, 40),
          photoURL: sanitizeSafeHttpUrl(profPhoto),
          country: profCountry.trim().slice(0, 80) || 'Nigeria',
          state: profState.trim().slice(0, 80) || 'Kano',
          city: profCity.trim().slice(0, 80) || 'Kano City',
          bio: profBio.trim().slice(0, 600),
          suspended: myProfile?.suspended ?? false,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );
      setShowProfileModal(false);
      showToast('FM Profile saved');
      void loadDirectory();
    } catch {
      showToast('Could not save profile.');
    }
  };

  const handleSubmitReport = async () => {
    if (!user || !reportTarget) {
      showToast('Sign in to submit a report.');
      return;
    }
    try {
      const rid = toFirestoreSafeId(`rep_${Date.now()}_${user.uid.slice(0, 6)}`);
      await setDoc(doc(db, 'fmReports', rid), {
        reporterUid: user.uid,
        targetType: reportTarget.type,
        targetId: toFirestoreSafeId(reportTarget.id),
        targetLabel: reportTarget.label.slice(0, 140),
        reason: repReason.slice(0, 120),
        details: repDetails.trim().slice(0, 800),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setReportTarget(null);
      setRepDetails('');
      showToast('Report submitted for Super Admin review.');
    } catch {
      showToast('Could not submit report.');
    }
  };

  if (selectedStation) {
    const activeLive = liveBroadcasts.find((b) => b.stationId === selectedStation.stationId);
    return (
      <div className="max-w-3xl mx-auto">
        <FmStationProfileView
          station={selectedStation}
          liveBroadcast={activeLive}
          onBack={() => setSelectedStation(null)}
          onOpenReport={(t) => setReportTarget(t)}
        />
      </div>
    );
  }

  const primaryCats = FM_CATEGORIES.slice(0, 4);
  const displayedCats = showAllCats ? FM_CATEGORIES : primaryCats;

  const findLiveForStation = (stationId: string): FmBroadcast | undefined =>
    liveBroadcasts.find((b) => b.stationId === stationId);

  return (
    <div className="max-w-5xl mx-auto space-y-4 pb-16">
      {/* Main Mirror Frame: Deep Emerald Mosque Header + Golden Waveform LIVE AUDIO Banner */}
      <section className="rounded-[28px] overflow-hidden border-[3px] border-[#FACC15]/85 shadow-2xl bg-[#F5F7F2]">
        {/* Top Brand Mosque Header */}
        <div className="relative bg-[#044726] text-white px-4 pt-3.5 pb-3 overflow-hidden">
          <img
            src={FM_MOSQUE_BANNER}
            alt=""
            className="absolute inset-0 w-full h-full object-cover opacity-40 object-top pointer-events-none"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#044726]/80 via-[#044726]/55 to-[#044726]/85 pointer-events-none" />

          <div className="relative z-10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl border-2 border-[#FACC15] overflow-hidden shadow-md shrink-0">
                <img src={FM_MOSQUE_BANNER} alt="Ummah Connect" className="w-full h-full object-cover" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg sm:text-2xl font-extrabold tracking-wide leading-tight truncate drop-shadow">
                  UMMAH CONNECT
                </h1>
                <p className="text-[11px] sm:text-xs font-bold italic text-[#FACC15] leading-tight truncate">
                  One Ummah, One Platform
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void toggleRadioShortcut()}
                aria-label={shortcutPinned ? 'Remove Live Radio notification shortcut' : 'Pin Live Radio shortcut to notification bar'}
                title={shortcutPinned ? 'Shortcut pinned in notification bar (tap to unpin)' : 'Pin Live Radio shortcut to phone notification bar'}
                className={`h-10 px-3 rounded-full border text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer transition-all ${
                  shortcutPinned
                    ? 'bg-[#FACC15] text-[#043D20] border-[#FACC15] shadow-md'
                    : 'bg-white/15 hover:bg-white/25 text-white border-white/25'
                }`}
              >
                {shortcutPinned ? <BellRing className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
                <span className="hidden sm:inline">{shortcutPinned ? 'Pinned' : 'Pin Shortcut'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowNotifDrawer(true)}
                aria-label="Notifications"
                className="relative w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadNotifCount > 0 && (
                  <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#E11D48] text-white text-[10px] font-extrabold flex items-center justify-center shadow">
                    {unreadNotifCount}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!user) {
                    setRoute('profile');
                  } else {
                    setShowProfileModal(true);
                  }
                }}
                aria-label="FM Settings & Profile"
                className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 flex items-center justify-center cursor-pointer"
              >
                <Settings className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        {/* Sweeping LIVE AUDIO Waveform Hero Banner */}
        <div className="relative h-28 sm:h-32 overflow-hidden bg-[#044726] border-y-2 border-[#FACC15]/70 flex items-center justify-center px-4">
          <img
            src={FM_RADIO_HERO}
            alt="Live audio waveform"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-black/15 via-transparent to-black/30 pointer-events-none" />

          <div className="relative z-10 flex items-center gap-3 sm:gap-5">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-full bg-[#043D20]/70 border-2 border-[#FACC15] flex items-center justify-center shadow-lg">
              <Mic className="w-8 h-8 sm:w-9 sm:h-9 text-white drop-shadow" />
            </div>
            <div className="text-center">
              <div className="inline-flex items-center px-5 py-1.5 rounded-2xl bg-gradient-to-b from-[#FF2A2A] to-[#B91C1C] border-2 border-red-200/80 shadow-[0_4px_20px_rgba(239,68,68,0.6)]">
                <span className="text-xl sm:text-3xl font-extrabold text-white tracking-wide leading-none drop-shadow">
                  LIVE AUDIO
                </span>
              </div>
              <p className="text-xs sm:text-sm font-extrabold text-white mt-1.5 tracking-wide drop-shadow">
                Listen • Enjoy • Learn
              </p>
            </div>
          </div>
        </div>

        {/* Internal Navigation Pills: Live Audio | Stations | Recordings | Studio | Admin */}
        <div className="bg-[#044726] px-3 py-2 flex items-center justify-center gap-1.5 overflow-x-auto border-b border-[#FACC15]/40">
          {[
            { id: 'live' as FmSubTab, label: `Live Audio (${liveBroadcasts.length})`, icon: Radio },
            { id: 'stations' as FmSubTab, label: 'Stations', icon: Users },
            { id: 'recordings' as FmSubTab, label: 'Previous Broadcasts', icon: History },
            { id: 'studio' as FmSubTab, label: myStation ? 'My Studio' : 'Become Broadcaster', icon: Mic },
            ...(isAdmin ? [{ id: 'admin' as FmSubTab, label: 'Super Admin', icon: ShieldCheck }] : []),
          ].map((t) => {
            const Icon = t.icon;
            const active = subTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#FACC15] text-[#043D20] shadow-sm'
                    : 'text-emerald-100 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body Content */}
        <div className="p-3.5 sm:p-5 space-y-3.5 text-slate-900">
          {/* Search Bar + Filter Circle Button (Shown on discovery tabs) */}
          {(subTab === 'live' || subTab === 'stations' || subTab === 'recordings') && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search station, programme..."
                    className="w-full h-11 pl-10 pr-4 rounded-full bg-[#ECEEE9] border border-slate-200 text-sm text-slate-900 placeholder:text-slate-500 focus:bg-white focus:border-[#044726] focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setShowFilters((v) => !v)}
                  aria-label="Filter stations"
                  className="w-11 h-11 rounded-full bg-[#044726] hover:bg-[#0A5C32] text-white flex items-center justify-center shadow-sm shrink-0 cursor-pointer"
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </button>
              </div>

              {showFilters && (
                <div className="grid grid-cols-2 gap-2 p-3 bg-white rounded-2xl border border-emerald-100">
                  <input
                    value={countryFilter}
                    onChange={(e) => setCountryFilter(e.target.value)}
                    placeholder="Filter by country…"
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                  />
                  <input
                    value={stateFilter}
                    onChange={(e) => setStateFilter(e.target.value)}
                    placeholder="Filter by state…"
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs"
                  />
                </div>
              )}

              {/* Category Chips Row */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`px-4 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                    selectedCategory === 'all'
                      ? 'bg-[#044726] text-white border-[#044726]'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
                  }`}
                >
                  All
                </button>
                {displayedCats.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setSelectedCategory(cat.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer border transition-colors ${
                      selectedCategory === cat.id
                        ? 'bg-[#044726] text-white border-[#044726]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50'
                    }`}
                  >
                    {cat.shortLabel}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setShowAllCats((v) => !v)}
                  className="px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer bg-white text-slate-700 border border-slate-200 inline-flex items-center gap-1"
                >
                  {showAllCats ? 'Less' : 'More'}
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showAllCats ? 'rotate-180' : ''}`} />
                </button>
              </div>
            </div>
          )}

          {/* TAB 1: LIVE AUDIO — Mirrors Screen 1 Cards */}
          {subTab === 'live' && (
            <div className="space-y-3">
              {filteredLive.length === 0 ? (
                <div className="bg-white rounded-3xl border border-emerald-100 p-8 text-center space-y-3 shadow-xs">
                  <div className="w-16 h-16 rounded-full bg-emerald-50 border-2 border-[#044726]/20 flex items-center justify-center mx-auto">
                    <Radio className="w-8 h-8 text-[#044726]" />
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">
                    {liveBroadcasts.length === 0 ? 'No Stations Live Right Now' : 'No Matching Live Broadcasts'}
                  </h3>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    As soon as an approved broadcaster taps <strong>START LIVE BROADCAST</strong>, their station appears here automatically in real time. Browse Previous Broadcasts or apply to launch your own radio station below.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setSubTab('recordings')}
                      className="px-4 py-2 rounded-full bg-[#044726] text-white text-xs font-extrabold cursor-pointer"
                    >
                      Browse Previous Broadcasts
                    </button>
                    {stations.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSubTab('stations')}
                        className="px-4 py-2 rounded-full bg-emerald-100 text-emerald-900 text-xs font-extrabold cursor-pointer"
                      >
                        Explore Stations ({stations.length})
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  {filteredLive.map((bc, idx) => {
                    const catMeta = getCategoryMeta(bc.category);
                    const matchedStation = stations.find((s) => s.stationId === bc.stationId);
                    return (
                      <div
                        key={bc.broadcastId}
                        className="bg-white rounded-2xl border border-emerald-100/90 p-3 flex items-center gap-3 shadow-sm hover:shadow-md transition-shadow"
                      >
                        {/* Left Square Logo with LIVE / ON AIR badge */}
                        <button
                          type="button"
                          onClick={() => matchedStation && setSelectedStation(matchedStation)}
                          className="relative shrink-0 cursor-pointer"
                        >
                          <FmStationLogo
                            name={bc.stationName}
                            logoUrl={bc.stationLogoUrl}
                            shape="square"
                            size="md"
                          />
                          <div className="absolute top-1 left-1">
                            <FmLiveBadge
                              variant={
                                bc.status === 'paused'
                                  ? 'paused'
                                  : idx % 4 === 3
                                  ? 'on_air'
                                  : 'live'
                              }
                              size="xs"
                            />
                          </div>
                        </button>

                        {/* Center Details */}
                        <button
                          type="button"
                          onClick={() => matchedStation && setSelectedStation(matchedStation)}
                          className="min-w-0 flex-1 text-left cursor-pointer"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm sm:text-base font-extrabold text-slate-900 leading-tight truncate">
                              {bc.stationName}
                            </h3>
                            <FmSignalBars active={bc.status === 'live'} className="shrink-0 mt-0.5" />
                          </div>
                          <p className="text-xs italic font-bold text-[#0F7B38] truncate mt-0.5">
                            {bc.title}
                          </p>
                          <p className="text-[11px] font-medium text-slate-700 inline-flex items-center gap-1 mt-0.5 truncate max-w-full">
                            <UserIcon className="w-3 h-3 text-[#044726] shrink-0" />
                            <span className="truncate">{bc.hostName}</span>
                          </p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className="text-[11px] font-bold text-slate-800 inline-flex items-center gap-1">
                              <Users className="w-3 h-3 text-[#0F7B38]" />
                              {formatListenerCount(bc.listenerCount)} Listeners
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${catMeta.badgeClass}`}>
                              {catMeta.shortLabel}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 inline-flex items-center gap-1 mt-0.5 truncate max-w-full">
                            <MapPin className="w-3 h-3 text-[#044726] shrink-0" />
                            <span className="truncate">{bc.country} • {bc.state}</span>
                          </p>
                        </button>

                        {/* Right Big Vibrant Green Circular Play Button */}
                        <div className="flex flex-col items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => void playLiveBroadcast(bc, true)}
                            aria-label={`Listen live to ${bc.stationName}`}
                            className="w-14 h-14 rounded-full bg-gradient-to-b from-[#22D63B] to-[#0E9A27] hover:brightness-105 text-white flex items-center justify-center border-[3px] border-[#BBF7D0] shadow-[0_4px_14px_rgba(22,163,74,0.45)] active:scale-95 transition-all cursor-pointer"
                          >
                            <Play className="w-6 h-6 fill-white ml-0.5" />
                          </button>
                          <span className="text-[10px] font-extrabold text-slate-800 whitespace-nowrap">
                            Listen Now
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: STATIONS DIRECTORY */}
          {subTab === 'stations' && (
            <div className="space-y-3">
              {filteredStations.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-emerald-200 p-8 text-center text-xs text-slate-500">
                  No approved stations match your search yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredStations.map((st) => {
                    const liveBc = findLiveForStation(st.stationId);
                    const catMeta = getCategoryMeta(st.category);
                    return (
                      <div
                        key={st.stationId}
                        className="bg-white rounded-2xl border border-emerald-100 p-3 flex items-center gap-3 shadow-xs hover:shadow-md transition-shadow"
                      >
                        <FmStationLogo name={st.name} logoUrl={st.logoUrl} shape="square" size="md" />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <h3 className="text-sm font-extrabold truncate">{st.name}</h3>
                            {liveBc && <FmLiveBadge variant="live" size="xs" />}
                          </div>
                          <p className="text-xs italic font-semibold text-[#0F7B38] truncate">@{st.username}</p>
                          <div className="flex items-center gap-2 mt-1 flex-wrap">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${catMeta.badgeClass}`}>
                              {catMeta.shortLabel}
                            </span>
                            <span className="text-[11px] text-slate-600">{formatListenerCount(st.followersCount)} followers</span>
                          </div>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">{st.city}, {st.state}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedStation(st)}
                          className="px-3.5 py-2 rounded-full bg-[#044726] text-white text-xs font-extrabold cursor-pointer shrink-0"
                        >
                          Open
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: PREVIOUS BROADCASTS (Recordings Archive) */}
          {subTab === 'recordings' && (
            <div className="space-y-2.5">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#044726]" />
                <h2 className="text-sm font-extrabold text-slate-900">Previous Broadcasts</h2>
              </div>
              {filteredRecordings.length === 0 ? (
                <div className="bg-white rounded-2xl border border-dashed border-emerald-200 p-8 text-center text-xs text-slate-500">
                  Recorded programmes will appear here automatically after broadcasters end their live shows.
                </div>
              ) : (
                filteredRecordings.map((rec) => {
                  const allowDl = rec.permission === 'public_download' || rec.hostUid === user?.uid;
                  return (
                    <div
                      key={rec.recordingId}
                      className="bg-white rounded-2xl border border-emerald-100 p-3 flex items-center gap-3 shadow-xs"
                    >
                      <img
                        src={sanitizeSafeHttpUrl(rec.coverUrl) || FM_MOSQUE_BANNER}
                        alt=""
                        className="w-20 h-16 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="text-sm font-extrabold text-slate-900 truncate">{rec.title}</div>
                        <div className="text-[11px] font-semibold text-[#0F7B38] truncate">{rec.stationName}</div>
                        <div className="text-[10.5px] text-slate-500 truncate">
                          {rec.dateLabel} • {rec.startTimeLabel} – {rec.endTimeLabel} ({formatDurationShort(rec.durationSeconds)})
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => void playRecording(rec, true)}
                            className="px-3 py-1 rounded-full bg-[#13B02D] hover:bg-[#16A34A] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Play className="w-3 h-3 fill-white" /> Play
                          </button>
                          {allowDl && (
                            <button
                              type="button"
                              onClick={() => void downloadRecording(rec)}
                              className="px-3 py-1 rounded-full bg-[#1D63D8] hover:bg-[#1D4ED8] text-white text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3 h-3" /> Download
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => shareItem(rec.title, `Listen on ${rec.stationName}`)}
                            className="px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <Share2 className="w-3 h-3" /> Share
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 4: BROADCASTER STUDIO OR APPLICATION STATUS */}
          {subTab === 'studio' && (
            myStation && (myApplication?.status === 'approved' || isAdmin) ? (
              <FmBroadcasterStudioView
                station={myStation}
                onStationUpdated={(next) => {
                  setStations((prev) => prev.map((s) => (s.stationId === next.stationId ? next : s)));
                }}
              />
            ) : (
              <div className="bg-white rounded-3xl border border-emerald-100 p-6 text-center space-y-4">
                <div className="w-16 h-16 rounded-2xl bg-[#044726] text-[#FACC15] flex items-center justify-center mx-auto shadow-md">
                  <Mic className="w-8 h-8" />
                </div>
                <div>
                  <h3 className="text-lg font-extrabold text-slate-900">Launch Your Own Radio Station</h3>
                  <p className="text-xs text-slate-600 max-w-md mx-auto mt-1">
                    Broadcast live from your phone microphone to listeners worldwide, archive recordings automatically, and build a dedicated radio channel.
                  </p>
                </div>

                {myApplication ? (
                  <div className={`max-w-md mx-auto p-4 rounded-2xl border text-left space-y-1.5 ${
                    myApplication.status === 'pending'
                      ? 'bg-amber-50 border-amber-200 text-amber-950'
                      : myApplication.status === 'approved'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                      : 'bg-rose-50 border-rose-200 text-rose-950'
                  }`}>
                    <div className="text-xs font-extrabold uppercase">Application Status: {myApplication.status}</div>
                    <div className="text-sm font-bold">{myApplication.stationName} (@{myApplication.stationUsername})</div>
                    {myApplication.reviewNote && <p className="text-xs">{myApplication.reviewNote}</p>}
                    {myApplication.status === 'rejected' && (
                      <button type="button" onClick={handleOpenApply} className="mt-2 px-4 py-1.5 rounded-full bg-[#044726] text-white text-xs font-bold cursor-pointer">
                        Re-Apply
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleOpenApply}
                    className="px-6 py-3 rounded-full bg-gradient-to-b from-[#FDE047] to-[#EAB308] text-[#043D20] text-sm font-extrabold shadow-md hover:brightness-105 cursor-pointer"
                  >
                    APPLY TO BECOME A BROADCASTER
                  </button>
                )}
              </div>
            )
          )}

          {/* TAB 5: SUPER ADMIN */}
          {subTab === 'admin' && isAdmin && <FmAdminPanelView />}
        </div>

        {/* Bottom Emerald + Gold CTA Banner — Mirrors Attached Screen 1 */}
        {!myStation && (
          <div className="bg-gradient-to-r from-[#044726] via-[#0B6B38] to-[#044726] border-t-2 border-[#FACC15]/80 px-4 py-3 flex items-center justify-between gap-3 text-white">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-black/25 border border-[#FACC15]/60 flex items-center justify-center shrink-0">
                <Radio className="w-5 h-5 text-[#FACC15]" />
              </div>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold truncate">Start Your Own Radio Station</div>
                <div className="text-[11px] text-emerald-100 truncate">Apply to become a broadcaster</div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleOpenApply}
              className="px-4 py-2 rounded-full bg-gradient-to-b from-[#FDE047] to-[#EAB308] hover:brightness-105 text-[#043D20] text-xs font-extrabold whitespace-nowrap shadow cursor-pointer shrink-0"
            >
              Apply Now »
            </button>
          </div>
        )}
      </section>

      {/* Notifications Drawer */}
      {showNotifDrawer && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" role="dialog" aria-label="FM Notifications">
          <div className="w-full max-w-md bg-white rounded-3xl p-5 space-y-3 text-slate-900 shadow-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#044726] flex items-center gap-2">
                <Bell className="w-5 h-5" /> Notifications
              </h3>
              <div className="flex items-center gap-2">
                {unreadNotifCount > 0 && (
                  <button type="button" onClick={() => void markAllNotificationsRead()} className="text-[11px] font-bold text-[#0F7B38] cursor-pointer">Mark all read</button>
                )}
                <button type="button" onClick={() => setShowNotifDrawer(false)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
              </div>
            </div>
            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No notifications yet. Follow stations to get live alerts!</p>
            ) : (
              notifications.map((n) => (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => void markNotificationRead(n.id)}
                  className={`w-full text-left p-3 rounded-2xl border cursor-pointer ${n.read ? 'bg-white border-slate-100' : 'bg-emerald-50 border-emerald-200'}`}
                >
                  <div className="text-xs font-extrabold">{n.title}</div>
                  <div className="text-[11px] text-slate-600 mt-0.5">{n.body}</div>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* APPLY TO BECOME A BROADCASTER MODAL */}
      {showApplyModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-label="Apply to become a broadcaster">
          <div className="w-full max-w-lg bg-white rounded-3xl p-5 sm:p-6 space-y-3.5 text-slate-900 shadow-2xl my-auto max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-extrabold text-[#044726]">APPLY TO BECOME A BROADCASTER</h3>
              <button type="button" onClick={() => setShowApplyModal(false)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input value={appStationName} onChange={(e) => setAppStationName(e.target.value)} placeholder="Radio Station Name *" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input value={appUsername} onChange={(e) => setAppUsername(e.target.value)} placeholder="Preferred @username *" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <select value={appCategory} onChange={(e) => setAppCategory(e.target.value)} className="px-3 py-2 rounded-xl border border-slate-300 text-sm bg-white">
                {FM_CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
              <input value={appLogoUrl} onChange={(e) => setAppLogoUrl(e.target.value)} placeholder="Station Logo URL (optional)" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input value={appCountry} onChange={(e) => setAppCountry(e.target.value)} placeholder="Country *" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input value={appState} onChange={(e) => setAppState(e.target.value)} placeholder="State *" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input value={appCity} onChange={(e) => setAppCity(e.target.value)} placeholder="City *" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
              <input value={appContact} onChange={(e) => setAppContact(e.target.value)} placeholder="Contact phone / email *" className="px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            </div>
            <textarea value={appDesc} onChange={(e) => setAppDesc(e.target.value)} rows={3} placeholder="Station description & planned programmes *" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-sm" />
            <label className="flex items-start gap-2 text-xs text-slate-600 cursor-pointer">
              <input type="checkbox" checked={appRulesAccepted} onChange={(e) => setAppRulesAccepted(e.target.checked)} className="mt-0.5 accent-[#0B5D3B]" />
              <span>{DEFAULT_BROADCASTING_RULES}</span>
            </label>
            <button
              type="button"
              disabled={submittingApp}
              onClick={() => void handleSubmitApplication()}
              className="w-full py-3 rounded-2xl bg-[#044726] hover:bg-[#0A5C32] text-white text-sm font-extrabold cursor-pointer disabled:opacity-60"
            >
              {submittingApp ? 'Submitting…' : 'Submit Broadcaster Application'}
            </button>
          </div>
        </div>
      )}

      {/* EXTENDED FM PROFILE MODAL */}
      {showProfileModal && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-label="FM Profile">
          <div className="w-full max-w-md bg-white rounded-3xl p-5 space-y-3 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-2">
              <h3 className="text-base font-extrabold text-[#044726]">Listener / Broadcaster Profile</h3>
              <button type="button" onClick={() => setShowProfileModal(false)} className="p-1 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <input value={profFullName} onChange={(e) => setProfFullName(e.target.value)} placeholder="Full name" className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              <input value={profUsername} onChange={(e) => setProfUsername(e.target.value)} placeholder="Username" className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              <input value={profPhone} onChange={(e) => setProfPhone(e.target.value)} placeholder="Phone number" className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              <input value={profCountry} onChange={(e) => setProfCountry(e.target.value)} placeholder="Country" className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              <input value={profState} onChange={(e) => setProfState(e.target.value)} placeholder="State" className="px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              <input value={profCity} onChange={(e) => setProfCity(e.target.value)} placeholder="City" className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              <input value={profPhoto} onChange={(e) => setProfPhoto(e.target.value)} placeholder="Profile photo URL (optional)" className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs" />
              <textarea value={profBio} onChange={(e) => setProfBio(e.target.value)} rows={2} placeholder="Short biography" className="col-span-2 px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            </div>
            <button type="button" onClick={() => void handleSaveProfile()} className="w-full py-2.5 rounded-xl bg-[#044726] text-white text-xs font-extrabold cursor-pointer">Save Profile</button>
          </div>
        </div>
      )}

      {/* ABUSE REPORT MODAL */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4" role="dialog" aria-label="Report content">
          <div className="w-full max-w-sm bg-white rounded-3xl p-5 space-y-3 text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-rose-700 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4" /> Report {reportTarget.type}
              </h3>
              <button type="button" onClick={() => setReportTarget(null)} className="p-1 cursor-pointer"><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-slate-600 font-semibold">{reportTarget.label}</p>
            <select value={repReason} onChange={(e) => setRepReason(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white">
              <option>Inappropriate content</option>
              <option>Hate speech or harassment</option>
              <option>Misinformation</option>
              <option>Copyright violation</option>
              <option>Technical abuse / spam</option>
            </select>
            <textarea value={repDetails} onChange={(e) => setRepDetails(e.target.value)} rows={2} placeholder="Additional details (optional)" className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs" />
            <button type="button" onClick={() => void handleSubmitReport()} className="w-full py-2.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer">Submit Report</button>
          </div>
        </div>
      )}
    </div>
  );
}
