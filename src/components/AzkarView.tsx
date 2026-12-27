import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  CloudDownload,
  HardDrive,
  Loader2,
  RotateCcw,
  Settings,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { AZKAR_CATEGORIES, AZKAR_ITEMS, AzkarItem } from '../data/islamicContent';
import { useApp } from '../context/AppContext';
import { usePrayerNotifications } from '../context/PrayerNotificationContext';
import {
  deleteAllAzkarAudio,
  downloadAllAzkarAudio,
  getCachedAzkarAudioUrl,
  getCachedAzkarIds,
  speakArabicOfflineFallback,
  storeAzkarAudioBase64,
} from '../lib/offlineMedia';

export function AzkarView() {
  const { prefs, setRoute, showToast } = useApp();
  const { settings, updateSettings, triggerTestAzkarNow } = usePrayerNotifications();
  const [category, setCategory] = useState<string>('Morning Azkar');
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [cachedIds, setCachedIds] = useState<Set<string>>(new Set());
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [dlProgress, setDlProgress] = useState<{
    done: number;
    total: number;
    currentCategory: string;
  } | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const dlAbortRef = useRef<AbortController | null>(null);

  const items = AZKAR_ITEMS.filter((a) => a.category === category);

  const refreshCached = useCallback(async () => {
    const ids = await getCachedAzkarIds();
    setCachedIds(ids);
  }, []);

  useEffect(() => {
    void refreshCached();
    return () => {
      audioRef.current?.pause();
      dlAbortRef.current?.abort();
    };
  }, [refreshCached]);

  const toggleSchedule = (id: 'morning' | 'evening' | 'sleep') => {
    updateSettings((prev) => ({
      ...prev,
      dailyAzkarSchedules: prev.dailyAzkarSchedules.map((r) =>
        r.id === id ? { ...r, enabled: !r.enabled } : r
      ),
    }));
    showToast('Daily Azkar reminder updated');
  };

  const handleDownloadAllAzkar = async () => {
    if (dlProgress) return;
    if (!navigator.onLine) {
      showToast('Connect to the internet to save Azkar audio for offline play.');
      return;
    }
    const controller = new AbortController();
    dlAbortRef.current = controller;
    setDlProgress({ done: 0, total: AZKAR_ITEMS.length, currentCategory: 'Starting...' });

    const res = await downloadAllAzkarAudio(
      AZKAR_ITEMS,
      (done, total, currentCategory) => {
        setDlProgress({ done, total, currentCategory });
      },
      controller.signal
    );

    dlAbortRef.current = null;
    setDlProgress(null);
    await refreshCached();
    if (controller.signal.aborted) {
      showToast(`Paused offline save (${res.downloaded} new Azkar saved)`);
    } else {
      showToast(
        `Offline Azkar ready: ${res.downloaded} saved, ${res.skipped} already offline${
          res.failed ? `, ${res.failed} will use device voice` : ''
        }`
      );
    }
  };

  const handleClearAzkarCache = async () => {
    await deleteAllAzkarAudio();
    await refreshCached();
    showToast('Cleared saved offline Azkar audio');
  };

  const speakArabic = async (item: AzkarItem) => {
    audioRef.current?.pause();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setPlayingId(item.id);

    // 1) Play instantly from local Cache API Blob URL (100% offline)
    const localBlobUrl = await getCachedAzkarAudioUrl(item.id);
    if (localBlobUrl) {
      const audio = new Audio(localBlobUrl);
      audioRef.current = audio;
      audio.onended = () => {
        URL.revokeObjectURL(localBlobUrl);
        setPlayingId(null);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(localBlobUrl);
        setPlayingId(null);
      };
      try {
        await audio.play();
        return;
      } catch {
        URL.revokeObjectURL(localBlobUrl);
      }
    }

    // 2) Try server-side Arabic TTS when online & cache permanently
    if (navigator.onLine) {
      try {
        const res = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: item.arabic,
            style: 'Calm, reverent, clear Arabic daily Azkar recitation',
          }),
        });
        if (!res.ok) throw new Error();
        const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (!data.audioBase64) throw new Error();
        const mime = data.mimeType || 'audio/wav';
        const saved = await storeAzkarAudioBase64(item.id, data.audioBase64, mime);
        if (saved) void refreshCached();

        const audio = new Audio(`data:${mime};base64,${data.audioBase64}`);
        audioRef.current = audio;
        audio.onended = () => setPlayingId(null);
        audio.onerror = () => setPlayingId(null);
        await audio.play();
        return;
      } catch {
        // fall through to browser SpeechSynthesis
      }
    }

    // 3) Offline device voice fallback (works with no internet)
    const ok = speakArabicOfflineFallback(
      item.arabic,
      settings.azanVolume,
      () => setPlayingId(null),
      () => {
        setPlayingId(null);
        showToast('Audio voice unavailable offline — save Azkar pack while online.');
      }
    );
    if (!ok) {
      setPlayingId(null);
      showToast('Connect once to save Azkar audio for offline listening.');
    }
  };

  const dlPct =
    dlProgress && dlProgress.total > 0
      ? Math.round((dlProgress.done / dlProgress.total) * 100)
      : 0;

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="text-xs text-amber-200 font-semibold mb-1">
              14 Authentic Categories · Tasbih Counter · Offline Ready
            </div>
            <h1 className="text-2xl md:text-3xl font-bold">Azkar &amp; Daily Worship Reminders</h1>
            <p className="text-sm text-emerald-50/90 mt-2 max-w-2xl">
              Verified prophetic remembrances with Arabic script, transliteration, Hausa and English translations, repetition counters, and offline audio recitation.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={Boolean(dlProgress)}
              onClick={() => void handleDownloadAllAzkar()}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-emerald-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              {dlProgress ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : cachedIds.size >= AZKAR_ITEMS.length ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <CloudDownload className="w-4 h-4" />
              )}
              {cachedIds.size >= AZKAR_ITEMS.length
                ? `All ${AZKAR_ITEMS.length} Saved Offline`
                : `Save All Azkar Audio (${cachedIds.size}/${AZKAR_ITEMS.length})`}
            </button>
            {cachedIds.size > 0 && !dlProgress && (
              <button
                type="button"
                onClick={() => void handleClearAzkarCache()}
                className="p-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white cursor-pointer"
                title="Clear offline Azkar audio"
                aria-label="Clear offline Azkar audio"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </section>

      {dlProgress && (
        <div className="uc-surface rounded-2xl p-4 space-y-2 border uc-border">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold inline-flex items-center gap-1.5">
              <Loader2 className="w-3.5 h-3.5 animate-spin uc-gold-text" />
              Saving Offline Azkar: {dlProgress.currentCategory}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono-num font-bold">
                {dlProgress.done}/{dlProgress.total} ({dlPct}%)
              </span>
              <button
                type="button"
                onClick={() => dlAbortRef.current?.abort()}
                className="p-1 rounded hover:bg-black/10 cursor-pointer"
                aria-label="Cancel Azkar download"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
          <div className="w-full h-1.5 rounded-full bg-black/10 overflow-hidden">
            <div
              className="h-full bg-[#0B5D3B] transition-all duration-300"
              style={{ width: `${dlPct}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Category Selector & Reminders */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="uc-surface rounded-2xl p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold">Categories</h2>
              <span className="text-[11px] uc-text-muted inline-flex items-center gap-1">
                <HardDrive className="w-3 h-3 uc-gold-text" /> {cachedIds.size}/{AZKAR_ITEMS.length} audio
              </span>
            </div>
            <div className="space-y-1 max-h-[380px] overflow-y-auto pr-1">
              {AZKAR_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  className={`w-full text-left px-3 py-2 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    category === cat ? 'bg-[#0B5D3B] text-white' : 'hover:opacity-80 uc-surface-alt'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="uc-surface rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-bold flex items-center gap-2">
                <Bell className="w-4 h-4 uc-gold-text" /> Daily Azkar Alerts
              </h2>
              <button
                type="button"
                onClick={() => setRoute('prayers')}
                className="text-[11px] font-semibold uc-gold-text inline-flex items-center gap-1 hover:underline cursor-pointer"
              >
                <Settings className="w-3 h-3" /> Adhan Settings
              </button>
            </div>

            <div className="p-2.5 rounded-xl uc-surface-alt border uc-border space-y-1.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold">After-Prayer Auto-Recite</span>
                <button
                  type="button"
                  onClick={() =>
                    updateSettings((prev) => ({
                      ...prev,
                      afterPrayerAzkar: {
                        ...prev.afterPrayerAzkar,
                        enabled: !prev.afterPrayerAzkar.enabled,
                      },
                    }))
                  }
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                    settings.afterPrayerAzkar.enabled
                      ? 'bg-[#0B5D3B] text-white'
                      : 'uc-surface uc-text-muted'
                  }`}
                >
                  {settings.afterPrayerAzkar.enabled ? 'On' : 'Off'}
                </button>
              </div>
              <div className="flex items-center gap-2 text-[11px] uc-text-muted">
                <span>Delay:</span>
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={settings.afterPrayerAzkar.delayMinutes}
                  onChange={(e) =>
                    updateSettings((prev) => ({
                      ...prev,
                      afterPrayerAzkar: {
                        ...prev.afterPrayerAzkar,
                        delayMinutes: Math.max(1, Math.min(180, Number(e.target.value) || 1)),
                      },
                    }))
                  }
                  className="w-14 px-1.5 py-0.5 rounded uc-surface border uc-border font-mono-num font-bold text-center text-inherit"
                />
                <span>min after prayer</span>
              </div>
            </div>

            {settings.dailyAzkarSchedules.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-2 text-xs py-1.5 border-b uc-border last:border-0">
                <div>
                  <div className="font-semibold">{r.label}</div>
                  <div className="font-mono-num text-[11px] uc-text-muted">
                    {r.triggerMode === 'after_prayer'
                      ? `${r.delayMinutes}m after ${r.anchorPrayer}`
                      : r.fixedTime}
                    {r.autoRecite ? ' · Auto-recite' : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleSchedule(r.id)}
                  className={`px-3 py-1 rounded-lg font-semibold cursor-pointer ${
                    r.enabled ? 'bg-[#0B5D3B] text-white' : 'uc-surface-alt uc-text-muted'
                  }`}
                >
                  {r.enabled ? 'On' : 'Off'}
                </button>
              </div>
            ))}

            <button
              type="button"
              onClick={() => triggerTestAzkarNow(category)}
              className="w-full py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Volume2 className="w-3.5 h-3.5" /> Test Recite {category}
            </button>
          </div>
        </aside>

        {/* Active Azkar Cards */}
        <div className="lg:col-span-8 space-y-4">
          {items.map((item) => {
            const cur = counts[item.id] ?? 0;
            const done = cur >= item.repeat;
            const isSaved = cachedIds.has(item.id);
            const isPlaying = playingId === item.id;
            return (
              <article key={item.id} className="uc-surface rounded-2xl p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs uc-text-muted">
                  <span className="font-semibold uc-gold-text inline-flex items-center gap-1.5">
                    {item.category} · Repeat {item.repeat}×
                    {isSaved && (
                      <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-emerald-600 dark:text-emerald-400">
                        <CheckCircle2 className="w-3 h-3" /> Offline Audio
                      </span>
                    )}
                  </span>
                  <span>{item.reference}</span>
                </div>
                <p className="font-arabic text-2xl md:text-3xl text-right leading-[2.2]" dir="rtl">
                  {item.arabic}
                </p>
                <p className="text-sm italic uc-text-muted">{item.transliteration}</p>
                <p className="text-sm leading-relaxed">
                  <strong>{prefs.language === 'ha' ? 'Hausa' : 'English'}:</strong>{' '}
                  {prefs.language === 'ha' ? item.hausa : item.english}
                </p>
                {prefs.language !== 'ha' && (
                  <p className="text-xs uc-text-muted">
                    <strong>Hausa:</strong> {item.hausa}
                  </p>
                )}
                {item.virtue && (
                  <p className="text-xs uc-text-muted p-3 rounded-xl uc-surface-alt">
                    <strong>Virtue:</strong> {item.virtue}
                  </p>
                )}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t uc-border">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setCounts((p) => ({ ...p, [item.id]: Math.min(item.repeat, (p[item.id] ?? 0) + 1) }))}
                      className={`px-5 py-2 rounded-xl text-sm font-bold cursor-pointer transition-colors ${
                        done ? 'bg-emerald-600 text-white' : 'uc-btn-primary'
                      }`}
                    >
                      {done ? `Completed (${cur}/${item.repeat})` : `Count ${cur}/${item.repeat}`}
                    </button>
                    <button
                      onClick={() => setCounts((p) => ({ ...p, [item.id]: 0 }))}
                      className="p-2 rounded-xl uc-surface-alt cursor-pointer"
                      aria-label="Reset counter"
                    >
                      <RotateCcw className="w-4 h-4" />
                    </button>
                  </div>
                  <button
                    onClick={() => void speakArabic(item)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                      isPlaying ? 'bg-[#0B5D3B] text-white' : 'uc-surface-alt'
                    }`}
                  >
                    <Volume2 className="w-4 h-4" />
                    {isPlaying ? 'Playing...' : isSaved ? 'Listen (Offline)' : 'Listen'}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </div>
  );
}
