import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { useApp } from './AppContext';
import { useAudioPlayer } from './AudioPlayerContext';
import { db } from '../lib/firebase';
import { computePrayerSchedule, formatPrayerTime } from '../lib/prayerTimes';
import { AzkarItem } from '../data/islamicContent';
import {
  AZAN_VOICES,
  FAJR_SPECIAL_AZAN_URL,
  FIRED_LOG_STORAGE_KEY,
  getAzkarItemsForCategory,
  getPrayerArabicName,
  getTodayKey,
  loadPrayerNotifSettings,
  OBLIGATORY_PRAYERS,
  ObligatoryPrayer,
  PENDING_AZKAR_STORAGE_KEY,
  playGentleChime,
  PrayerNotificationSettings,
  resolveAzkarCategory,
  savePrayerNotifSettings,
} from '../lib/prayerNotifications';
import {
  AZAN_AUDIO_CACHE,
  cacheUrlSilently,
  getCachedAzkarAudioUrl,
  getCachedBlobUrl,
  speakArabicOfflineFallback,
  storeAzkarAudioBase64,
} from '../lib/offlineMedia';

export interface ActivePrayerAlert {
  id: string;
  kind: 'prayer' | 'pre_prayer' | 'azkar';
  prayer?: ObligatoryPrayer;
  title: string;
  subtitle: string;
  azkarCategory?: string;
  azkarScheduledAtMs?: number;
  firedAtMs: number;
}

interface PendingAzkarTask {
  id: string;
  prayer?: ObligatoryPrayer;
  category: string;
  dueAtMs: number;
  itemCount: number;
  autoRecite: boolean;
  label: string;
}

export interface AzkarRecitationState {
  active: boolean;
  loading: boolean;
  category: string;
  items: AzkarItem[];
  currentIndex: number;
  source: 'tts' | 'speech' | 'text';
}

interface PrayerNotificationContextValue {
  settings: PrayerNotificationSettings;
  updateSettings: (
    updater:
      | Partial<PrayerNotificationSettings>
      | ((prev: PrayerNotificationSettings) => PrayerNotificationSettings)
  ) => void;
  permissionState: NotificationPermission | 'unsupported';
  requestBrowserPermission: () => Promise<NotificationPermission | 'unsupported'>;
  activeAlert: ActivePrayerAlert | null;
  dismissAlert: () => void;
  azanPlaying: boolean;
  azanPreviewId: string | null;
  previewAzan: (voiceId?: string, isFajr?: boolean) => void;
  stopAzan: () => void;
  azkarRecitation: AzkarRecitationState | null;
  startAzkarRecitation: (category: string, itemCount?: number, autoSpeak?: boolean) => void;
  nextAzkarItem: () => void;
  prevAzkarItem: () => void;
  stopAzkarRecitation: () => void;
  triggerTestPrayerAlert: (prayer?: ObligatoryPrayer) => void;
  triggerTestAzkarNow: (category?: string) => void;
  pendingAzkar: PendingAzkarTask[];
  cancelPendingAzkar: (id: string) => void;
}

const PrayerNotificationContext = createContext<PrayerNotificationContextValue | null>(null);

function loadFiredLog(): Record<string, number> {
  try {
    const raw = localStorage.getItem(FIRED_LOG_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, number>;
    // Prune entries older than 36h
    const cutoff = Date.now() - 36 * 3600 * 1000;
    const cleaned: Record<string, number> = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'number' && v >= cutoff) cleaned[k] = v;
    }
    return cleaned;
  } catch {
    return {};
  }
}

function saveFiredLog(log: Record<string, number>): void {
  try {
    localStorage.setItem(FIRED_LOG_STORAGE_KEY, JSON.stringify(log));
  } catch {
    // ignore
  }
}

