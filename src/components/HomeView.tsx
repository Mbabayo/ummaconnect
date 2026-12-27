import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Headphones,
  Mic,
  Scale,
  Coins,
  HeartHandshake,
  MessageSquareText,
  Library,
  Compass,
  Clock,
  Sun,
  Calendar,
  ShieldCheck,
  MapPin,
  Download,
  ChevronRight,
  Sunrise,
  Sunset,
  Moon,
  Sparkles,
  CheckCircle2,
  UserCheck,
  GraduationCap,
  Building2,
  Clapperboard,
  Radio,
  Users,
  Video,
  Tv,
  Folder,
  X,
} from 'lucide-react';
import { FM_RADIO_HERO } from './fm/FmVisualHelpers';
import iconQuranMushaf from '../assets/images/icon_quran_mushaf_1798093642677.jpg';
import iconLiveFm from '../assets/images/icon_live_fm_1798093643325.jpg';
import iconAudioQuran from '../assets/images/icon_audio_quran_1798093643270.jpg';
import iconVideoQuran from '../assets/images/icon_video_quran_1798093644012.jpg';
import iconPrayerQibla from '../assets/images/icon_prayer_qibla_1798093643750.jpg';
import iconLibraryBooks from '../assets/images/icon_library_books_1798093644060.jpg';
import { useApp, ActiveRoute } from '../context/AppContext';
import { TRANSLATIONS } from '../lib/i18n';
import {
  computePrayerSchedule,
  formatCountdown,
  formatPrayerTime,
  getHijriDateParts,
} from '../lib/prayerTimes';
import { DAILY_HADITH_LIST, DAILY_QURAN_LIST } from '../data/islamicContent';
import { SURAHS } from '../data/quranMeta';
import { MosqueSilhouette } from './IslamicPatterns';
import { downloadShareableCard } from '../lib/pdfExport';

interface ModuleTile {
  id: ActiveRoute;
  labelKey: keyof typeof TRANSLATIONS.en.modules;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
  iconImg?: string;
  tint: string;
  iconColor: string;
}

