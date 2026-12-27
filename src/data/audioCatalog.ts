import { RECITERS, type Reciter } from './reciters';
import { SURAHS } from './quranMeta';
import quranCoverHero from '../assets/images/quran_cover_hero_1798349151255.jpg';
import audioMosqueNightBanner from '../assets/images/audio_mosque_night_banner_1798349151576.jpg';
import audioCoverLectures from '../assets/images/audio_cover_lectures_1798349152563.jpg';
import audioCoverAdhkar from '../assets/images/audio_cover_adhkar_1798349152186.jpg';
import audioCoverHistory from '../assets/images/audio_cover_history_1798349153236.jpg';

export const AUDIO_ARTWORK = {
  quranHero: quranCoverHero,
  mosqueBanner: audioMosqueNightBanner,
  lectures: audioCoverLectures,
  adhkar: audioCoverAdhkar,
  history: audioCoverHistory,
};

export const AUDIO_CATEGORIES = [
  "Qur'an Recitation",
  'Islamic Lectures',
  'Tafsir',
  'Hadith Lessons',
  'Adhkar',
  'Ruqyah',
  'Islamic Nasheeds',
  'Friday Khutbah',
  'Seerah',
  'Islamic History',
  "Children's Islamic Lessons",
] as const;

export type AudioCategory = (typeof AUDIO_CATEGORIES)[number];

export type AudioQuality = 'low' | 'standard' | 'high' | 'original';

export const AUDIO_QUALITY_OPTIONS: { id: AudioQuality; label: string; hint: string }[] = [
  { id: 'low', label: 'Low Data', hint: 'Saves mobile data (40–64 kbps where supported)' },
  { id: 'standard', label: 'Standard', hint: 'Balanced streaming (96–128 kbps)' },
  { id: 'high', label: 'High Quality', hint: 'Clear studio audio (128–192 kbps)' },
  { id: 'original', label: 'Original', hint: 'Full archive source quality' },
];

export const PLAYBACK_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;

export const SLEEP_PRESETS = [
  { label: '5 min', minutes: 5 },
  { label: '10 min', minutes: 10 },
  { label: '15 min', minutes: 15 },
  { label: '20 min', minutes: 20 },
  { label: '30 min', minutes: 30 },
  { label: '45 min', minutes: 45 },
  { label: '60 min', minutes: 60 },
  { label: '90 min', minutes: 90 },
] as const;

export type SleepTimerMode =
  | 'off'
  | 'countdown'
  | 'end_of_track'
  | 'end_of_surah'
  | 'end_of_playlist';

export interface AudioTrack {
  id: string;
  title: string;
  arabicTitle?: string;
  speaker: string;
  speakerArabic?: string;
  country: string;
  countryFlag?: string;
  category: AudioCategory;
  coverUrl?: string;
  speakerPhotoUrl?: string;
  audioUrl: string;
  qualityUrls?: Partial<Record<AudioQuality, string>>;
  durationSeconds?: number;
  description?: string;
  surahNumber?: number;
  reciterId?: string;
  ayahCount?: number;
  revelationType?: 'Makki' | 'Madani';
  juz?: number;
  allowDownload?: boolean;
  published?: boolean;
  sourceLabel?: string;
  addedAt?: string;
  isCustom?: boolean;
}

export interface AudioPlaylist {
  id: string;
  name: string;
  description?: string;
  tracks: AudioTrack[];
  createdAt: string;
  updatedAt: string;
}

export interface CustomReciterProfile {
  id: string;
  name: string;
  arabicName: string;
  style: string;
  country: string;
  photoUrl?: string;
  initials: string;
  baseUrl?: string;
  verified?: boolean;
}

export const COUNTRY_FLAGS: Record<string, string> = {
  Egypt: '🇪🇬',
  'Saudi Arabia': '🇸🇦',
  Kuwait: '🇰🇼',
  Nigeria: '🇳🇬',
  Sudan: '🇸🇩',
  Morocco: '🇲🇦',
  Yemen: '🇾🇪',
  Qatar: '🇶🇦',
  UAE: '🇦🇪',
  'United Kingdom': '🇬🇧',
  International: '🌍',
};

