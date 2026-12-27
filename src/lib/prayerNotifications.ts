import { AZKAR_ITEMS, AzkarItem } from '../data/islamicContent';

export type ObligatoryPrayer = 'Fajr' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';

export const OBLIGATORY_PRAYERS: ObligatoryPrayer[] = [
  'Fajr',
  'Dhuhr',
  'Asr',
  'Maghrib',
  'Isha',
];

export interface AzanVoice {
  id: string;
  label: string;
  subtitle: string;
  url: string | null; // null = gentle offline synthesized chime
}

export const AZAN_VOICES: AzanVoice[] = [
  {
    id: 'makkah',
    label: 'Makkah (Masjid al-Haram)',
    subtitle: 'Classic Haram Adhan',
    url: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Makkah.mp3',
  },
  {
    id: 'alafasy',
    label: 'Mishary Rashid Alafasy',
    subtitle: 'Kuwait · Melodic Adhan',
    url: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Mishary%20Alafasi.mp3',
  },
  {
    id: 'abdulbasit',
    label: 'Abdul Basit Abdus Samad',
    subtitle: 'Egypt · Traditional Style',
    url: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Abed%20Albase6.mp3',
  },
  {
    id: 'minshawi',
    label: 'Muhammad Al-Minshawi',
    subtitle: 'Egypt · Measured Adhan',
    url: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Mohammad%20Almenshawy.mp3',
  },
  {
    id: 'qatami',
    label: 'Nasser Al-Qatami',
    subtitle: 'Riyadh · Soft Modern Style',
    url: 'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Nasser%20Alqatami.mp3',
  },
  {
    id: 'chime',
    label: 'Soft Chime Only (Silent Adhan)',
    subtitle: 'Works 100% offline · gentle tone',
    url: null,
  },
];

export const FAJR_SPECIAL_AZAN_URL =
  'https://raw.githubusercontent.com/abodehq/Athan-MP3/master/Sounds/Athan%20Al-fajer%20-%20Malek%20chebae.mp3';

export interface PerPrayerConfig {
  enabled: boolean;
  preMinutes: number; // 0 = exact prayer time; or 5, 10, 15, 30 min before
  azan: boolean; // optional Adhan specifically for this prayer
}

export type AzkarAutoCategory =
  | 'auto'
  | 'After-Prayer Azkar'
  | 'Morning Azkar'
  | 'Evening Azkar'
  | 'Before Sleeping'
  | 'Daily Supplications';

export interface DailyAzkarScheduleItem {
  id: 'morning' | 'evening' | 'sleep';
  label: string;
  category: 'Morning Azkar' | 'Evening Azkar' | 'Before Sleeping';
  enabled: boolean;
  triggerMode: 'after_prayer' | 'fixed_time';
  anchorPrayer: ObligatoryPrayer;
  delayMinutes: number; // customizable minutes after anchor prayer
  fixedTime: string; // HH:MM
  autoRecite: boolean;
}

export interface PrayerNotificationSettings {
  enabled: boolean;
  browserNotifications: boolean;
  globalAzanEnabled: boolean; // Optional Adhan master switch
  azanVoiceId: string;
  fajrSpecialAzan: boolean;
  azanVolume: number; // 0.1 - 1.0
  pauseQuranOnAlert: boolean;
  perPrayer: Record<ObligatoryPrayer, PerPrayerConfig>;
  afterPrayerAzkar: {
    enabled: boolean;
    delayMinutes: number; // customizable delay after prayer time
    category: AzkarAutoCategory;
    mode: 'voice' | 'banner' | 'both';
    itemCount: number; // 1..3 items recited in sequence
    showTranslation: boolean;
  };
  dailyAzkarSchedules: DailyAzkarScheduleItem[];
}

