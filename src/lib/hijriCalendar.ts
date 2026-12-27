/**
 * Pure Hijri (Islamic Umm al-Qura) Calendar Engine
 * Generates full 12-month Hijri years, accurate 29/30-day lunar months,
 * Ramadan schedules, Sunnah fasting markers, and Islamic occasions
 * without displaying Gregorian calendar dates.
 */

export interface HijriMonthMeta {
  number: number; // 1..12
  nameEn: string;
  nameAr: string;
  nameHa: string;
  isSacred: boolean;
  isRamadan: boolean;
  note: string;
}

export const HIJRI_MONTHS: HijriMonthMeta[] = [
  {
    number: 1,
    nameEn: 'Muharram',
    nameAr: 'المُحَرَّم',
    nameHa: 'Al-Muharram',
    isSacred: true,
    isRamadan: false,
    note: 'First month of the Islamic year & a sacred month. Includes the Day of Ashura (10th).',
  },
  {
    number: 2,
    nameEn: 'Safar',
    nameAr: 'صَفَر',
    nameHa: 'Safar',
    isSacred: false,
    isRamadan: false,
    note: 'Second month of the Islamic year. Recommended to fast the White Days (13th–15th).',
  },
  {
    number: 3,
    nameEn: "Rabi' al-Awwal",
    nameAr: 'رَبِيعُ الأَوَّل',
    nameHa: "Rabi'ul Awwal",
    isSacred: false,
    isRamadan: false,
    note: 'Third month of the Hijri calendar; historically marks the Hijrah arrival in Madinah.',
  },
  {
    number: 4,
    nameEn: "Rabi' ath-Thani",
    nameAr: 'رَبِيعُ الثَّانِي',
    nameHa: "Rabi'us Sani",
    isSacred: false,
    isRamadan: false,
    note: 'Fourth month of the Hijri year.',
  },
  {
    number: 5,
    nameEn: 'Jumada al-Ula',
    nameAr: 'جُمَادَى الأُولَى',
    nameHa: 'Jumadal Ula',
    isSacred: false,
    isRamadan: false,
    note: 'Fifth month of the Hijri year.',
  },
  {
    number: 6,
    nameEn: 'Jumada al-Akhirah',
    nameAr: 'جُمَادَى الآخِرَة',
    nameHa: 'Jumadal Akhira',
    isSacred: false,
    isRamadan: false,
    note: 'Sixth month of the Hijri year.',
  },
  {
    number: 7,
    nameEn: 'Rajab',
    nameAr: 'رَجَب',
    nameHa: 'Rajab',
    isSacred: true,
    isRamadan: false,
    note: 'Seventh month & one of the four sacred months in Islam.',
  },
  {
    number: 8,
    nameEn: "Sha'ban",
    nameAr: 'شَعْبَان',
    nameHa: "Sha'aban",
    isSacred: false,
    isRamadan: false,
    note: 'Eighth month preceding Ramadan; the Prophet (ﷺ) frequently fasted voluntarily in Sha’ban.',
  },
  {
    number: 9,
    nameEn: 'Ramadan',
    nameAr: 'رَمَضَان',
    nameHa: 'Ramadan',
    isSacred: false,
    isRamadan: true,
    note: 'Month of obligatory fasting and revelation of the Noble Qur’an.',
  },
  {
    number: 10,
    nameEn: 'Shawwal',
    nameAr: 'شَوَّال',
    nameHa: 'Shawwal',
    isSacred: false,
    isRamadan: false,
    note: 'Begins with Eid al-Fitr (1st) and features the recommended six voluntary fasts.',
  },
  {
    number: 11,
    nameEn: "Dhul Qi'dah",
    nameAr: 'ذُو القَعْدَة',
    nameHa: 'Zul Ki’dah',
    isSacred: true,
    isRamadan: false,
    note: 'Eleventh month & one of the four sacred months.',
  },
  {
    number: 12,
    nameEn: 'Dhul Hijjah',
    nameAr: 'ذُو الحِجَّة',
    nameHa: 'Zul Hajji',
    isSacred: true,
    isRamadan: false,
    note: 'Month of Hajj, Day of Arafah (9th), and Eid al-Adha (10th).',
  },
];

