import {
  getInstantSurahVerses,
  OFFLINE_VERSES,
  stripLeadingBismillah,
  SURAHS,
} from './quranMeta';

export { stripLeadingBismillah };

export const TOTAL_MUSHAF_PAGES = 604;

export interface MushafAyah {
  number: number; // global ayah number 1..6236
  numberInSurah: number;
  surahNumber: number;
  surahName: string;
  surahEnglish: string;
  surahArabic: string;
  revelationType: 'Makki' | 'Madani';
  surahAyahCount: number;
  text: string;
  juz: number;
  page: number;
  hizbQuarter?: number;
  manzil?: number;
  ruku?: number;
  sajda?: boolean;
}

export interface MushafPageData {
  page: number;
  juz: number;
  surahNumbers: number[];
  surahHeadersArabic: string[];
  ayahs: MushafAyah[];
  source: 'live' | 'cache' | 'offline';
}

// Standard 604-page King Fahd Complex (Madani) starting page for each Surah (1..114)
export const SURAH_START_PAGES: Record<number, number> = {
  1: 1, 2: 2, 3: 50, 4: 77, 5: 106, 6: 128, 7: 151, 8: 177, 9: 187, 10: 208,
  11: 221, 12: 235, 13: 249, 14: 255, 15: 262, 16: 267, 17: 282, 18: 293, 19: 305, 20: 312,
  21: 322, 22: 332, 23: 342, 24: 350, 25: 359, 26: 367, 27: 377, 28: 385, 29: 396, 30: 404,
  31: 411, 32: 415, 33: 418, 34: 428, 35: 434, 36: 440, 37: 446, 38: 453, 39: 458, 40: 467,
  41: 477, 42: 483, 43: 489, 44: 496, 45: 499, 46: 502, 47: 507, 48: 511, 49: 515, 50: 518,
  51: 520, 52: 523, 53: 526, 54: 528, 55: 531, 56: 534, 57: 537, 58: 542, 59: 545, 60: 549,
  61: 551, 62: 553, 63: 554, 64: 556, 65: 558, 66: 560, 67: 562, 68: 564, 69: 566, 70: 568,
  71: 570, 72: 572, 73: 574, 74: 575, 75: 577, 76: 578, 77: 580, 78: 582, 79: 583, 80: 585,
  81: 586, 82: 587, 83: 587, 84: 589, 85: 590, 86: 591, 87: 591, 88: 592, 89: 593, 90: 594,
  91: 595, 92: 595, 93: 596, 94: 596, 95: 597, 96: 597, 97: 598, 98: 598, 99: 599, 100: 599,
  101: 600, 102: 600, 103: 601, 104: 601, 105: 601, 106: 602, 107: 602, 108: 602, 109: 603, 110: 603,
  111: 603, 112: 604, 113: 604, 114: 604,
};

// Standard starting page for each Juz (1..30) in the 604-page Madani Mushaf
export const JUZ_START_PAGES: readonly { juz: number; page: number; arabicName: string }[] = [
  { juz: 1, page: 1, arabicName: 'الجزء الأول' },
  { juz: 2, page: 22, arabicName: 'الجزء الثاني' },
  { juz: 3, page: 42, arabicName: 'الجزء الثالث' },
  { juz: 4, page: 62, arabicName: 'الجزء الرابع' },
  { juz: 5, page: 82, arabicName: 'الجزء الخامس' },
  { juz: 6, page: 102, arabicName: 'الجزء السادس' },
  { juz: 7, page: 121, arabicName: 'الجزء السابع' },
  { juz: 8, page: 142, arabicName: 'الجزء الثامن' },
  { juz: 9, page: 162, arabicName: 'الجزء التاسع' },
  { juz: 10, page: 182, arabicName: 'الجزء العاشر' },
  { juz: 11, page: 201, arabicName: 'الجزء الحادي عشر' },
  { juz: 12, page: 222, arabicName: 'الجزء الثاني عشر' },
  { juz: 13, page: 242, arabicName: 'الجزء الثالث عشر' },
  { juz: 14, page: 262, arabicName: 'الجزء الرابع عشر' },
  { juz: 15, page: 282, arabicName: 'الجزء الخامس عشر' },
  { juz: 16, page: 302, arabicName: 'الجزء السادس عشر' },
  { juz: 17, page: 322, arabicName: 'الجزء السابع عشر' },
  { juz: 18, page: 342, arabicName: 'الجزء الثامن عشر' },
  { juz: 19, page: 362, arabicName: 'الجزء التاسع عشر' },
  { juz: 20, page: 382, arabicName: 'الجزء العشرون' },
  { juz: 21, page: 402, arabicName: 'الجزء الحادي والعشرون' },
  { juz: 22, page: 422, arabicName: 'الجزء الثاني والعشرون' },
  { juz: 23, page: 442, arabicName: 'الجزء الثالث والعشرون' },
  { juz: 24, page: 462, arabicName: 'الجزء الرابع والعشرون' },
  { juz: 25, page: 482, arabicName: 'الجزء الخامس والعشرون' },
  { juz: 26, page: 502, arabicName: 'الجزء السادس والعشرون' },
  { juz: 27, page: 522, arabicName: 'الجزء السابع والعشرون' },
  { juz: 28, page: 542, arabicName: 'الجزء الثامن والعشرون' },
  { juz: 29, page: 562, arabicName: 'الجزء التاسع والعشرون' },
  { juz: 30, page: 582, arabicName: 'الجزء الثلاثون' },
];