function loadPendingAzkar(): PendingAzkarTask[] {
  try {
    const raw = localStorage.getItem(PENDING_AZKAR_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as PendingAzkarTask[];
    const cutoff = Date.now() - 30 * 60 * 1000; // keep up to 30m late if tab reopened
    return Array.isArray(parsed) ? parsed.filter((t) => t.dueAtMs >= cutoff) : [];
  } catch {
    return [];
  }
}

function savePendingAzkar(tasks: PendingAzkarTask[]): void {
  try {
    localStorage.setItem(PENDING_AZKAR_STORAGE_KEY, JSON.stringify(tasks));
  } catch {
    // ignore
  }
}

export function PrayerNotificationProvider({ children }: { children: React.ReactNode }) {
  const { prefs, user, showToast } = useApp();
  const audioPlayer = useAudioPlayer();

  const [settings, setSettings] = useState<PrayerNotificationSettings>(loadPrayerNotifSettings);
  const [permissionState, setPermissionState] = useState<NotificationPermission | 'unsupported'>(
    () =>
      typeof window !== 'undefined' && 'Notification' in window
        ? Notification.permission
        : 'unsupported'
  );
  const [activeAlert, setActiveAlert] = useState<ActivePrayerAlert | null>(null);
  const [azanPlaying, setAzanPlaying] = useState(false);
  const [azanPreviewId, setAzanPreviewId] = useState<string | null>(null);
  const [pendingAzkar, setPendingAzkar] = useState<PendingAzkarTask[]>(loadPendingAzkar);
  const [azkarRecitation, setAzkarRecitation] = useState<AzkarRecitationState | null>(null);

  const settingsRef = useRef(settings);
  const prefsRef = useRef(prefs);
  const audioPlayerRef = useRef(audioPlayer);
  const firedRef = useRef<Record<string, number>>(loadFiredLog());
  const pendingRef = useRef<PendingAzkarTask[]>(pendingAzkar);
  const azanAudioRef = useRef<HTMLAudioElement | null>(null);
  const azkarAudioRef = useRef<HTMLAudioElement | null>(null);
  const azkarRunTokenRef = useRef(0);

  useEffect(() => {
    audioPlayerRef.current = audioPlayer;
  }, [audioPlayer]);

  useEffect(() => {
    settingsRef.current = settings;
    savePrayerNotifSettings(settings);
  }, [settings]);

  useEffect(() => {
    prefsRef.current = prefs;
  }, [prefs]);

  useEffect(() => {
    pendingRef.current = pendingAzkar;
    savePendingAzkar(pendingAzkar);
  }, [pendingAzkar]);

  // Clean up audio/speech on unmount
  useEffect(() => {
    return () => {
      azanAudioRef.current?.pause();
      azkarAudioRef.current?.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const pauseBackgroundQuranIfNeeded = useCallback(() => {
    const ap = audioPlayerRef.current;
    if (settingsRef.current.pauseQuranOnAlert && ap.playing) {
      ap.togglePlay().catch(() => null);
    }
  }, []);

  const sendBrowserNotification = useCallback(async (title: string, body: string) => {
    if (!settingsRef.current.browserNotifications) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;
    try {
      if ('serviceWorker' in navigator) {
        const reg = await navigator.serviceWorker.getRegistration();
        if (reg && 'showNotification' in reg) {
          await reg.showNotification(title, {
            body,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: `uc-${title}`,
          });
          return;
        }
      }
      new Notification(title, { body, icon: '/pwa-192x192.png' });
    } catch {
      // ignore notification delivery errors
    }
  }, []);

  const stopAzan = useCallback(() => {
    if (azanAudioRef.current) {
      azanAudioRef.current.pause();
      azanAudioRef.current.currentTime = 0;
    }
    setAzanPlaying(false);
    setAzanPreviewId(null);
  }, []);

  const playAzan = useCallback(
    (voiceId?: string, isFajr = false, previewTag?: string) => {
      const cfg = settingsRef.current;
      const targetId = voiceId ?? cfg.azanVoiceId;
      const voice = AZAN_VOICES.find((v) => v.id === targetId) ?? AZAN_VOICES[0];

      stopAzan();
      pauseBackgroundQuranIfNeeded();

      if (!voice.url && !isFajr) {
        playGentleChime(cfg.azanVolume);
        setAzanPlaying(false);
        return;
      }

      const url =
        isFajr && cfg.fajrSpecialAzan && voice.id !== 'chime'
          ? FAJR_SPECIAL_AZAN_URL
          : voice.url;

      if (!url) {
        playGentleChime(cfg.azanVolume);
        return;
      }

      const playResolved = (srcUrl: string, fromCache: boolean) => {
        const audio = new Audio(srcUrl);
        audio.volume = Math.max(0.1, Math.min(1, cfg.azanVolume));
        azanAudioRef.current = audio;

        setAzanPlaying(true);
        setAzanPreviewId(previewTag ?? targetId);

        audio.onended = () => {
          setAzanPlaying(false);
          setAzanPreviewId(null);
          if (fromCache) URL.revokeObjectURL(srcUrl);
        };
        audio.onerror = () => {
          setAzanPlaying(false);
          setAzanPreviewId(null);
          if (fromCache) URL.revokeObjectURL(srcUrl);
          playGentleChime(cfg.azanVolume);
          showToast('Adhan audio offline — played gentle chime instead');
        };

        audio
          .play()
          .then(() => {
            if (!fromCache) {
              cacheUrlSilently(AZAN_AUDIO_CACHE, url);
            }
          })
          .catch(() => {
            setAzanPlaying(false);
            setAzanPreviewId(null);
            if (fromCache) URL.revokeObjectURL(srcUrl);
            playGentleChime(cfg.azanVolume);
            showToast('Tap "Play Adhan" to hear audio (autoplay blocked by browser)');
          });
      };

      void getCachedBlobUrl(AZAN_AUDIO_CACHE, url).then((blobUrl) => {
        if (blobUrl) {
          playResolved(blobUrl, true);
        } else {
          playResolved(url, false);
        }
      });
    },
    [pauseBackgroundQuranIfNeeded, showToast, stopAzan]
  );

  const previewAzan = useCallback(
    (voiceId?: string, isFajr = false) => {
      const id = voiceId ?? settingsRef.current.azanVoiceId;
      if (azanPlaying && azanPreviewId === id) {
        stopAzan();
        return;
      }
      playAzan(id, isFajr, id);
    },
    [azanPlaying, azanPreviewId, playAzan, stopAzan]
  );

  const stopAzkarRecitation = useCallback(() => {
    azkarRunTokenRef.current += 1;
    if (azkarAudioRef.current) {
      azkarAudioRef.current.pause();
      azkarAudioRef.current.currentTime = 0;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setAzkarRecitation(null);
  }, []);

  const speakSingleAzkar = useCallback(
    async (
      items: AzkarItem[],
      index: number,
      category: string,
      autoSpeak: boolean,
      token: number
    ) => {
      if (token !== azkarRunTokenRef.current) return;
      const item = items[index];
      if (!item) {
        setAzkarRecitation(null);
        return;
      }

      if (!autoSpeak) {
        setAzkarRecitation({
          active: true,
          loading: false,
          category,
          items,
          currentIndex: index,
          source: 'text',
        });
        return;
      }

      setAzkarRecitation({
        active: true,
        loading: true,
        category,
        items,
        currentIndex: index,
        source: 'tts',
      });

      const advance = () => {
        if (token !== azkarRunTokenRef.current) return;
        if (index + 1 < items.length) {
          window.setTimeout(() => {
            speakSingleAzkar(items, index + 1, category, true, token);
          }, 900);
        } else {
          setAzkarRecitation((cur) =>
            cur ? { ...cur, loading: false, active: false } : null
          );
          showToast(`Completed ${category} recitation`);
        }
      };

      // 1) Check offline Cache API first so Azkar plays with zero internet connection
      try {
        const cachedUrl = await getCachedAzkarAudioUrl(item.id);
        if (token !== azkarRunTokenRef.current) {
          if (cachedUrl) URL.revokeObjectURL(cachedUrl);
          return;
        }
        if (cachedUrl) {
          const audio = new Audio(cachedUrl);
          audio.volume = Math.max(0.2, Math.min(1, settingsRef.current.azanVolume));
          azkarAudioRef.current = audio;
          setAzkarRecitation({
            active: true,
            loading: false,
            category,
            items,
            currentIndex: index,
            source: 'tts',
          });
          audio.onended = () => {
            URL.revokeObjectURL(cachedUrl);
            advance();
          };
          audio.onerror = () => {
            URL.revokeObjectURL(cachedUrl);
            advance();
          };
          await audio.play();
          return;
        }
      } catch {
        // continue to live TTS or speech fallback
      }

      // 2) Try server-side Arabic TTS and cache locally forever
      try {
        const res = await fetch('/api/ai/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: item.arabic,
            style: 'Calm, reverent, clear Arabic daily Azkar recitation',
          }),
        });
        if (token !== azkarRunTokenRef.current) return;
        if (!res.ok) throw new Error('tts_unavailable');
        const data = (await res.json()) as { audioBase64?: string; mimeType?: string };
        if (!data.audioBase64) throw new Error('empty_audio');

        const mime = data.mimeType || 'audio/wav';
        void storeAzkarAudioBase64(item.id, data.audioBase64, mime);

        const audio = new Audio(`data:${mime};base64,${data.audioBase64}`);
        audio.volume = Math.max(0.2, Math.min(1, settingsRef.current.azanVolume));
        azkarAudioRef.current = audio;
        setAzkarRecitation({
          active: true,
          loading: false,
          category,
          items,
          currentIndex: index,
          source: 'tts',
        });
        audio.onended = advance;
        audio.onerror = () => advance();
        await audio.play();
        return;
      } catch {
        if (token !== azkarRunTokenRef.current) return;
      }

      // 3) Offline / fallback: Browser SpeechSynthesis (Arabic if available)
      const spoke = speakArabicOfflineFallback(
        item.arabic,
        settingsRef.current.azanVolume,
        advance,
        () => {
          setAzkarRecitation({
            active: true,
            loading: false,
            category,
            items,
            currentIndex: index,
            source: 'text',
          });
        }
      );
      if (spoke) {
        setAzkarRecitation({
          active: true,
          loading: false,
          category,
          items,
          currentIndex: index,
          source: 'speech',
        });
        return;
      }

      setAzkarRecitation({
        active: true,
        loading: false,
        category,
        items,
        currentIndex: index,
        source: 'text',
      });
    },
    [showToast]
  );

  const startAzkarRecitation = useCallback(
    (category: string, itemCount?: number, autoSpeak = true) => {
      stopAzan();
      pauseBackgroundQuranIfNeeded();
      if (azkarAudioRef.current) azkarAudioRef.current.pause();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      const token = ++azkarRunTokenRef.current;
      const items = getAzkarItemsForCategory(
        category,
        itemCount ?? settingsRef.current.afterPrayerAzkar.itemCount
      );
      speakSingleAzkar(items, 0, category, autoSpeak, token);
    },
    [pauseBackgroundQuranIfNeeded, speakSingleAzkar, stopAzan]
  );

  const nextAzkarItem = useCallback(() => {
    if (!azkarRecitation) return;
    const nextIdx = (azkarRecitation.currentIndex + 1) % azkarRecitation.items.length;
    if (azkarAudioRef.current) azkarAudioRef.current.pause();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    const token = ++azkarRunTokenRef.current;
    speakSingleAzkar(
      azkarRecitation.items,
      nextIdx,
      azkarRecitation.category,
      settingsRef.current.afterPrayerAzkar.mode !== 'banner',
      token
    );
  }, [azkarRecitation, speakSingleAzkar]);

  const prevAzkarItem = useCallback(() => {
    if (!azkarRecitation) return;
    const prevIdx =
      (azkarRecitation.currentIndex - 1 + azkarRecitation.items.length) %
      azkarRecitation.items.length;
    if (azkarAudioRef.current) azkarAudioRef.current.pause();
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    const token = ++azkarRunTokenRef.current;
    speakSingleAzkar(
      azkarRecitation.items,
      prevIdx,
      azkarRecitation.category,
      settingsRef.current.afterPrayerAzkar.mode !== 'banner',
      token
    );
  }, [azkarRecitation, speakSingleAzkar]);

  const dismissAlert = useCallback(() => {
    setActiveAlert(null);
  }, []);

  const cancelPendingAzkar = useCallback((id: string) => {
    setPendingAzkar((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const queueAfterPrayerAzkar = useCallback(
    (prayer: ObligatoryPrayer, customDelayMin?: number) => {
      const cfg = settingsRef.current.afterPrayerAzkar;
      if (!cfg.enabled) return;
      const delay = Math.max(1, Math.min(180, customDelayMin ?? cfg.delayMinutes));
      const dueAtMs = Date.now() + delay * 60 * 1000;
      const category = resolveAzkarCategory(cfg.category, prayer);
      const id = `after_${prayer}_${getTodayKey()}`;
      setPendingAzkar((prev) => {
        const filtered = prev.filter((t) => t.id !== id);
        return [
          ...filtered,
          {
            id,
            prayer,
            category,
            dueAtMs,
            itemCount: cfg.itemCount,
            autoRecite: cfg.mode === 'voice' || cfg.mode === 'both',
            label: `${category} (${delay} min after ${prayer})`,
          },
        ];
      });
    },
    []
  );

  const firePrayerEvent = useCallback(
    (prayer: ObligatoryPrayer, prayerTime: Date, isTest = false) => {
      const cfg = settingsRef.current;
      const pCfg = cfg.perPrayer[prayer];
      const shouldPlayAzan = cfg.globalAzanEnabled && pCfg.azan;
      const azkarCfg = cfg.afterPrayerAzkar;
      const azkarCat = resolveAzkarCategory(azkarCfg.category, prayer);
      const azkarDueMs = azkarCfg.enabled
        ? Date.now() + Math.max(1, azkarCfg.delayMinutes) * 60 * 1000
        : undefined;

      const title = `${isTest ? 'TEST · ' : ''}${prayer} Prayer Time (${getPrayerArabicName(prayer)})`;
      const subtitle = `${formatPrayerTime(prayerTime)} · ${prefsRef.current.selectedTown}${
        azkarCfg.enabled
          ? ` · ${azkarCat} scheduled in ${azkarCfg.delayMinutes} min`
          : ''
      }`;

      setActiveAlert({
        id: `p_${prayer}_${Date.now()}`,
        kind: 'prayer',
        prayer,
        title,
        subtitle,
        azkarCategory: azkarCfg.enabled ? azkarCat : undefined,
        azkarScheduledAtMs: azkarDueMs,
        firedAtMs: Date.now(),
      });

      sendBrowserNotification(title, subtitle);

      if (shouldPlayAzan) {
        playAzan(cfg.azanVoiceId, prayer === 'Fajr');
      } else {
        playGentleChime(cfg.azanVolume);
      }

      if (!isTest && azkarCfg.enabled) {
        queueAfterPrayerAzkar(prayer);
      }
    },
    [playAzan, queueAfterPrayerAzkar, sendBrowserNotification]
  );

  const triggerTestPrayerAlert = useCallback(
    (prayer: ObligatoryPrayer = 'Dhuhr') => {
      firePrayerEvent(prayer, new Date(), true);
    },
    [firePrayerEvent]
  );

  const triggerTestAzkarNow = useCallback(
    (category?: string) => {
      const cat =
        category ?? resolveAzkarCategory(settingsRef.current.afterPrayerAzkar.category);
      const mode = settingsRef.current.afterPrayerAzkar.mode;
      playGentleChime(settingsRef.current.azanVolume * 0.7);
      setActiveAlert({
        id: `az_test_${Date.now()}`,
        kind: 'azkar',
        title: `Daily Azkar Reminder — ${cat}`,
        subtitle:
          mode === 'banner'
            ? 'Time for your daily remembrance (banner only mode)'
            : 'Reciting your selected daily Azkar now',
        azkarCategory: cat,
        firedAtMs: Date.now(),
      });
      sendBrowserNotification(
        `Daily Azkar — ${cat}`,
        'Take a peaceful moment to recite your daily remembrance.'
      );
      startAzkarRecitation(
        cat,
        settingsRef.current.afterPrayerAzkar.itemCount,
        mode !== 'banner'
      );
    },
    [sendBrowserNotification, startAzkarRecitation]
  );

  const syncSummaryRemindersToCloud = useCallback(
    (next: PrayerNotificationSettings) => {
      if (!user || !user.emailVerified) return;
      next.dailyAzkarSchedules.forEach((sch) => {
        const timeStr =
          sch.triggerMode === 'fixed_time'
            ? sch.fixedTime
            : `+${sch.delayMinutes}m`;
        setDoc(doc(db, 'users', user.uid, 'reminders', `azkar_${sch.id}`), {
          category: sch.category.slice(0, 60),
          label: sch.label.slice(0, 100),
          time: timeStr.slice(0, 10),
          enabled: Boolean(next.enabled && sch.enabled),
          updatedAt: serverTimestamp(),
        }).catch(() => null);
      });
    },
    [user]
  );

  const updateSettings = useCallback(
    (
      updater:
        | Partial<PrayerNotificationSettings>
        | ((prev: PrayerNotificationSettings) => PrayerNotificationSettings)
    ) => {
      setSettings((prev) => {
        const next =
          typeof updater === 'function' ? updater(prev) : { ...prev, ...updater };
        syncSummaryRemindersToCloud(next);
        return next;
      });
    },
    [syncSummaryRemindersToCloud]
  );

  const requestBrowserPermission = useCallback(async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      showToast('Browser notifications are not supported on this device');
      return 'unsupported' as const;
    }
    try {
      const res = await Notification.requestPermission();
      setPermissionState(res);
      if (res === 'granted') {
        updateSettings({ browserNotifications: true });
        showToast('Prayer & Azkar notifications enabled');
      } else {
        updateSettings({ browserNotifications: false });
        showToast('Notification permission denied — in-app alerts will still work');
      }
      return res;
    } catch {
      return 'unsupported' as const;
    }
  }, [showToast, updateSettings]);

  // Real-time background scheduler checking every 15 seconds
  useEffect(() => {
    const markFired = (key: string): boolean => {
      if (firedRef.current[key]) return false;
      firedRef.current[key] = Date.now();
      saveFiredLog(firedRef.current);
      return true;
    };

    const tick = () => {
      const cfg = settingsRef.current;
      if (!cfg.enabled) return;

      const now = new Date();
      const nowMs = now.getTime();
      const todayKey = getTodayKey(now);
      const p = prefsRef.current;

      const sched = computePrayerSchedule(
        p.lat,
        p.lng,
        now,
        p.calcMethod,
        p.asrMethod,
        p.adjustMinutes
      );

      const prayerTimesMap: Record<ObligatoryPrayer, Date> = {
        Fajr: sched.fajr,
        Dhuhr: sched.dhuhr,
        Asr: sched.asr,
        Maghrib: sched.maghrib,
        Isha: sched.isha,
      };

      // 1) Check exact prayer time & optional pre-prayer reminder
      for (const prayer of OBLIGATORY_PRAYERS) {
        const pCfg = cfg.perPrayer[prayer];
        if (!pCfg?.enabled) continue;
        const pTime = prayerTimesMap[prayer];
        const pMs = pTime.getTime();

        // Pre-prayer reminder (e.g. 10 min before)
        if (pCfg.preMinutes > 0) {
          const preMs = pMs - pCfg.preMinutes * 60 * 1000;
          if (nowMs >= preMs && nowMs - preMs < 90 * 1000) {
            if (markFired(`${todayKey}:${prayer}:pre:${pCfg.preMinutes}`)) {
              playGentleChime(cfg.azanVolume * 0.65);
              const title = `${prayer} in ${pCfg.preMinutes} minutes`;
              const subtitle = `${formatPrayerTime(pTime)} · Prepare for prayer (${p.selectedTown})`;
              setActiveAlert({
                id: `pre_${prayer}_${Date.now()}`,
                kind: 'pre_prayer',
                prayer,
                title,
                subtitle,
                firedAtMs: nowMs,
              });
              sendBrowserNotification(title, subtitle);
            }
          }
        }

        // Exact prayer time (with optional Adhan)
        if (nowMs >= pMs && nowMs - pMs < 90 * 1000) {
          if (markFired(`${todayKey}:${prayer}:exact`)) {
            firePrayerEvent(prayer, pTime, false);
          }
        }
      }

      // 2) Check customizable daily Azkar schedules (after anchor prayer OR fixed time)
      for (const sch of cfg.dailyAzkarSchedules) {
        if (!sch.enabled) continue;
        let targetMs = 0;
        if (sch.triggerMode === 'after_prayer') {
          const anchor = prayerTimesMap[sch.anchorPrayer];
          targetMs = anchor.getTime() + Math.max(1, sch.delayMinutes) * 60 * 1000;
        } else {
          const [hh, mm] = sch.fixedTime.split(':').map((x) => Number(x));
          if (Number.isNaN(hh) || Number.isNaN(mm)) continue;
          const dt = new Date(now);
          dt.setHours(hh, mm, 0, 0);
          targetMs = dt.getTime();
        }
        if (nowMs >= targetMs && nowMs - targetMs < 90 * 1000) {
          if (markFired(`${todayKey}:daily_azkar:${sch.id}:${sch.triggerMode}:${sch.delayMinutes}:${sch.fixedTime}`)) {
            playGentleChime(cfg.azanVolume * 0.7);
            const title = `Daily Azkar — ${sch.label}`;
            const subtitle =
              sch.triggerMode === 'after_prayer'
                ? `${sch.delayMinutes} min after ${sch.anchorPrayer}`
                : `Scheduled for ${sch.fixedTime}`;
            setActiveAlert({
              id: `daz_${sch.id}_${Date.now()}`,
              kind: 'azkar',
              title,
              subtitle,
              azkarCategory: sch.category,
              firedAtMs: nowMs,
            });
            sendBrowserNotification(title, subtitle);
            if (sch.autoRecite) {
              startAzkarRecitation(sch.category, cfg.afterPrayerAzkar.itemCount, true);
            }
          }
        }
      }

      // 3) Check pending post-prayer Azkar timer queue
      const dueTasks = pendingRef.current.filter((t) => nowMs >= t.dueAtMs);
      if (dueTasks.length > 0) {
        const remaining = pendingRef.current.filter((t) => nowMs < t.dueAtMs);
        setPendingAzkar(remaining);
        const task = dueTasks[dueTasks.length - 1];
        playGentleChime(cfg.azanVolume * 0.7);
        const title = `Time for ${task.category}`;
        const subtitle = task.label;
        setActiveAlert({
          id: `qaz_${task.id}_${Date.now()}`,
          kind: 'azkar',
          prayer: task.prayer,
          title,
          subtitle,
          azkarCategory: task.category,
          firedAtMs: nowMs,
        });
        sendBrowserNotification(title, subtitle);
        startAzkarRecitation(task.category, task.itemCount, task.autoRecite);
      }
    };

    const intervalId = window.setInterval(tick, 15000);
    // Run an initial check right away after mount
    tick();
    return () => window.clearInterval(intervalId);
  }, [firePrayerEvent, sendBrowserNotification, startAzkarRecitation]);

  return (
    <PrayerNotificationContext.Provider
      value={{
        settings,
        updateSettings,
        permissionState,
        requestBrowserPermission,
        activeAlert,
        dismissAlert,
        azanPlaying,
        azanPreviewId,
        previewAzan,
        stopAzan,
        azkarRecitation,
        startAzkarRecitation,
        nextAzkarItem,
        prevAzkarItem,
        stopAzkarRecitation,
        triggerTestPrayerAlert,
        triggerTestAzkarNow,
        pendingAzkar,
        cancelPendingAzkar,
      }}
    >
      {children}
    </PrayerNotificationContext.Provider>
  );
}

export function usePrayerNotifications() {
  const ctx = useContext(PrayerNotificationContext);
  if (!ctx) {
    throw new Error('usePrayerNotifications must be used inside PrayerNotificationProvider');
  }
  return ctx;
}