const MODULE_TILES: ModuleTile[] = [
  { id: 'live-fm', labelKey: 'liveFm', sub: 'Live Stations & FM', icon: Radio, iconImg: iconLiveFm, tint: 'rgba(225,29,72,0.12)', iconColor: '#E11D48' },
  { id: 'fb-live', labelKey: 'fbLive', sub: 'Stream to FB Pages', icon: Video, tint: 'rgba(24,119,242,0.12)', iconColor: '#1877F2' },
  { id: 'quran', labelKey: 'quran', sub: 'Read & Study', icon: BookOpen, iconImg: iconQuranMushaf, tint: 'rgba(11,93,59,0.12)', iconColor: '#0B5D3B' },
  { id: 'audio', labelKey: 'audio', sub: '10 Reciters', icon: Headphones, iconImg: iconAudioQuran, tint: 'rgba(30,64,175,0.12)', iconColor: '#1E40AF' },
  { id: 'video-quran', labelKey: 'videoQuran', sub: 'Synced Themes', icon: Clapperboard, iconImg: iconVideoQuran, tint: 'rgba(180,83,9,0.14)', iconColor: '#B45309' },
  { id: 'recitation', labelKey: 'recitation', sub: 'AI Feedback', icon: Mic, tint: 'rgba(5,150,105,0.12)', iconColor: '#059669' },
  { id: 'inheritance', labelKey: 'inheritance', sub: 'Ilm al-Fara\'id', icon: Scale, tint: 'rgba(180,83,9,0.12)', iconColor: '#B45309' },
  { id: 'zakat', labelKey: 'zakat', sub: 'Nisab & 2.5%', icon: Coins, tint: 'rgba(201,154,46,0.16)', iconColor: '#9A6F0F' },
  { id: 'azkar', labelKey: 'azkar', sub: '14 Categories', icon: HeartHandshake, tint: 'rgba(124,58,237,0.12)', iconColor: '#6D28D9' },
  { id: 'ai', labelKey: 'ai', sub: 'Cited Q&A', icon: MessageSquareText, tint: 'rgba(15,118,110,0.12)', iconColor: '#0F766E' },
  { id: 'library', labelKey: 'library', sub: 'Islamic Books', icon: Library, iconImg: iconLibraryBooks, tint: 'rgba(154,52,18,0.12)', iconColor: '#9A3412' },
  { id: 'qibla', labelKey: 'qibla', sub: 'Compass', icon: Compass, tint: 'rgba(6,95,70,0.12)', iconColor: '#065F46' },
  { id: 'prayers', labelKey: 'prayers', sub: '36 States + FCT', icon: Clock, iconImg: iconPrayerQibla, tint: 'rgba(29,78,216,0.12)', iconColor: '#1D4ED8' },
  { id: 'daily', labelKey: 'daily', sub: 'Qur\'an & Hadith', icon: Sun, tint: 'rgba(217,119,6,0.14)', iconColor: '#B45309' },
  { id: 'calendar', labelKey: 'calendar', sub: 'Hijri & Fasting', icon: Calendar, tint: 'rgba(4,120,87,0.12)', iconColor: '#047857' },
  { id: 'hifz', labelKey: 'hifz', sub: 'Memorise & Revise', icon: CheckCircle2, tint: 'rgba(5,150,105,0.12)', iconColor: '#047857' },
  { id: 'teachers', labelKey: 'teachers', sub: 'Assessment', icon: UserCheck, tint: 'rgba(13,148,136,0.12)', iconColor: '#0F766E' },
  { id: 'courses', labelKey: 'courses', sub: '5 Disciplines', icon: GraduationCap, tint: 'rgba(37,99,235,0.12)', iconColor: '#1D4ED8' },
  { id: 'masjids', labelKey: 'masjids', sub: 'Near You', icon: Building2, iconImg: iconPrayerQibla, tint: 'rgba(11,93,59,0.12)', iconColor: '#0B5D3B' },
  { id: 'family', labelKey: 'family', sub: 'Parents & Kids', icon: Users, tint: 'rgba(201,154,46,0.16)', iconColor: '#9A6F0F' },
];

const PRIMARY_MODULE_IDS: ActiveRoute[] = ['quran', 'prayers'];