export function toArabicIndicDigits(n: number | string): string {
  const map = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(n).replace(/\d/g, (d) => map[Number(d)] ?? d);
}

export function getJuzArabicLabel(juz: number): string {
  return JUZ_START_PAGES.find((j) => j.juz === juz)?.arabicName ?? `الجزء ${toArabicIndicDigits(juz)}`;
}

export function getSurahStartPage(surahNumber: number): number {
  return SURAH_START_PAGES[surahNumber] ?? 1;
}

export function getFirstSurahOnPage(page: number): number {
  let match = 1;
  for (let s = 1; s <= 114; s += 1) {
    if ((SURAH_START_PAGES[s] ?? 1) <= page) {
      match = s;
    } else {
      break;
    }
  }
  return match;
}

const PAGE_CACHE_PREFIX = 'uc_mushaf_p_v1_';
const MAX_MEMORY_PAGES = 24;
const memoryPageCache = new Map<number, MushafPageData>();
const inFlightPageFetches = new Map<number, Promise<MushafPageData | null>>();

function getMemoryPage(page: number): MushafPageData | undefined {
  const existing = memoryPageCache.get(page);
  if (!existing) return undefined;
  memoryPageCache.delete(page);
  memoryPageCache.set(page, existing);
  return existing;
}

function setMemoryPage(page: number, data: MushafPageData): void {
  if (memoryPageCache.has(page)) {
    memoryPageCache.delete(page);
  }
  memoryPageCache.set(page, data);
  while (memoryPageCache.size > MAX_MEMORY_PAGES) {
    const oldest = memoryPageCache.keys().next().value;
    if (oldest === undefined) break;
    memoryPageCache.delete(oldest);
  }
}

function getCandidateSurahsForPage(page: number): number[] {
  const candidates: number[] = [];
  for (let s = 1; s <= 114; s += 1) {
    const start = SURAH_START_PAGES[s] ?? 1;
    const nextStart = s < 114 ? (SURAH_START_PAGES[s + 1] ?? TOTAL_MUSHAF_PAGES) : TOTAL_MUSHAF_PAGES;
    if (start <= page && page <= nextStart) {
      candidates.push(s);
    }
  }
  return candidates;
}

function buildPageFromLocalFallback(page: number): MushafPageData | null {
  const ayahs: MushafAyah[] = [];
  const surahNumbers = new Set<number>();
  const candidateNumbers = getCandidateSurahsForPage(page);

  for (const num of candidateNumbers) {
    const s = SURAHS[num - 1];
    if (!s) continue;
    const localVerses = getInstantSurahVerses(s.number) ?? OFFLINE_VERSES[s.number];
    if (!localVerses) continue;
    for (const v of localVerses) {
      if (v.page === page) {
        surahNumbers.add(s.number);
        ayahs.push({
          number: s.number * 1000 + v.numberInSurah,
          numberInSurah: v.numberInSurah,
          surahNumber: s.number,
          surahName: s.name,
          surahEnglish: s.english,
          surahArabic: s.arabic,
          revelationType: s.type,
          surahAyahCount: s.ayahs,
          text: v.arabic,
          juz: v.juz ?? s.juz,
          page,
          hizbQuarter: v.hizbQuarter,
          ruku: v.ruku,
        });
      }
    }
  }

  if (ayahs.length === 0) return null;
  ayahs.sort((a, b) => a.surahNumber - b.surahNumber || a.numberInSurah - b.numberInSurah);
  const snList = Array.from(surahNumbers).sort((a, b) => a - b);
  return {
    page,
    juz: ayahs[0].juz,
    surahNumbers: snList,
    surahHeadersArabic: snList.map((n) => SURAHS.find((s) => s.number === n)?.arabic || ''),
    ayahs,
    source: 'offline',
  };
}

export function getCachedMushafPage(page: number): MushafPageData | null {
  const safe = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, Math.floor(page)));
  const mem = getMemoryPage(safe);
  if (mem) return mem;
  try {
    const raw = localStorage.getItem(`${PAGE_CACHE_PREFIX}${safe}`);
    if (raw) {
      const parsed = JSON.parse(raw) as MushafPageData;
      if (parsed && Array.isArray(parsed.ayahs) && parsed.ayahs.length > 0) {
        const cached: MushafPageData = { ...parsed, source: 'cache' };
        setMemoryPage(safe, cached);
        return cached;
      }
    }
  } catch {
    // ignore storage errors
  }
  return buildPageFromLocalFallback(safe);
}

