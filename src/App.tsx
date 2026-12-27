import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  ChevronUp,
  Clapperboard,
  Download,
  Headphones,
  Home,
  Library,
  MessageSquareText,
  Moon,
  Pause,
  Play,
  Radio,
  Repeat,
  Repeat1,
  SkipForward,
  User,
  Video,
  Volume1,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { Suspense, useState } from 'react';
import { AppProvider, ActiveRoute, useApp } from './context/AppContext';
import { AudioPlayerProvider, useAudioPlayer } from './context/AudioPlayerContext';
import { FmPlayerProvider, useFmPlayer } from './context/FmPlayerContext';
import { PrayerNotificationProvider } from './context/PrayerNotificationContext';
import { PrayerAlertOverlay } from './components/PrayerAlertOverlay';
import { ErrorBoundary } from './components/ErrorBoundary';
import { BrandEmblem } from './components/IslamicPatterns';
import { FmPlayerBar } from './components/fm/FmPlayerBar';
import { AudioFullScreenPlayer } from './components/audio/AudioFullScreenPlayer';
import { AudioArtwork } from './components/audio/AudioPlayerArtwork';
import { HomeView } from './components/HomeView';
import { TRANSLATIONS } from './lib/i18n';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';

import { lazyWithRetry } from './lib/lazyWithRetry';

const LiveFmView = lazyWithRetry(() => import('./components/fm/LiveFmView').then((m) => ({ default: m.LiveFmView })));
const FbLiveView = lazyWithRetry(() => import('./components/fblive/FbLiveView').then((m) => ({ default: m.FbLiveView })));
const QuranView = lazyWithRetry(() => import('./components/QuranView').then((m) => ({ default: m.QuranView })));
const AudioView = lazyWithRetry(() => import('./components/AudioView').then((m) => ({ default: m.AudioView })));
const QuranVideoRecitationView = lazyWithRetry(() => import('./components/QuranVideoRecitationView').then((m) => ({ default: m.QuranVideoRecitationView })));
const RecitationCoachView = lazyWithRetry(() => import('./components/RecitationCoachView').then((m) => ({ default: m.RecitationCoachView })));
const InheritanceView = lazyWithRetry(() => import('./components/InheritanceView').then((m) => ({ default: m.InheritanceView })));
const ZakatView = lazyWithRetry(() => import('./components/ZakatView').then((m) => ({ default: m.ZakatView })));
const AskAiView = lazyWithRetry(() => import('./components/AskAiView').then((m) => ({ default: m.AskAiView })));
const AzkarView = lazyWithRetry(() => import('./components/AzkarView').then((m) => ({ default: m.AzkarView })));
const PrayersView = lazyWithRetry(() => import('./components/PrayersView').then((m) => ({ default: m.PrayersView })));
const QiblaView = lazyWithRetry(() => import('./components/QiblaView').then((m) => ({ default: m.QiblaView })));
const CalendarView = lazyWithRetry(() => import('./components/DailyAndCalendarView').then((m) => ({ default: m.CalendarView })));
const DailyView = lazyWithRetry(() => import('./components/DailyAndCalendarView').then((m) => ({ default: m.DailyView })));
const LibraryView = lazyWithRetry(() => import('./components/LibraryView').then((m) => ({ default: m.LibraryView })));
const ProfileView = lazyWithRetry(() => import('./components/ProfileView').then((m) => ({ default: m.ProfileView })));
const AdminDashboardView = lazyWithRetry(() => import('./components/AdminDashboardView').then((m) => ({ default: m.AdminDashboardView })));
const HifzView = lazyWithRetry(() => import('./components/HifzView').then((m) => ({ default: m.HifzView })));
const LiveTeacherView = lazyWithRetry(() => import('./components/LiveTeacherView').then((m) => ({ default: m.LiveTeacherView })));
const CoursesView = lazyWithRetry(() => import('./components/CoursesView').then((m) => ({ default: m.CoursesView })));
const MasjidLocatorView = lazyWithRetry(() => import('./components/MasjidLocatorView').then((m) => ({ default: m.MasjidLocatorView })));
const FamilyEducationView = lazyWithRetry(() => import('./components/FamilyEducationView').then((m) => ({ default: m.FamilyEducationView })));