export interface HijriWeekdayMeta {
  index: number; // 0 = Sunday .. 6 = Saturday
  shortEn: string;
  nameEn: string;
  nameAr: string;
  shortAr: string;
}

export const HIJRI_WEEKDAYS: HijriWeekdayMeta[] = [
  { index: 0, shortEn: 'Sun', nameEn: 'Al-Ahad', nameAr: 'الأحد', shortAr: 'ح' },
  { index: 1, shortEn: 'Mon', nameEn: 'Al-Ithnayn', nameAr: 'الإثنين', shortAr: 'ن' },
  { index: 2, shortEn: 'Tue', nameEn: 'Ath-Thulatha', nameAr: 'الثلاثاء', shortAr: 'ث' },
  { index: 3, shortEn: 'Wed', nameEn: "Al-Arbi'a", nameAr: 'الأربعاء', shortAr: 'ر' },
  { index: 4, shortEn: 'Thu', nameEn: 'Al-Khamis', nameAr: 'الخميس', shortAr: 'خ' },
  { index: 5, shortEn: 'Fri', nameEn: "Al-Jumu'ah", nameAr: 'الجمعة', shortAr: 'ج' },
  { index: 6, shortEn: 'Sat', nameEn: 'As-Sabt', nameAr: 'السبت', shortAr: 'س' },
];

export interface HijriOccasion {
  id: string;
  month: number;
  day: number;
  name: string;
  nameAr: string;
  note: string;
  kind: 'eid' | 'fast' | 'sacred' | 'night';
}

export const HIJRI_OCCASIONS: HijriOccasion[] = [
  {
    id: 'new-year',
    month: 1,
    day: 1,
    name: 'Islamic New Year (Ras as-Sanah)',
    nameAr: 'رأس السنة الهجرية',
    note: 'First day of the new Hijri year in the sacred month of Muharram.',
    kind: 'sacred',
  },
  {
    id: 'tasua',
    month: 1,
    day: 9,
    name: "Tasu'a (9th Muharram)",
    nameAr: 'يوم تاسوعاء',
    note: 'Recommended fast paired with the Day of Ashura.',
    kind: 'fast',
  },
  {
    id: 'ashura',
    month: 1,
    day: 10,
    name: 'Day of Ashura (10th Muharram)',
    nameAr: 'يوم عاشوراء',
    note: 'Recommended fast that expiates the sins of the previous year.',
    kind: 'fast',
  },
  {
    id: 'rajab-start',
    month: 7,
    day: 1,
    name: 'Beginning of Rajab',
    nameAr: 'بداية شهر رجب',
    note: 'Entry into one of the four sacred months.',
    kind: 'sacred',
  },
  {
    id: 'ramadan-start',
    month: 9,
    day: 1,
    name: 'Start of Ramadan',
    nameAr: 'بداية شهر رمضان المبارك',
    note: 'First day of obligatory fasting and Tarawih prayers.',
    kind: 'sacred',
  },
  {
    id: 'last-ten',
    month: 9,
    day: 21,
    name: 'Last Ten Nights Begin (Odd Night)',
    nameAr: 'بداية العشر الأواخر',
    note: 'Seek Laylatul Qadr on odd nights (21st, 23rd, 25th, 27th, 29th Ramadan).',
    kind: 'night',
  },
  {
    id: 'qadr-27',
    month: 9,
    day: 27,
    name: '27th Night of Ramadan',
    nameAr: 'ليلة السابع والعشرين من رمضان',
    note: 'Special night of worship among the odd nights of the final ten.',
    kind: 'night',
  },
  {
    id: 'eid-fitr',
    month: 10,
    day: 1,
    name: 'Eid al-Fitr',
    nameAr: 'عيد الفطر المبارك',
    note: 'Festival concluding Ramadan; fasting is prohibited on this day.',
    kind: 'eid',
  },
  {
    id: 'dhul-hijjah-1',
    month: 12,
    day: 1,
    name: 'First 10 Days of Dhul Hijjah Begin',
    nameAr: 'بداية عشر ذي الحجة',
    note: 'Most virtuous days of the year for good deeds, dhikr, and voluntary fasting.',
    kind: 'sacred',
  },
  {
    id: 'arafah',
    month: 12,
    day: 9,
    name: 'Day of Arafah (9th Dhul Hijjah)',
    nameAr: 'يوم عرفة',
    note: 'Voluntary fast for non-pilgrims expiates sins of the past and coming year.',
    kind: 'fast',
  },
  {
    id: 'eid-adha',
    month: 12,
    day: 10,
    name: 'Eid al-Adha',
    nameAr: 'عيد الأضحى المبارك',
    note: 'Festival of Sacrifice (Yawm an-Nahr); fasting is prohibited.',
    kind: 'eid',
  },
  {
    id: 'tashreeq-1',
    month: 12,
    day: 11,
    name: 'Days of Tashreeq (11th–13th)',
    nameAr: 'أيام التشريق',
    note: 'Days of remembrance (Takbir), gratitude, and eating.',
    kind: 'eid',
  },
];

