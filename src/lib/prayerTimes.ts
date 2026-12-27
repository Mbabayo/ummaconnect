import {
  CalculationMethod,
  Coordinates,
  Madhab,
  PrayerTimes,
  Qibla,
} from 'adhan';

export type CalcMethodId = 'MWL' | 'Egyptian' | 'UmmAlQura' | 'Karachi' | 'ISNA';
export type AsrMethod = 'standard' | 'hanafi';

export interface DailyPrayerSchedule {
  fajr: Date;
  sunrise: Date;
  dhuhr: Date;
  asr: Date;
  maghrib: Date;
  isha: Date;
  nextPrayerName: string;
  nextPrayerTime: Date;
  qiblaBearing: number;
}

export function getCalculationParams(method: CalcMethodId, asr: AsrMethod) {
  let params;
  switch (method) {
    case 'Egyptian':
      params = CalculationMethod.Egyptian();
      break;
    case 'UmmAlQura':
      params = CalculationMethod.UmmAlQura();
      break;
    case 'Karachi':
      params = CalculationMethod.Karachi();
      break;
    case 'ISNA':
      params = CalculationMethod.NorthAmerica();
      break;
    default:
      params = CalculationMethod.MuslimWorldLeague();
      break;
  }
  params.madhab = asr === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  return params;
}

function addMinutes(d: Date, mins: number): Date {
  return new Date(d.getTime() + mins * 60000);
}

export function computePrayerSchedule(
  lat: number,
  lng: number,
  date: Date = new Date(),
  method: CalcMethodId = 'MWL',
  asr: AsrMethod = 'standard',
  adjustMinutes = 0
): DailyPrayerSchedule {
  const coords = new Coordinates(lat, lng);
  const params = getCalculationParams(method, asr);
  const pt = new PrayerTimes(coords, date, params);

  const fajr = addMinutes(pt.fajr, adjustMinutes);
  const sunrise = addMinutes(pt.sunrise, adjustMinutes);
  const dhuhr = addMinutes(pt.dhuhr, adjustMinutes);
  const asrTime = addMinutes(pt.asr, adjustMinutes);
  const maghrib = addMinutes(pt.maghrib, adjustMinutes);
  const isha = addMinutes(pt.isha, adjustMinutes);

  const list = [
    { name: 'Fajr', time: fajr },
    { name: 'Sunrise', time: sunrise },
    { name: 'Dhuhr', time: dhuhr },
    { name: 'Asr', time: asrTime },
    { name: 'Maghrib', time: maghrib },
    { name: 'Isha', time: isha },
  ];

  const now = date.getTime();
  const upcoming = list.find((p) => p.name !== 'Sunrise' && p.time.getTime() > now);
  let nextPrayerName = upcoming?.name ?? 'Fajr';
  let nextPrayerTime = upcoming?.time ?? addMinutes(fajr, 24 * 60);

  if (!upcoming) {
    const tomorrow = new Date(date.getTime() + 86400000);
    const tomorrowPt = new PrayerTimes(coords, tomorrow, params);
    nextPrayerName = 'Fajr';
    nextPrayerTime = addMinutes(tomorrowPt.fajr, adjustMinutes);
  }

  return {
    fajr,
    sunrise,
    dhuhr,
    asr: asrTime,
    maghrib,
    isha,
    nextPrayerName,
    nextPrayerTime,
    qiblaBearing: Number(Qibla(coords).toFixed(1)),
  };
}

export function formatPrayerTime(date: Date): string {
  return date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export function formatCountdown(target: Date, now: Date): string {
  const diff = Math.max(0, Math.floor((target.getTime() - now.getTime()) / 1000));
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export function getHijriDateParts(date: Date = new Date()): {
  day: string;
  month: string;
  year: string;
  full: string;
  monthNumber: number;
} {
  try {
    const fmt = new Intl.DateTimeFormat('en-TN-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const parts = fmt.formatToParts(date);
    const day = parts.find((p) => p.type === 'day')?.value ?? '1';
    const month = parts.find((p) => p.type === 'month')?.value ?? '';
    const year = parts.find((p) => p.type === 'year')?.value ?? '';
    const numFmt = new Intl.DateTimeFormat('en-TN-u-ca-islamic-umalqura', { month: 'numeric' });
    const monthNumber = Number(numFmt.format(date)) || 1;
    return { day, month, year, full: `${day} ${month} ${year} AH`, monthNumber };
  } catch {
    return { day: String(date.getDate()), month: 'Hijri', year: '1448', full: '1448 AH', monthNumber: 1 };
  }
}

export function computeMonthlyTimetable(
  lat: number,
  lng: number,
  year: number,
  monthIndex: number,
  method: CalcMethodId,
  asr: AsrMethod,
  adjustMinutes = 0
) {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const rows = [];
  for (let d = 1; d <= daysInMonth; d++) {
    const dt = new Date(year, monthIndex, d, 12, 0, 0);
    const sched = computePrayerSchedule(lat, lng, dt, method, asr, adjustMinutes);
    rows.push({
      date: dt,
      day: d,
      hijri: getHijriDateParts(dt),
      fajr: sched.fajr,
      sunrise: sched.sunrise,
      dhuhr: sched.dhuhr,
      asr: sched.asr,
      maghrib: sched.maghrib,
      isha: sched.isha,
    });
  }
  return rows;
}