export const DEFAULT_PRAYER_NOTIF_SETTINGS: PrayerNotificationSettings = {
  enabled: true,
  browserNotifications: false,
  globalAzanEnabled: true,
  azanVoiceId: 'makkah',
  fajrSpecialAzan: true,
  azanVolume: 0.85,
  pauseQuranOnAlert: true,
  perPrayer: {
    Fajr: { enabled: true, preMinutes: 0, azan: true },
    Dhuhr: { enabled: true, preMinutes: 0, azan: true },
    Asr: { enabled: true, preMinutes: 0, azan: true },
    Maghrib: { enabled: true, preMinutes: 0, azan: true },
    Isha: { enabled: true, preMinutes: 0, azan: true },
  },
  afterPrayerAzkar: {
    enabled: true,
    delayMinutes: 10,
    category: 'auto',
    mode: 'both',
    itemCount: 2,
    showTranslation: true,
  },
  dailyAzkarSchedules: [
    {
      id: 'morning',
      label: 'Morning Azkar',
      category: 'Morning Azkar',
      enabled: true,
      triggerMode: 'after_prayer',
      anchorPrayer: 'Fajr',
      delayMinutes: 15,
      fixedTime: '06:00',
      autoRecite: true,
    },
    {
      id: 'evening',
      label: 'Evening Azkar',
      category: 'Evening Azkar',
      enabled: true,
      triggerMode: 'after_prayer',
      anchorPrayer: 'Asr',
      delayMinutes: 20,
      fixedTime: '17:30',
      autoRecite: true,
    },
    {
      id: 'sleep',
      label: 'Before Sleeping Azkar',
      category: 'Before Sleeping',
      enabled: true,
      triggerMode: 'fixed_time',
      anchorPrayer: 'Isha',
      delayMinutes: 60,
      fixedTime: '22:00',
      autoRecite: false,
    },
  ],
};

export const SETTINGS_STORAGE_KEY = 'uc_prayer_notif_settings_v1';
export const PENDING_AZKAR_STORAGE_KEY = 'uc_pending_azkar_queue_v1';
export const FIRED_LOG_STORAGE_KEY = 'uc_prayer_notif_fired_v1';

export function loadPrayerNotifSettings(): PrayerNotificationSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return DEFAULT_PRAYER_NOTIF_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<PrayerNotificationSettings>;
    return {
      ...DEFAULT_PRAYER_NOTIF_SETTINGS,
      ...parsed,
      perPrayer: {
        ...DEFAULT_PRAYER_NOTIF_SETTINGS.perPrayer,
        ...(parsed.perPrayer ?? {}),
      },
      afterPrayerAzkar: {
        ...DEFAULT_PRAYER_NOTIF_SETTINGS.afterPrayerAzkar,
        ...(parsed.afterPrayerAzkar ?? {}),
      },
      dailyAzkarSchedules:
        Array.isArray(parsed.dailyAzkarSchedules) && parsed.dailyAzkarSchedules.length > 0
          ? parsed.dailyAzkarSchedules
          : DEFAULT_PRAYER_NOTIF_SETTINGS.dailyAzkarSchedules,
    };
  } catch {
    return DEFAULT_PRAYER_NOTIF_SETTINGS;
  }
}

export function savePrayerNotifSettings(settings: PrayerNotificationSettings): void {
  try {
    localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage quota errors
  }
}

export function resolveAzkarCategory(
  configured: AzkarAutoCategory,
  prayer?: ObligatoryPrayer
): string {
  if (configured !== 'auto') return configured;
  if (prayer === 'Fajr') return 'Morning Azkar';
  if (prayer === 'Asr' || prayer === 'Maghrib') return 'Evening Azkar';
  if (prayer === 'Isha') return 'Before Sleeping';
  return 'After-Prayer Azkar';
}

export function getAzkarItemsForCategory(category: string, count = 2): AzkarItem[] {
  const matched = AZKAR_ITEMS.filter((i) => i.category === category);
  const pool = matched.length > 0 ? matched : AZKAR_ITEMS.filter((i) => i.category === 'After-Prayer Azkar');
  return pool.slice(0, Math.max(1, Math.min(3, count)));
}

export function getTodayKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getPrayerArabicName(prayer: ObligatoryPrayer): string {
  switch (prayer) {
    case 'Fajr':
      return 'الفجر';
    case 'Dhuhr':
      return 'الظهر';
    case 'Asr':
      return 'العصر';
    case 'Maghrib':
      return 'المغرب';
    case 'Isha':
      return 'العشاء';
  }
}

/** Gentle offline melodic chime via Web Audio API (no external file required). */
export function playGentleChime(volume = 0.7): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [523.25, 659.25, 783.99]; // C5 - E5 - G5 serene triad
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.22);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.22);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.02, volume * 0.18), now + idx * 0.22 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.22 + 0.75);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.22);
      osc.stop(now + idx * 0.22 + 0.8);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => null);
    }, 1800);
  } catch {
    // ignore Web Audio blocks
  }
}