function BackgroundAudioMiniBar() {
  const { route } = useApp();
  const { activeMedia: fmActiveMedia } = useFmPlayer();
  const {
    currentTrack,
    playing,
    progress,
    duration,
    repeatMode,
    cycleRepeatMode,
    volume,
    muted,
    setVolume,
    toggleMute,
    hasActivated,
    miniBarVisible,
    setFullScreenOpen,
    togglePlay,
    nextSurah,
    dismissMiniPlayer,
  } = useAudioPlayer();

  // Keep mini-player visible whenever audio has been activated and isn't dismissed (avoid overlapping open Live FM bar)
  if (!hasActivated || !miniBarVisible || fmActiveMedia) return null;
  // On Audio view on desktop we already have the full Now Playing controls; still show compact bar on mobile just like screenshot when playing
  const hideOnDesktopAudio = route === 'audio' ? 'md:hidden' : '';

  const totalDur = duration > 0 ? duration : currentTrack.durationSeconds ?? 0;
  const pct = totalDur > 0 ? Math.min(100, Math.max(0, (progress / totalDur) * 100)) : 0;

  return (
    <div
      className={`fixed left-2 right-2 bottom-[66px] md:left-auto md:right-5 md:bottom-5 md:w-[440px] z-40 rounded-2xl bg-gradient-to-r from-[#071A34] via-[#06243D] to-[#071A34] border border-[#FACC15]/80 shadow-2xl text-white overflow-hidden no-print ${hideOnDesktopAudio}`}
    >
      <div className="px-2.5 py-2 flex items-center gap-2.5">
        <button
          type="button"
          onClick={() => setFullScreenOpen(true)}
          aria-label="Expand full audio player"
          className="p-1 rounded-lg hover:bg-white/10 text-emerald-200 cursor-pointer shrink-0"
          title="Expand Full Player"
        >
          <ChevronUp className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={() => setFullScreenOpen(true)}
          className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer group"
          title="Open Full Audio Player"
        >
          <AudioArtwork
            src={currentTrack.coverUrl}
            category={currentTrack.category}
            alt={currentTrack.title}
            className="w-10 h-10 shrink-0 border border-[#FACC15]/45"
            rounded="rounded-xl"
          />
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-baseline gap-1.5 min-w-0">
              <span className="text-xs font-extrabold truncate group-hover:text-[#FACC15] transition-colors">
                {currentTrack.title}
              </span>
              <span className="text-[10px] text-emerald-200/80 truncate hidden sm:inline">
                • {currentTrack.speaker}
              </span>
            </div>
            <div className="text-[10px] text-emerald-200/80 truncate sm:hidden">
              {currentTrack.speaker}
            </div>
            <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#22C55E] to-[#4ADE80] transition-all"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => void togglePlay()}
            aria-label={playing ? 'Pause audio' : 'Play audio'}
            className="uc-audio-play-glow w-9 h-9 rounded-full text-white flex items-center justify-center cursor-pointer"
          >
            {playing ? (
              <Pause className="w-4 h-4 fill-current" />
            ) : (
              <Play className="w-4 h-4 ml-0.5 fill-current" />
            )}
          </button>

          <button
            type="button"
            onClick={nextSurah}
            aria-label="Next track"
            className="p-1.5 rounded-lg hover:bg-white/15 text-white cursor-pointer"
          >
            <SkipForward className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={cycleRepeatMode}
            aria-label={`Repeat mode: ${repeatMode === 'all' ? 'Repeat All' : repeatMode === 'one' ? 'Repeat One' : 'Off'}`}
            title="Cycle repeat: Off / Repeat All / Repeat One"
            className={`hidden sm:inline-flex p-1.5 rounded-lg cursor-pointer ${
              repeatMode !== 'off'
                ? 'bg-[#0B5D3B] text-[#FACC15]'
                : 'hover:bg-white/15 text-slate-300'
            }`}
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="w-3.5 h-3.5" />
            ) : (
              <Repeat className="w-3.5 h-3.5" />
            )}
          </button>

          <div className="hidden md:flex items-center gap-1 pl-0.5">
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted || volume === 0 ? 'Unmute audio' : 'Mute audio'}
              className="p-1 rounded-lg hover:bg-white/15 text-[#FACC15] cursor-pointer"
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-3.5 h-3.5" />
              ) : volume < 0.5 ? (
                <Volume1 className="w-3.5 h-3.5" />
              ) : (
                <Volume2 className="w-3.5 h-3.5" />
              )}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={muted ? 0 : volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Mini player volume"
              className="w-14 accent-[#22C55E] cursor-pointer"
            />
          </div>

          <button
            type="button"
            onClick={dismissMiniPlayer}
            aria-label="Stop and close mini player"
            className="p-1 rounded-lg hover:bg-white/15 text-slate-300 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

function AppShell() {
  const { route, setRoute, goBack, prefs, toast, user, setPreferredAuthMode } = useApp();
  const [fmReportTarget, setFmReportTarget] = useState<{
    type: 'broadcast' | 'station' | 'recording';
    id: string;
    label: string;
  } | null>(null);
  const t = TRANSLATIONS[prefs.language];
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const backLabel = prefs.language === 'ar' ? 'رجوع' : prefs.language === 'ha' ? 'Koma Baya' : 'Back';
  const homeLabel = prefs.language === 'ar' ? 'الرئيسية' : prefs.language === 'ha' ? 'Gida' : 'Home';
  const BackIcon = prefs.language === 'ar' ? ArrowRight : ArrowLeft;
  const liveLabel = prefs.language === 'ar' ? 'البث' : prefs.language === 'ha' ? 'Live FM' : 'Live Audio';

  const audioLabel = prefs.language === 'ar' ? 'الصوت' : prefs.language === 'ha' ? 'Audio' : 'Audio';
  const videoLabel = prefs.language === 'ar' ? 'فيديو' : prefs.language === 'ha' ? 'Bidiyo' : 'Video';
  const mobileLiveLabel = prefs.language === 'ar' ? 'البث' : prefs.language === 'ha' ? 'Live FM' : 'Live FM';
  const fbLiveLabel = prefs.language === 'ar' ? 'فيسبوك لايف' : prefs.language === 'ha' ? 'FB Live' : 'FB Live';

  const navTabs: { id: ActiveRoute; label: string; icon: React.ComponentType<{ className?: string }>; match?: ActiveRoute[] }[] = [
    { id: 'home', label: t.navHome, icon: Home },
    { id: 'quran', label: t.navQuran, icon: BookOpen, match: ['quran', 'audio', 'video-quran', 'recitation', 'hifz', 'teachers'] },
    { id: 'live-fm', label: liveLabel, icon: Radio },
    { id: 'prayers', label: t.navWorship, icon: Moon, match: ['prayers', 'azkar', 'qibla', 'calendar', 'daily', 'inheritance', 'zakat', 'masjids'] },
    { id: 'ai', label: t.navAi, icon: MessageSquareText },
    { id: 'library', label: t.navLibrary, icon: Library, match: ['library', 'courses', 'family'] },
    { id: 'profile', label: t.navProfile, icon: User, match: ['profile', 'admin'] },
    { id: 'fb-live', label: fbLiveLabel, icon: Video },
  ];

  const mobileTabs: { id: ActiveRoute; label: string; icon: React.ComponentType<{ className?: string }>; match?: ActiveRoute[] }[] = [
    { id: 'home', label: t.navHome, icon: Home },
    { id: 'quran', label: t.navQuran, icon: BookOpen, match: ['quran', 'recitation', 'hifz', 'teachers'] },
    { id: 'audio', label: audioLabel, icon: Headphones },
    { id: 'video-quran', label: videoLabel, icon: Clapperboard },
    { id: 'live-fm', label: mobileLiveLabel, icon: Radio },
    { id: 'fb-live', label: fbLiveLabel, icon: Video },
  ];

  const isActive = (tab: (typeof navTabs)[number]) =>
    tab.match ? tab.match.includes(route) : route === tab.id;

  const renderContent = () => {
    switch (route) {
      case 'quran': return <QuranView />;
      case 'audio': return <AudioView />;
      case 'video-quran': return <QuranVideoRecitationView />;
      case 'recitation': return <RecitationCoachView />;
      case 'inheritance': return <InheritanceView />;
      case 'zakat': return <ZakatView />;
      case 'azkar': return <AzkarView />;
      case 'ai': return <AskAiView />;
      case 'library': return <LibraryView />;
      case 'qibla': return <QiblaView />;
      case 'prayers': return <PrayersView />;
      case 'daily': return <DailyView />;
      case 'calendar': return <CalendarView />;
      case 'hifz': return <HifzView />;
      case 'teachers': return <LiveTeacherView />;
      case 'courses': return <CoursesView />;
      case 'masjids': return <MasjidLocatorView />;
      case 'family': return <FamilyEducationView />;
      case 'live-fm':
        return (
          <LiveFmView
            externalReportTarget={fmReportTarget}
            onClearExternalReport={() => setFmReportTarget(null)}
          />
        );
      case 'fb-live': return <FbLiveView />;
      case 'profile': return <ProfileView />;
      case 'admin': return <AdminDashboardView />;
      default: return <HomeView />;
    }
  };

  return (
    <div className="min-h-screen uc-bg-canvas flex flex-col">
      {/* Unified Sticky Top Stack: Centralized Uppercase Header + Mini Audio Player + Prayer Alerts */}
      <div className="sticky top-0 z-30 no-print">
        <header className="uc-surface border-b uc-border backdrop-blur-md">
          {/* Centered Brand Heading Row */}
          <div className="max-w-7xl mx-auto px-4 md:px-6 h-14 md:h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex items-center justify-start">
              {!isInstalled && isInstallable && (
                <button
                  onClick={install}
                  className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg uc-surface-alt text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" /> {t.installApp}
                </button>
              )}
            </div>

            <button
              onClick={() => setRoute('home')}
              className="flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BrandEmblem className="w-8 h-8 md:w-9 md:h-9 shrink-0" />
              <span
                className="text-base sm:text-lg md:text-2xl font-extrabold tracking-widest uppercase text-center"
                style={{ color: 'var(--uc-primary)' }}
              >
                UMMAH CONNECT
              </span>
            </button>

            <div className="flex items-center justify-end">
              <button
                onClick={() => {
                  if (!user) setPreferredAuthMode('signup');
                  setRoute('profile');
                }}
                className="px-3.5 sm:px-4 py-2 rounded-xl uc-btn-primary text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                {user ? t.navProfile : prefs.language === 'ar' ? 'تسجيل' : prefs.language === 'ha' ? 'Yi Rajista' : 'Sign Up'}
              </button>
            </div>
          </div>

          {/* Centered Desktop Primary Navigation Row */}
          <nav className="hidden md:flex items-center justify-center gap-6 h-10 border-t uc-border/60 text-sm font-medium">
            {[navTabs[0], navTabs[1], navTabs[2], navTabs[7], navTabs[3], navTabs[4], navTabs[5]].map((tab) => {
              const active = isActive(tab);
              return (
                <button
                  key={tab.id}
                  onClick={() => setRoute(tab.id)}
                  className={`whitespace-nowrap shrink-0 transition-colors h-full inline-flex items-center px-1 cursor-pointer ${
                    active ? 'font-bold border-b-2' : 'uc-text-muted hover:opacity-80'
                  }`}
                  style={active ? { color: 'var(--uc-primary)', borderColor: 'var(--uc-accent)' } : undefined}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </header>

        {/* Live Prayer Notification, Optional Adhan & Daily Azkar Recitation Strip */}
        <PrayerAlertOverlay />
      </div>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 md:px-6 pt-4 md:pt-6 pb-36 md:pb-24">
        {route !== 'home' && (
          <div className="mb-4 flex items-center justify-between gap-3 no-print">
            <button
              type="button"
              onClick={goBack}
              aria-label={backLabel}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl uc-surface border uc-border text-sm font-semibold shadow-xs hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
              style={{ color: 'var(--uc-primary)' }}
            >
              <BackIcon className="w-4 h-4 shrink-0" />
              <span>{backLabel}</span>
            </button>
            <button
              type="button"
              onClick={() => setRoute('home')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl uc-surface-alt text-xs font-medium uc-text-muted hover:opacity-90 transition-opacity cursor-pointer"
            >
              <Home className="w-3.5 h-3.5 shrink-0" />
              <span>{homeLabel}</span>
            </button>
          </div>
        )}
        <Suspense
          fallback={
            <div className="uc-surface rounded-2xl p-8 flex items-center justify-center gap-3 text-sm uc-text-muted">
              <span className="w-4 h-4 rounded-full border-2 border-[#0B5D3B]/30 border-t-[#0B5D3B] animate-spin" />
              Loading…
            </div>
          }
        >
          {renderContent()}
        </Suspense>
      </main>

      {/* Offline Banner */}
      {!isOnline && (
        <div className="fixed bottom-20 md:bottom-5 left-4 z-40 px-3.5 py-2 rounded-xl bg-amber-600 text-white text-xs font-semibold inline-flex items-center gap-2 shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          Offline Mode — Playing saved Qur&apos;an Audio, Video &amp; Azkar
        </div>
      )}

      {/* Toast Feedback */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 right-4 z-50 px-4 py-2.5 rounded-xl bg-[#063B25] text-white text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}

      {/* Persistent Gold-Bordered Dynamic Audio Mini-Player above Mobile Bottom Nav */}
      <BackgroundAudioMiniBar />

      {/* Full-Screen Ummah Connect Audio Player Modal */}
      <AudioFullScreenPlayer />

      {/* Persistent UMMAH CONNECT LIVE FM Mini-Player & Full Player */}
      <FmPlayerBar
        onOpenReport={(target) => {
          setFmReportTarget(target);
          setRoute('live-fm');
        }}
      />

      {/* Mobile Bottom Navigation Bar — Deep Emerald with Gold Active Highlight */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#044726] text-emerald-100 border-t-2 border-[#FACC15]/50 no-print">
        <div className="grid grid-cols-6 h-15">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const active = isActive(tab);
            return (
              <button
                key={tab.id}
                onClick={() => setRoute(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold cursor-pointer transition-colors ${
                  active ? 'text-[#FACC15]' : 'text-emerald-100/85'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="truncate max-w-full px-0.5">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AudioPlayerProvider>
          <FmPlayerProvider>
            <PrayerNotificationProvider>
              <AppShell />
            </PrayerNotificationProvider>
          </FmPlayerProvider>
        </AudioPlayerProvider>
      </AppProvider>
    </ErrorBoundary>
  );
}