export async function fetchMushafPage(
  page: number,
  options?: { signal?: AbortSignal; forceNetwork?: boolean }
): Promise<MushafPageData | null> {
  const safe = Math.max(1, Math.min(TOTAL_MUSHAF_PAGES, Math.floor(page)));

  if (!options?.forceNetwork) {
    const mem = getMemoryPage(safe);
    if (mem) return mem;
    try {
      const raw = localStorage.getItem(`${PAGE_CACHE_PREFIX}${safe}`);
      if (raw) {
        const parsed = JSON.parse(raw) as MushafPageData;
        if (parsed && Array.isArray(parsed.ayahs) && parsed.ayahs.length > 0) {
          const cached: MushafPageData = { ...parsed, source: 'cache' };
          setMemoryPage(safe, cached);
          return cached;
        }
      }
    } catch {
      // ignore
    }

    const existingFetch = inFlightPageFetches.get(safe);
    if (existingFetch) return existingFetch;
  }

  const runFetch = async (): Promise<MushafPageData | null> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 9000);
    const onOuterAbort = () => controller.abort();
    options?.signal?.addEventListener('abort', onOuterAbort, { once: true });

    try {
      const res = await fetch(`https://api.alquran.cloud/v1/page/${safe}/quran-uthmani`, {
        signal: controller.signal,
      });
      if (!res.ok) throw new Error('Failed to load Mushaf page');
      const json = await res.json();
      const rawAyahs = json?.data?.ayahs;
      if (!Array.isArray(rawAyahs) || rawAyahs.length === 0) {
        throw new Error('Empty Mushaf page payload');
      }

      const ayahs: MushafAyah[] = rawAyahs.map(
        (a: {
          number: number;
          numberInSurah: number;
          text: string;
          juz: number;
          page: number;
          hizbQuarter?: number;
          manzil?: number;
          ruku?: number;
          sajda?: boolean | { recommended?: boolean; obligatory?: boolean };
          surah: {
            number: number;
            englishName: string;
            englishNameTranslation?: string;
            name: string;
            revelationType: string;
            numberOfAyahs: number;
          };
        }) => {
          const sMeta = SURAHS.find((x) => x.number === a.surah.number);
          return {
            number: a.number,
            numberInSurah: a.numberInSurah,
            surahNumber: a.surah.number,
            surahName: sMeta?.name || a.surah.englishName,
            surahEnglish: sMeta?.english || a.surah.englishNameTranslation || '',
            surahArabic: sMeta?.arabic || a.surah.name.replace(/^سُورَةُ\s*/, ''),
            revelationType: a.surah.revelationType === 'Medinan' ? 'Madani' : 'Makki',
            surahAyahCount: sMeta?.ayahs || a.surah.numberOfAyahs,
            text: String(a.text || '').replace(/^\uFEFF/, '').trim(),
            juz: a.juz,
            page: a.page,
            hizbQuarter: a.hizbQuarter,
            manzil: a.manzil,
            ruku: a.ruku,
            sajda: Boolean(a.sajda),
          };
        }
      );

      const surahNumSet = new Set<number>();
      ayahs.forEach((a) => surahNumSet.add(a.surahNumber));
      const surahNumbers = Array.from(surahNumSet).sort((a, b) => a - b);

      const pageData: MushafPageData = {
        page: safe,
        juz: ayahs[0].juz,
        surahNumbers,
        surahHeadersArabic: surahNumbers.map(
          (n) => SURAHS.find((s) => s.number === n)?.arabic || ''
        ),
        ayahs,
        source: 'live',
      };

      setMemoryPage(safe, pageData);
      try {
        localStorage.setItem(`${PAGE_CACHE_PREFIX}${safe}`, JSON.stringify(pageData));
      } catch {
        // ignore quota overflow
      }
      return pageData;
    } catch {
      return buildPageFromLocalFallback(safe);
    } finally {
      window.clearTimeout(timer);
      options?.signal?.removeEventListener('abort', onOuterAbort);
      inFlightPageFetches.delete(safe);
    }
  };

  const promise = runFetch();
  if (!options?.forceNetwork) {
    inFlightPageFetches.set(safe, promise);
  }
  return promise;
}

export function prefetchAdjacentMushafPages(centerPage: number) {
  for (const delta of [1, -1]) {
    const p = centerPage + delta;
    if (p >= 1 && p <= TOTAL_MUSHAF_PAGES && !memoryPageCache.has(p) && !inFlightPageFetches.has(p)) {
      void fetchMushafPage(p);
    }
  }
}