export function getCountryFlag(country: string): string {
  return COUNTRY_FLAGS[country] ?? '🌍';
}

// EveryAyah folder mapping for ayah-by-ayah recitation, memorisation & revision modes
export const RECITER_EVERYAYAH_FOLDERS: Record<string, { standard: string; high?: string; low?: string }> = {
  alafasy: { standard: 'Alafasy_128kbps', high: 'Alafasy_128kbps', low: 'Alafasy_64kbps' },
  sudais: { standard: 'Abdurrahmaan_As-Sudais_192kbps', high: 'Abdurrahmaan_As-Sudais_192kbps', low: 'Abdurrahmaan_As-Sudais_64kbps' },
  shuraim: { standard: 'Saood_ash-Shuraym_128kbps', high: 'Saood_ash-Shuraym_128kbps', low: 'Saood_ash-Shuraym_64kbps' },
  maher: { standard: 'MaherAlMuaiqly128kbps', high: 'MaherAlMuaiqly128kbps', low: 'Maher_AlMuaiqly_64kbps' },
  abdulbasit: { standard: 'Abdul_Basit_Murattal_192kbps', high: 'Abdul_Basit_Murattal_192kbps', low: 'Abdul_Basit_Murattal_64kbps' },
  husary: { standard: 'Husary_128kbps', high: 'Husary_128kbps', low: 'Husary_64kbps' },
  minshawi: { standard: 'Minshawy_Murattal_128kbps', high: 'Minshawy_Murattal_128kbps', low: 'Minshawy_Murattal_128kbps' },
  juhany: { standard: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps', high: 'Abdullaah_3awwaad_Al-Juhaynee_128kbps' },
  dosari: { standard: 'Yasser_Ad-Dussary_128kbps', high: 'Yasser_Ad-Dussary_128kbps' },
  alijaber: { standard: 'Ali_Jaber_64kbps', low: 'Ali_Jaber_64kbps' },
};

export function getEveryAyahFolderForReciter(reciterId: string, quality: AudioQuality): string {
  const entry = RECITER_EVERYAYAH_FOLDERS[reciterId] ?? RECITER_EVERYAYAH_FOLDERS.alafasy;
  if (quality === 'low' && entry.low) return entry.low;
  if ((quality === 'high' || quality === 'original') && entry.high) return entry.high;
  return entry.standard;
}

export function getCategoryCoverUrl(category: AudioCategory): string {
  switch (category) {
    case "Qur'an Recitation":
      return AUDIO_ARTWORK.quranHero;
    case 'Adhkar':
    case 'Ruqyah':
    case 'Islamic Nasheeds':
      return AUDIO_ARTWORK.adhkar;
    case 'Islamic History':
    case 'Seerah':
    case "Children's Islamic Lessons":
      return AUDIO_ARTWORK.history;
    case 'Islamic Lectures':
    case 'Tafsir':
    case 'Hadith Lessons':
    case 'Friday Khutbah':
    default:
      return AUDIO_ARTWORK.lectures;
  }
}

export function estimateSurahDurationSeconds(ayahs: number): number {
  // Approximate recitation duration (~24s average per ayah across typical Murattal reciters)
  if (!Number.isFinite(ayahs) || ayahs <= 0) return 180;
  return Math.max(45, Math.round(ayahs * 24));
}

export function formatAudioTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function buildSurahAudioTrack(reciter: Reciter, surahNumber: number): AudioTrack {
  const s = SURAHS.find((x) => x.number === surahNumber) ?? SURAHS[0];
  return {
    id: `quran:${reciter.id}:${s.number}`,
    title: `${s.number}. ${s.name}`,
    arabicTitle: s.arabic,
    speaker: reciter.name,
    speakerArabic: reciter.arabicName,
    country: reciter.country,
    countryFlag: getCountryFlag(reciter.country),
    category: "Qur'an Recitation",
    coverUrl: AUDIO_ARTWORK.quranHero,
    audioUrl: reciter.surahUrl(s.number),
    durationSeconds: estimateSurahDurationSeconds(s.ayahs),
    description: `Surah ${s.name} (${s.english}) — ${s.type} Surah · ${s.ayahs} Ayahs · Juz ${s.juz}. Hausa: ${s.hausa}.`,
    surahNumber: s.number,
    reciterId: reciter.id,
    ayahCount: s.ayahs,
    revelationType: s.type,
    juz: s.juz,
    allowDownload: true,
    published: true,
    sourceLabel: reciter.sourceLabel,
  };
}

export function resolveTrackUrlForQuality(track: AudioTrack, quality: AudioQuality): string {
  if (track.qualityUrls?.[quality]) return track.qualityUrls[quality] as string;
  if (quality === 'low' && track.surahNumber && track.reciterId === 'ghamdi') {
    const pad = String(track.surahNumber).padStart(3, '0');
    return `https://server7.mp3quran.net/s_gmd/${pad}.mp3`;
  }
  return track.audioUrl;
}

// Curated authentic playable Islamic audio selections across categories using verified mp3quran.net streams
// Additional custom lectures, Nasheeds, Khutbahs, and lessons can be added anytime by Admin in Audio Management.
export const CURATED_DISCOVERY_TRACKS: AudioTrack[] = [
  buildSurahAudioTrack(RECITERS.find((r) => r.id === 'husary') ?? RECITERS[0], 2),
  buildSurahAudioTrack(RECITERS.find((r) => r.id === 'alafasy') ?? RECITERS[0], 18),
  buildSurahAudioTrack(RECITERS.find((r) => r.id === 'sudais') ?? RECITERS[0], 36),
  buildSurahAudioTrack(RECITERS.find((r) => r.id === 'maher') ?? RECITERS[0], 55),
  buildSurahAudioTrack(RECITERS.find((r) => r.id === 'dosari') ?? RECITERS[0], 67),
  {
    id: 'ruqyah:alafasy:fatihah',
    title: 'Healing Ruqyah — Al-Fatihah Opening',
    arabicTitle: 'الرقية الشرعية — الفاتحة',
    speaker: 'Sheikh Mishary Rashid Alafasy',
    speakerArabic: 'مشاري راشد العفاسي',
    country: 'Kuwait',
    countryFlag: '🇰🇼',
    category: 'Ruqyah',
    coverUrl: AUDIO_ARTWORK.adhkar,
    audioUrl: 'https://server8.mp3quran.net/afs/001.mp3',
    surahNumber: 1,
    reciterId: 'alafasy',
    ayahCount: 7,
    allowDownload: true,
    published: true,
    description: 'Surah Al-Fatihah — The greatest Surah for healing, serenity, and spiritual protection.',
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'ruqyah:minshawi:muawwidhat',
    title: 'Evening Protection — Surah Al-Falaq',
    arabicTitle: 'سورة الفلق — الحصن المسائي',
    speaker: 'Sheikh Muhammad Siddiq Al-Minshawi',
    speakerArabic: 'محمد صديق المنشاوي',
    country: 'Egypt',
    countryFlag: '🇪🇬',
    category: 'Adhkar',
    coverUrl: AUDIO_ARTWORK.adhkar,
    audioUrl: 'https://server10.mp3quran.net/minsh/113.mp3',
    surahNumber: 113,
    reciterId: 'minshawi',
    ayahCount: 5,
    allowDownload: true,
    published: true,
    description: 'Recite three times morning and evening alongside Al-Ikhlas and An-Nas for protection.',
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'adhkar:alafasy:nas',
    title: 'Daily Protection — Surah An-Nas',
    arabicTitle: 'سورة الناس — أذكار الصباح والمساء',
    speaker: 'Sheikh Mishary Rashid Alafasy',
    speakerArabic: 'مشاري راشد العفاسي',
    country: 'Kuwait',
    countryFlag: '🇰🇼',
    category: 'Adhkar',
    coverUrl: AUDIO_ARTWORK.adhkar,
    audioUrl: 'https://server8.mp3quran.net/afs/114.mp3',
    surahNumber: 114,
    reciterId: 'alafasy',
    ayahCount: 6,
    allowDownload: true,
    published: true,
    description: 'Essential daily remembrance seeking refuge in the Lord of mankind.',
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'adhkar:husary:ikhlas',
    title: 'Tawheed Remembrance — Surah Al-Ikhlas',
    arabicTitle: 'سورة الإخلاص',
    speaker: 'Sheikh Mahmoud Khalil Al-Husary',
    speakerArabic: 'محمود خليل الحصري',
    country: 'Egypt',
    countryFlag: '🇪🇬',
    category: "Children's Islamic Lessons",
    coverUrl: AUDIO_ARTWORK.history,
    audioUrl: 'https://server13.mp3quran.net/husr/112.mp3',
    surahNumber: 112,
    reciterId: 'husary',
    ayahCount: 4,
    allowDownload: true,
    published: true,
    description: 'Clear, measured Murattal teaching recitation ideal for children and beginners.',
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'friday:shuraim:kahf',
    title: 'Friday Reading — Surah Al-Kahf',
    arabicTitle: 'سورة الكهف — نور الجمعة',
    speaker: 'Sheikh Saud Al-Shuraim',
    speakerArabic: 'سعود الشريم',
    country: 'Saudi Arabia',
    countryFlag: '🇸🇦',
    category: 'Friday Khutbah',
    coverUrl: AUDIO_ARTWORK.lectures,
    audioUrl: 'https://server7.mp3quran.net/shur/018.mp3',
    surahNumber: 18,
    reciterId: 'shuraim',
    ayahCount: 110,
    allowDownload: true,
    published: true,
    description: 'Sunnah recitation of Surah Al-Kahf on Friday, illuminating the heart between Jumu\'ah prayers.',
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'seerah:abdulbasit:yusuf',
    title: 'Stories of the Prophets — Surah Yusuf',
    arabicTitle: 'سورة يوسف — أحسن القصص',
    speaker: 'Sheikh Abdul Basit Abdus Samad',
    speakerArabic: 'عبد الباسط عبد الصمد',
    country: 'Egypt',
    countryFlag: '🇪🇬',
    category: 'Islamic History',
    coverUrl: AUDIO_ARTWORK.history,
    audioUrl: 'https://server7.mp3quran.net/basit/012.mp3',
    surahNumber: 12,
    reciterId: 'abdulbasit',
    ayahCount: 111,
    allowDownload: true,
    published: true,
    description: 'The timeless story of patience, forgiveness, and reliance upon Allah.',
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'seerah:maher:fath',
    title: 'Seerah Milestone — Surah Al-Fath',
    arabicTitle: 'سورة الفتح — صلح الحديبية',
    speaker: 'Sheikh Maher Al-Muaiqly',
    speakerArabic: 'ماهر المعيقلي',
    country: 'Saudi Arabia',
    countryFlag: '🇸🇦',
    category: 'Seerah',
    coverUrl: AUDIO_ARTWORK.history,
    audioUrl: 'https://server12.mp3quran.net/maher/048.mp3',
    surahNumber: 48,
    reciterId: 'maher',
    ayahCount: 29,
    allowDownload: true,
    published: true,
    description: 'Revealed following the Treaty of Hudaybiyyah — lessons in Prophetic wisdom and victory.',
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'tafsir:husary:luqman',
    title: 'Wisdom & Parenting — Surah Luqman',
    arabicTitle: 'سورة لقمان — دروس التربية',
    speaker: 'Sheikh Mahmoud Khalil Al-Husary',
    speakerArabic: 'محمود خليل الحصري',
    country: 'Egypt',
    countryFlag: '🇪🇬',
    category: 'Tafsir',
    coverUrl: AUDIO_ARTWORK.lectures,
    audioUrl: 'https://server13.mp3quran.net/husr/031.mp3',
    surahNumber: 31,
    reciterId: 'husary',
    ayahCount: 34,
    allowDownload: true,
    published: true,
    description: 'Contemplate the timeless counsels of Luqman al-Hakim to his son on faith, gratitude, and character.',
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'hadith:juhany:hujurat',
    title: 'Islamic Manners & Brotherhood — Al-Hujurat',
    arabicTitle: 'سورة الحجرات — الآداب والأخوة',
    speaker: 'Sheikh Abdullah Awad Al-Juhany',
    speakerArabic: 'عبد الله عواد الجهني',
    country: 'Saudi Arabia',
    countryFlag: '🇸🇦',
    category: 'Hadith Lessons',
    coverUrl: AUDIO_ARTWORK.lectures,
    audioUrl: 'https://server13.mp3quran.net/jhn/049.mp3',
    surahNumber: 49,
    reciterId: 'juhany',
    ayahCount: 18,
    allowDownload: true,
    published: true,
    description: 'Ethical foundations of Muslim community life, verifying news, and avoiding suspicion.',
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'lecture:alijaber:waqiah',
    title: 'Gratitude & Provision — Surah Al-Waqi\'ah',
    arabicTitle: 'سورة الواقعة',
    speaker: 'Sheikh Ali Jaber',
    speakerArabic: 'علي جابر',
    country: 'Saudi Arabia',
    countryFlag: '🇸🇦',
    category: 'Islamic Lectures',
    coverUrl: AUDIO_ARTWORK.lectures,
    audioUrl: 'https://server11.mp3quran.net/a_jbr/056.mp3',
    surahNumber: 56,
    reciterId: 'alijaber',
    ayahCount: 96,
    allowDownload: true,
    published: true,
    description: 'Reflective evening recitation reminding believers of the Hereafter and Allah\'s blessings.',
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
  {
    id: 'kids:husary:fil',
    title: 'Kids Memorisation — Surah Al-Fil',
    arabicTitle: 'سورة الفيل — حفظ الأطفال',
    speaker: 'Sheikh Mahmoud Khalil Al-Husary',
    speakerArabic: 'محمود خليل الحصري',
    country: 'Egypt',
    countryFlag: '🇪🇬',
    category: "Children's Islamic Lessons",
    coverUrl: AUDIO_ARTWORK.history,
    audioUrl: 'https://server13.mp3quran.net/husr/105.mp3',
    surahNumber: 105,
    reciterId: 'husary',
    ayahCount: 5,
    allowDownload: true,
    published: true,
    description: 'Teaching pace recitation of Surah Al-Fil for young learners.',
    sourceLabel: 'Public Islamic Audio Archive (mp3quran.net)',
  },
];

export const DEFAULT_STARTER_PLAYLISTS: AudioPlaylist[] = [
  {
    id: 'pl-friday-sunnah',
    name: 'Friday Sunnah & Protection',
    description: 'Al-Kahf, Al-Fatihah, and the Three Quls for blessed Fridays.',
    tracks: [
      buildSurahAudioTrack(RECITERS[0], 18),
      buildSurahAudioTrack(RECITERS[0], 1),
      buildSurahAudioTrack(RECITERS[0], 112),
      buildSurahAudioTrack(RECITERS[0], 113),
      buildSurahAudioTrack(RECITERS[0], 114),
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
  {
    id: 'pl-evening-serenity',
    name: 'Evening Serenity & Reflection',
    description: 'Surah Al-Mulk, Ya-Sin, and Ar-Rahman before sleep.',
    tracks: [
      buildSurahAudioTrack(RECITERS.find((r) => r.id === 'dosari') ?? RECITERS[0], 67),
      buildSurahAudioTrack(RECITERS.find((r) => r.id === 'maher') ?? RECITERS[0], 55),
      buildSurahAudioTrack(RECITERS.find((r) => r.id === 'sudais') ?? RECITERS[0], 36),
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
  },
];