const OCCASION_LOOKUP = new Map<string, HijriOccasion>();
for (const occ of HIJRI_OCCASIONS) {
  OCCASION_LOOKUP.set(`${occ.month}-${occ.day}`, occ);
}

export interface HijriDayCell {
  key: string; // e.g., "1448-09-01" (pure Hijri key)
  year: number;
  month: number; // 1..12
  day: number; // 1..30
  weekdayIndex: number; // 0..6
  weekday: HijriWeekdayMeta;
  monthMeta: HijriMonthMeta;
  isToday: boolean;
  isWhiteDay: boolean; // 13, 14, 15 (except 13 Dhul Hijjah)
  isMonThuFast: boolean;
  isLastTenRamadan: boolean;
  isOddNightRamadan: boolean;
  occasion?: HijriOccasion;
  /** Used strictly internally to compute prayer/Suhoor/Iftar times for this lunar day. */
  solarAnchor: Date;
}

export interface HijriMonthData {
  year: number;
  month: number;
  meta: HijriMonthMeta;
  days: HijriDayCell[];
  leadingBlankCount: number; // 0..6 based on weekday of day 1
  totalDays: number;
}

export interface HijriYearData {
  year: number;
  totalDays: number;
  months: HijriMonthData[];
}

// ---------- Low-level Umm al-Qura conversion ----------

let cachedFormatter: Intl.DateTimeFormat | null | undefined;

function getUmmAlQuraFormatter(): Intl.DateTimeFormat | null {
  if (cachedFormatter !== undefined) return cachedFormatter;
  try {
    const fmt = new Intl.DateTimeFormat('en-TN-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    // Probe once to ensure environment supports islamic-umalqura
    const sample = fmt.formatToParts(new Date(Date.UTC(2026, 0, 1, 12, 0, 0)));
    const hasYear = sample.some((p) => p.type === 'year' && /^\d+$/.test(p.value));
    cachedFormatter = hasYear ? fmt : null;
  } catch {
    cachedFormatter = null;
  }
  return cachedFormatter;
}

/**
 * Fallback tabular Islamic calendar conversion (Kuwaiti algorithm)
 * only used if a browser lacks Intl islamic-umalqura support.
 */
function fallbackSolarToHijri(date: Date): { year: number; month: number; day: number } {
  const jd =
    Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000) +
    2440588;
  let l = jd - 1948440 + 10632;
  const n = Math.floor((l - 1) / 10631);
  l = l - 10631 * n + 354;
  const j =
    Math.floor((10985 - l) / 5316) * Math.floor((50 * l) / 17719) +
    Math.floor(l / 5670) * Math.floor((43 * l) / 15238);
  l =
    l -
    Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
    Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
    29;
  const month = Math.floor((24 * l) / 709);
  const day = l - Math.floor((709 * month) / 24);
  const year = 30 * n + j - 30;
  return { year, month, day };
}