export function HomeView() {
  const { prefs, user, isAdmin, setRoute, setActiveQuranSurah, showToast } = useApp();
  const t = TRANSLATIONS[prefs.language];
  const [now, setNow] = useState(() => new Date());
  const [moreOpen, setMoreOpen] = useState(false);
  const [fbLiveCount, setFbLiveCount] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    let active = true;
    fetch('/api/fb-live/public/live', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { broadcasts?: unknown[] } | null) => {
        if (active && d && Array.isArray(d.broadcasts)) {
          setFbLiveCount(d.broadcasts.length);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreOpen]);

  const primaryTiles = useMemo(
    () => PRIMARY_MODULE_IDS.map((id) => MODULE_TILES.find((tile) => tile.id === id)!).filter(Boolean),
    []
  );
  const moreTiles = useMemo(
    () =>
      MODULE_TILES.filter(
        (tile) => !PRIMARY_MODULE_IDS.includes(tile.id) && tile.id !== 'live-fm' && tile.id !== 'fb-live'
      ),
    []
  );
  const moreLabel = prefs.language === 'ar' ? 'المزيد' : prefs.language === 'ha' ? 'Ƙari' : 'More';
  const moreSub =
    prefs.language === 'ar'
      ? `${moreTiles.length} أقسام أخرى`
      : prefs.language === 'ha'
        ? `Sauran sassa ${moreTiles.length}`
        : `${moreTiles.length} Modules`;

  const schedule = useMemo(
    () =>
      computePrayerSchedule(
        prefs.lat,
        prefs.lng,
        now,
        prefs.calcMethod,
        prefs.asrMethod,
        prefs.adjustMinutes
      ),
    [prefs.lat, prefs.lng, prefs.calcMethod, prefs.asrMethod, prefs.adjustMinutes, now.toDateString()]
  );

  const hijri = useMemo(() => getHijriDateParts(now), [now.toDateString()]);
  const countdown = formatCountdown(schedule.nextPrayerTime, now);

  const dayIndex = now.getDate() % DAILY_QURAN_LIST.length;
  const todayQuran = DAILY_QURAN_LIST[dayIndex];
  const todayHadith = DAILY_HADITH_LIST[now.getDate() % DAILY_HADITH_LIST.length];

  const lastSurah = SURAHS.find((s) => s.number === prefs.lastSurah) ?? SURAHS[0];

  const prayers = [
    { name: 'Fajr', time: schedule.fajr, icon: Sunrise },
    { name: 'Sunrise', time: schedule.sunrise, icon: Sun },
    { name: 'Dhuhr', time: schedule.dhuhr, icon: Sun },
    { name: 'Asr', time: schedule.asr, icon: Sparkles },
    { name: 'Maghrib', time: schedule.maghrib, icon: Sunset },
    { name: 'Isha', time: schedule.isha, icon: Moon },
  ];

  const handleShareCard = async (kind: 'quran' | 'hadith') => {
    const item = kind === 'quran' ? todayQuran : todayHadith;
    await downloadShareableCard({
      kicker: kind === 'quran' ? "Today's Qur'an" : "Today's Hadith",
      arabic: item.arabic,
      translation: prefs.language === 'ha' ? item.hausa : item.english,
      reference: item.reference,
    });
    showToast('Shareable image downloaded');
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Hero Banner inspired by UMMAH CONNECT emerald & gold identity */}
      <section className="relative overflow-hidden rounded-3xl uc-hero-grad text-white shadow-sm">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <MosqueSilhouette className="absolute bottom-0 right-0 w-full md:w-3/5 h-full opacity-45 pointer-events-none" />
        <div className="relative z-10 p-6 md:p-8 flex flex-col items-center text-center gap-5">
          <div className="w-full max-w-4xl mx-auto text-center">
            <p className="text-sm font-medium text-amber-200/95 mb-1">
              {t.greeting}
              {user?.displayName ? `, ${user.displayName}` : ''}
            </p>
            <h1 className="text-xl sm:text-2xl md:text-4xl font-extrabold uppercase tracking-wide text-white leading-tight mb-2.5 text-center">
              {t.tagline}
            </h1>
            <p className="text-sm md:text-base text-emerald-50/90 max-w-2xl mx-auto">
              {t.greetingSub}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3 text-xs md:text-sm text-emerald-50/90">
              <button
                onClick={() => setRoute('prayers')}
                className="inline-flex items-center gap-1.5 hover:text-amber-200 transition-colors cursor-pointer"
              >
                <MapPin className="w-4 h-4 text-amber-300" />
                <span>{prefs.selectedTown}, {prefs.selectedState}</span>
              </button>
              <span aria-hidden="true">·</span>
              <span className="font-medium text-amber-200">{hijri.full}</span>
              <span aria-hidden="true">·</span>
              <span>{now.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}</span>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 w-full sm:w-auto">
            <button
              onClick={() => {
                setActiveQuranSurah(lastSurah.number);
                setRoute('quran');
              }}
              className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <BookOpen className="w-4 h-4" />
              {t.continueReading}: {lastSurah.name}
            </button>
            <button
              onClick={() => setRoute('ai')}
              className="px-5 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-medium text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquareText className="w-4 h-4" />
              {t.modules.ai}
            </button>
          </div>
        </div>
      </section>

      {/* Featured Top Live Shortcuts: UMMAH CONNECT LIVE FM & FACEBOOK LIVE TV */}
      <section aria-label="Live Broadcast Shortcuts" className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        <button
          type="button"
          onClick={() => setRoute('live-fm')}
          className="w-full relative overflow-hidden rounded-3xl border-2 border-[#FACC15]/80 bg-[#044726] text-white p-4 sm:p-5 flex items-center justify-between gap-3.5 shadow-lg hover:brightness-105 transition-all cursor-pointer text-left"
        >
          <img
            src={FM_RADIO_HERO}
            alt=""
            decoding="async"
            className="absolute inset-0 w-full h-full object-cover opacity-80 pointer-events-none"
          />
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl overflow-hidden bg-[#FBF6E8] border-2 border-[#FACC15] flex items-center justify-center shrink-0 shadow-md">
              <img
                src={iconLiveFm}
                alt="Live FM Radio icon"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="px-2 py-0.5 rounded-full bg-[#E11D48] text-white text-[10px] font-extrabold uppercase tracking-wider">
                  Live Audio
                </span>
                <span className="text-sm sm:text-base font-extrabold tracking-wide truncate">
                  UMMAH CONNECT LIVE FM
                </span>
              </div>
              <p className="text-xs text-emerald-50/90 truncate mt-0.5">
                Listen live to Islamic radio stations or start your own.
              </p>
            </div>
          </div>
          <span className="relative z-10 px-3.5 py-2 rounded-full bg-gradient-to-b from-[#FDE047] to-[#EAB308] text-[#043D20] text-xs font-extrabold whitespace-nowrap shrink-0 shadow">
            Open FM »
          </span>
        </button>

        <button
          type="button"
          onClick={() => setRoute('fb-live')}
          className="w-full relative overflow-hidden rounded-3xl border-2 border-[#FACC15]/80 bg-gradient-to-r from-[#0A3A75] via-[#1256A8] to-[#044726] text-white p-4 sm:p-5 flex items-center justify-between gap-3.5 shadow-lg hover:brightness-105 transition-all cursor-pointer text-left"
        >
          <div className="absolute inset-0 islamic-tile-pattern opacity-25 pointer-events-none" />
          <div className="relative z-10 flex items-center gap-3 min-w-0">
            <div className="w-12 h-12 rounded-2xl bg-white/15 border-2 border-[#FACC15] flex items-center justify-center shrink-0 shadow-md backdrop-blur-xs">
              <Tv className="w-6 h-6 text-[#FACC15]" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className={`px-2 py-0.5 rounded-full text-white text-[10px] font-extrabold uppercase tracking-wider ${
                    fbLiveCount > 0 ? 'bg-red-600 animate-pulse' : 'bg-[#1877F2]'
                  }`}
                >
                  {fbLiveCount > 0 ? `LIVE NOW · ${fbLiveCount}` : 'Live TV'}
                </span>
                <span className="text-sm sm:text-base font-extrabold tracking-wide truncate">
                  FACEBOOK LIVE TV
                </span>
              </div>
              <p className="text-xs text-blue-50/90 truncate mt-0.5">
                Watch connected Facebook Pages live right on screen.
              </p>
            </div>
          </div>
          <span className="relative z-10 px-3.5 py-2 rounded-full bg-gradient-to-b from-[#FDE047] to-[#EAB308] text-[#043D20] text-xs font-extrabold whitespace-nowrap shrink-0 shadow">
            Watch TV »
          </span>
        </button>
      </section>

      {/* Prayer Timetable Strip */}
      <section className="uc-surface rounded-2xl p-5 md:p-6 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center gap-5">
          <div className="lg:pr-6 lg:border-r uc-border shrink-0">
            <div className="text-xs font-semibold uc-gold-text uppercase tracking-wider">
              {t.nextPrayer}
            </div>
            <div className="flex items-baseline gap-3 mt-1">
              <span className="text-2xl font-bold">{schedule.nextPrayerName}</span>
              <span className="font-mono-num text-xl font-semibold uc-gold-text">
                {countdown}
              </span>
            </div>
            <p className="text-xs uc-text-muted mt-1">
              Qibla {schedule.qiblaBearing}° · {prefs.calcMethod}
            </p>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 flex-1">
            {prayers.map((p) => {
              const Icon = p.icon;
              const isNext = p.name === schedule.nextPrayerName;
              return (
                <button
                  key={p.name}
                  onClick={() => setRoute('prayers')}
                  className={`rounded-xl p-3 text-center transition-colors cursor-pointer ${
                    isNext
                      ? 'bg-[#0B5D3B] text-white'
                      : 'uc-surface-alt hover:opacity-85'
                  }`}
                >
                  <Icon className={`w-4 h-4 mx-auto mb-1 ${isNext ? 'text-amber-300' : 'uc-text-muted'}`} />
                  <div className={`text-xs font-medium ${isNext ? 'text-emerald-100' : 'uc-text-muted'}`}>
                    {p.name}
                  </div>
                  <div className="font-mono-num text-sm font-semibold mt-0.5">
                    {formatPrayerTime(p.time)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Compact Primary Modules Row: 2 Icons + More Folder */}
      <section>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg md:text-xl font-bold">Islamic Companion Modules</h2>
          {isAdmin && (
            <button
              onClick={() => setRoute('admin')}
              className="text-xs font-semibold uc-gold-text hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4" />
              {t.modules.admin}
            </button>
          )}
        </div>
        <div className="grid grid-cols-3 gap-3.5">
          {primaryTiles.map((tile) => {
            const Icon = tile.icon;
            return (
              <button
                key={tile.id}
                type="button"
                onClick={() => setRoute(tile.id)}
                className="uc-surface rounded-2xl p-4 text-left border uc-border hover:border-[#0B5D3B] hover:shadow-md transition-all group cursor-pointer flex flex-col justify-between min-h-[116px]"
              >
                <div
                  className="w-12 h-12 rounded-xl overflow-hidden flex items-center justify-center mb-3 transition-transform group-hover:scale-105 border border-[#C99A2E]/30 shadow-xs"
                  style={{
                    backgroundColor: tile.iconImg ? '#FAF5E7' : tile.tint,
                    color: tile.iconColor,
                  }}
                >
                  {tile.iconImg ? (
                    <img
                      src={tile.iconImg}
                      alt={`${t.modules[tile.labelKey]} icon`}
                      loading="lazy"
                      decoding="async"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Icon className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <div className="text-sm font-semibold leading-snug">
                    {t.modules[tile.labelKey]}
                  </div>
                  <div className="text-xs uc-text-muted mt-0.5 hidden sm:block">{tile.sub}</div>
                </div>
              </button>
            );
          })}

          {/* More Folder Icon */}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            aria-expanded={moreOpen}
            className="uc-surface rounded-2xl p-4 text-left border-2 border-[#C99A2E]/50 hover:border-[#0B5D3B] hover:shadow-md transition-all group cursor-pointer flex flex-col justify-between min-h-[116px]"
          >
            <div className="w-12 h-12 rounded-xl p-1.5 bg-[#044726]/10 border border-[#C99A2E]/40 mb-3 grid grid-cols-2 gap-1 transition-transform group-hover:scale-105">
              {moreTiles.slice(0, 4).map((mini) => {
                const MiniIcon = mini.icon;
                return (
                  <span
                    key={mini.id}
                    className="rounded flex items-center justify-center"
                    style={{ backgroundColor: mini.tint, color: mini.iconColor }}
                  >
                    <MiniIcon className="w-2.5 h-2.5" />
                  </span>
                );
              })}
            </div>
            <div className="flex items-end justify-between gap-1">
              <div className="min-w-0">
                <div className="text-sm font-bold leading-snug inline-flex items-center gap-1" style={{ color: 'var(--uc-primary)' }}>
                  <Folder className="w-3.5 h-3.5 shrink-0" />
                  <span>{moreLabel}</span>
                </div>
                <div className="text-xs uc-text-muted mt-0.5 hidden sm:block">{moreSub}</div>
              </div>
              <ChevronRight className="w-4 h-4 uc-text-muted shrink-0 hidden sm:block" />
            </div>
          </button>
        </div>
      </section>

      {/* More Modules Folder Modal */}
      {moreOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 backdrop-blur-xs"
          onClick={() => setMoreOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={moreLabel}
        >
          <div
            className="uc-surface w-full max-w-3xl max-h-[85vh] rounded-3xl border-2 border-[#C99A2E]/70 shadow-2xl flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 bg-gradient-to-r from-[#043D20] to-[#0B5D3B] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-9 h-9 rounded-xl bg-white/15 border border-[#FACC15]/60 flex items-center justify-center shrink-0">
                  <Folder className="w-4 h-4 text-[#FACC15]" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold truncate">{moreLabel}</h3>
                  <p className="text-[11px] text-emerald-100/85 truncate">{moreSub}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close folder"
                className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 sm:p-5 overflow-y-auto grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
              {moreTiles.map((tile) => {
                const Icon = tile.icon;
                return (
                  <button
                    key={tile.id}
                    type="button"
                    onClick={() => {
                      setMoreOpen(false);
                      setRoute(tile.id);
                    }}
                    className="uc-surface-alt rounded-2xl p-3.5 text-left border uc-border hover:border-[#0B5D3B] hover:shadow-md transition-all group cursor-pointer flex flex-col justify-between min-h-[104px]"
                  >
                    <div
                      className="w-11 h-11 rounded-xl overflow-hidden flex items-center justify-center mb-2.5 transition-transform group-hover:scale-105 border border-[#C99A2E]/30 shadow-xs"
                      style={{
                        backgroundColor: tile.iconImg ? '#FAF5E7' : tile.tint,
                        color: tile.iconColor,
                      }}
                    >
                      {tile.iconImg ? (
                        <img
                          src={tile.iconImg}
                          alt={`${t.modules[tile.labelKey]} icon`}
                          loading="lazy"
                          decoding="async"
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Icon className="w-5 h-5" />
                      )}
                    </div>
                    <div>
                      <div className="text-xs sm:text-sm font-semibold leading-snug">
                        {t.modules[tile.labelKey]}
                      </div>
                      <div className="text-[11px] uc-text-muted mt-0.5 truncate">{tile.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Dual Spotlight: Today's Qur'an & Today's Hadith */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
        <article className="uc-surface rounded-2xl p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between text-xs uc-text-muted mb-3">
              <span className="font-semibold uc-gold-text">{t.todayQuran}</span>
              <span>{todayQuran.reference}</span>
            </div>
            <p className="font-arabic text-2xl text-right leading-[2.2] mb-3" dir="rtl">
              {todayQuran.arabic}
            </p>
            <p className="text-sm leading-relaxed mb-4">
              {prefs.language === 'ha' ? todayQuran.hausa : todayQuran.english}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t uc-border">
            <button
              onClick={() => setRoute('daily')}
              className="text-sm font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
              style={{ color: 'var(--uc-primary)' }}
            >
              {t.readNow} <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleShareCard('quran')}
              className="text-xs font-medium uc-text-muted hover:opacity-80 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download Image Card
            </button>
          </div>
        </article>

        <article className="uc-surface rounded-2xl p-6 flex flex-col justify-between shadow-sm">
          <div>
            <div className="flex items-center justify-between text-xs uc-text-muted mb-3">
              <span className="font-semibold uc-gold-text">{t.todayHadith}</span>
              <span>{todayHadith.reference} · {todayHadith.grading}</span>
            </div>
            <p className="font-arabic text-xl text-right leading-[2.1] mb-3" dir="rtl">
              {todayHadith.arabic}
            </p>
            <p className="text-sm leading-relaxed mb-4">
              “{prefs.language === 'ha' ? todayHadith.hausa : todayHadith.english}”
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t uc-border">
            <button
              onClick={() => setRoute('daily')}
              className="text-sm font-semibold inline-flex items-center gap-1 hover:underline cursor-pointer"
              style={{ color: 'var(--uc-primary)' }}
            >
              {t.readNow} <ChevronRight className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleShareCard('hadith')}
              className="text-xs font-medium uc-text-muted hover:opacity-80 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" /> Download Image Card
            </button>
          </div>
        </article>
      </section>
    </div>
  );
}