export function solarToHijriNumeric(date: Date): { year: number; month: number; day: number } {
  const fmt = getUmmAlQuraFormatter();
  if (fmt) {
    const parts = fmt.formatToParts(date);
    const yStr = parts.find((p) => p.type === 'year')?.value ?? '';
    const mStr = parts.find((p) => p.type === 'month')?.value ?? '';
    const dStr = parts.find((p) => p.type === 'day')?.value ?? '';
    const year = parseInt(yStr.replace(/\D/g, ''), 10);
    const month = parseInt(mStr.replace(/\D/g, ''), 10);
    const day = parseInt(dStr.replace(/\D/g, ''), 10);
    if (year > 0 && month >= 1 && month <= 12 && day >= 1 && day <= 30) {
      return { year, month, day };
    }
  }
  return fallbackSolarToHijri(date);
}

export function formatHijriKey(year: number, month: number, day: number): string {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

export function formatHijriDateString(
  year: number,
  month: number,
  day: number,
  includeWeekday?: number
): string {
  const meta = HIJRI_MONTHS[month - 1] ?? HIJRI_MONTHS[0];
  const base = `${day} ${meta.nameEn} ${year} AH`;
  if (includeWeekday !== undefined) {
    const wd = HIJRI_WEEKDAYS[includeWeekday];
    if (wd) return `${wd.nameEn}, ${base}`;
  }
  return base;
}

export function formatHijriDateArabic(
  year: number,
  month: number,
  day: number,
  includeWeekday?: number
): string {
  const meta = HIJRI_MONTHS[month - 1] ?? HIJRI_MONTHS[0];
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  const toAr = (n: number) => String(n).replace(/\d/g, (d) => digits[Number(d)] ?? d);
  const base = `${toAr(day)} ${meta.nameAr} ${toAr(year)} هـ`;
  if (includeWeekday !== undefined) {
    const wd = HIJRI_WEEKDAYS[includeWeekday];
    if (wd) return `${wd.nameAr}، ${base}`;
  }
  return base;
}

export function toArabicDigits(n: number | string): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(n).replace(/\d/g, (d) => digits[Number(d)] ?? d);
}

export function getHijriToday(): {
  year: number;
  month: number;
  day: number;
  weekdayIndex: number;
  weekday: HijriWeekdayMeta;
  monthMeta: HijriMonthMeta;
  key: string;
  full: string;
  fullArabic: string;
} {
  const now = new Date();
  const anchor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  const { year, month, day } = solarToHijriNumeric(anchor);
  const weekdayIndex = anchor.getDay();
  const weekday = HIJRI_WEEKDAYS[weekdayIndex];
  const monthMeta = HIJRI_MONTHS[month - 1] ?? HIJRI_MONTHS[0];
  return {
    year,
    month,
    day,
    weekdayIndex,
    weekday,
    monthMeta,
    key: formatHijriKey(year, month, day),
    full: formatHijriDateString(year, month, day),
    fullArabic: formatHijriDateArabic(year, month, day, weekdayIndex),
  };
}

function addDays(base: Date, days: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + days, 12, 0, 0);
}

function findStartOfHijriYear(targetYear: number): Date {
  // Estimate using average lunar year length (354.36707 days) relative to today
  const now = new Date();
  const todayAnchor = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
  const current = solarToHijriNumeric(todayAnchor);

  const dayOffsetFromCurrentYearStart = (current.month - 1) * 29.53 + (current.day - 1);
  const yearsDiff = targetYear - current.year;
  let probe = addDays(
    todayAnchor,
    Math.round(yearsDiff * 354.36707 - dayOffsetFromCurrentYearStart)
  );

  // Coarse step until we land inside targetYear or right near 1 Muharram
  let guard = 0;
  while (guard < 40) {
    guard++;
    const h = solarToHijriNumeric(probe);
    const roughDaysDelta = (targetYear - h.year) * 354 + (1 - h.month) * 29 + (1 - h.day);
    if (Math.abs(roughDaysDelta) <= 2) break;
    probe = addDays(probe, roughDaysDelta);
  }

  // Walk forward/back day by day to land on exact 1 Muharram of targetYear
  let fineGuard = 0;
  while (fineGuard < 80) {
    fineGuard++;
    const h = solarToHijriNumeric(probe);
    if (h.year === targetYear && h.month === 1 && h.day === 1) {
      return probe;
    }
    if (h.year < targetYear || (h.year === targetYear && h.month === 1 && h.day < 1)) {
      probe = addDays(probe, 1);
    } else {
      probe = addDays(probe, -1);
    }
  }

  return probe;
}

const yearCache = new Map<string, HijriYearData>();

/**
 * Builds all 12 months (354 or 355 lunar days) of the requested Hijri year.
 */
export function buildHijriYearCalendar(targetYear: number): HijriYearData {
  const today = getHijriToday();
  const cacheKey = `${targetYear}:${today.key}`;
  const hit = yearCache.get(cacheKey);
  if (hit) return hit;

  const startAnchor = findStartOfHijriYear(targetYear);
  const monthBuckets: HijriDayCell[][] = Array.from({ length: 12 }, () => []);

  let cursor = startAnchor;
  for (let step = 0; step < 360; step++) {
    const h = solarToHijriNumeric(cursor);
    if (h.year > targetYear) break;
    if (h.year === targetYear && h.month >= 1 && h.month <= 12) {
      const wdIdx = cursor.getDay();
      const monthMeta = HIJRI_MONTHS[h.month - 1];
      const key = formatHijriKey(h.year, h.month, h.day);
      const isEidOrTashreeq =
        (h.month === 10 && h.day === 1) ||
        (h.month === 12 && (h.day === 10 || h.day === 11 || h.day === 12 || h.day === 13));
      const isWhiteDay = !isEidOrTashreeq && (h.day === 13 || h.day === 14 || h.day === 15);
      const isMonThuFast = !isEidOrTashreeq && h.month !== 9 && (wdIdx === 1 || wdIdx === 4);
      const isLastTenRamadan = h.month === 9 && h.day >= 21;
      const isOddNightRamadan = isLastTenRamadan && h.day % 2 === 1;

      monthBuckets[h.month - 1].push({
        key,
        year: h.year,
        month: h.month,
        day: h.day,
        weekdayIndex: wdIdx,
        weekday: HIJRI_WEEKDAYS[wdIdx],
        monthMeta,
        isToday: key === today.key,
        isWhiteDay,
        isMonThuFast,
        isLastTenRamadan,
        isOddNightRamadan,
        occasion: OCCASION_LOOKUP.get(`${h.month}-${h.day}`),
        solarAnchor: new Date(cursor.getTime()),
      });
    }
    cursor = addDays(cursor, 1);
  }

  const months: HijriMonthData[] = monthBuckets.map((days, idx) => {
    const meta = HIJRI_MONTHS[idx];
    return {
      year: targetYear,
      month: idx + 1,
      meta,
      days,
      leadingBlankCount: days.length > 0 ? days[0].weekdayIndex : 0,
      totalDays: days.length,
    };
  });

  const data: HijriYearData = {
    year: targetYear,
    totalDays: months.reduce((acc, m) => acc + m.totalDays, 0),
    months,
  };

  if (yearCache.size > 12) {
    yearCache.clear();
  }
  yearCache.set(cacheKey, data);
  return data;
}
