import { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Moon,
  Printer,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  HIJRI_MONTHS,
  HIJRI_OCCASIONS,
  HIJRI_WEEKDAYS,
  HijriDayCell,
  buildHijriYearCalendar,
  formatHijriDateArabic,
  formatHijriDateString,
  getHijriToday,
  toArabicDigits,
} from '../lib/hijriCalendar';
import { computePrayerSchedule, formatPrayerTime } from '../lib/prayerTimes';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';

type CalendarTab = 'year' | 'month' | 'ramadan';

const HIJRI_FASTS_STORAGE_KEY = 'uc_hijri_fasts_v1';

function loadHijriFasts(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(HIJRI_FASTS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

function loadShawwal(year: number): boolean[] {
  try {
    const raw = localStorage.getItem(`uc_shawwal_${year}`);
    if (raw) return JSON.parse(raw) as boolean[];
    const legacy = localStorage.getItem('uc_shawwal');
    if (legacy) return JSON.parse(legacy) as boolean[];
  } catch {
    // ignore
  }
  return [false, false, false, false, false, false];
}

export function HijriCalendarView() {
  const { prefs, user, showToast } = useApp();
  const today = useMemo(() => getHijriToday(), []);
  const now = useMemo(() => new Date(), []);

  const [selectedYear, setSelectedYear] = useState<number>(today.year);
  const [selectedMonth, setSelectedMonth] = useState<number>(today.month);
  const [activeTab, setActiveTab] = useState<CalendarTab>('year');
  const [selectedDayKey, setSelectedDayKey] = useState<string>(today.key);

  const [fastedMap, setFastedMap] = useState<Record<string, boolean>>(loadHijriFasts);
  const [shawwalDays, setShawwalDays] = useState<boolean[]>(() => loadShawwal(today.year));

  const yearData = useMemo(() => buildHijriYearCalendar(selectedYear), [selectedYear]);
  const monthData = yearData.months[selectedMonth - 1] ?? yearData.months[0];
  const ramadanData = yearData.months[8]; // 9th Hijri month = Ramadan

  // Locate selected day cell within active year (fall back to first day of selected month or today)
  const selectedCell: HijriDayCell = useMemo(() => {
    for (const m of yearData.months) {
      const found = m.days.find((d) => d.key === selectedDayKey);
      if (found) return found;
    }
    return monthData.days[0] ?? yearData.months[0].days[0];
  }, [yearData, monthData, selectedDayKey]);

  const todaySched = useMemo(
    () =>
      computePrayerSchedule(
        prefs.lat,
        prefs.lng,
        now,
        prefs.calcMethod,
        prefs.asrMethod,
        prefs.adjustMinutes
      ),
    [prefs.lat, prefs.lng, prefs.calcMethod, prefs.asrMethod, prefs.adjustMinutes, now]
  );

  const selectedDaySched = useMemo(() => {
    if (!selectedCell) return todaySched;
    return computePrayerSchedule(
      prefs.lat,
      prefs.lng,
      selectedCell.solarAnchor,
      prefs.calcMethod,
      prefs.asrMethod,
      prefs.adjustMinutes
    );
  }, [selectedCell, todaySched, prefs.lat, prefs.lng, prefs.calcMethod, prefs.asrMethod, prefs.adjustMinutes]);

  const ramadanRows = useMemo(() => {
    if (!ramadanData) return [];
    return ramadanData.days.map((cell) => {
      const sched = computePrayerSchedule(
        prefs.lat,
        prefs.lng,
        cell.solarAnchor,
        prefs.calcMethod,
        prefs.asrMethod,
        prefs.adjustMinutes
      );
      return { cell, sched };
    });
  }, [ramadanData, prefs.lat, prefs.lng, prefs.calcMethod, prefs.asrMethod, prefs.adjustMinutes]);

  const ramadanCompletedCount = useMemo(
    () => ramadanData?.days.filter((d) => fastedMap[d.key]).length ?? 0,
    [ramadanData, fastedMap]
  );

  const yearFastCount = useMemo(
    () =>
      yearData.months.reduce(
        (sum, m) => sum + m.days.filter((d) => fastedMap[d.key]).length,
        0
      ),
    [yearData, fastedMap]
  );

  const changeYear = (nextYear: number) => {
    const clamped = Math.max(1400, Math.min(1500, nextYear));
    setSelectedYear(clamped);
    setShawwalDays(loadShawwal(clamped));
  };

  const stepMonth = (delta: number) => {
    const next = selectedMonth + delta;
    if (next < 1) {
      changeYear(selectedYear - 1);
      setSelectedMonth(12);
    } else if (next > 12) {
      changeYear(selectedYear + 1);
      setSelectedMonth(1);
    } else {
      setSelectedMonth(next);
    }
  };

  const jumpToToday = () => {
    changeYear(today.year);
    setSelectedMonth(today.month);
    setSelectedDayKey(today.key);
  };

  const toggleFastDay = async (cell: HijriDayCell) => {
    const nextVal = !fastedMap[cell.key];
    const nextMap = { ...fastedMap, [cell.key]: nextVal };
    if (!nextVal) delete nextMap[cell.key];
    setFastedMap(nextMap);
    try {
      localStorage.setItem(HIJRI_FASTS_STORAGE_KEY, JSON.stringify(nextMap));
    } catch {
      // ignore storage quota errors
    }

    if (user && user.emailVerified) {
      try {
        await setDoc(doc(db, 'users', user.uid, 'fastingLogs', cell.key), {
          dateKey: cell.key,
          hijriDate: formatHijriDateString(cell.year, cell.month, cell.day),
          type: cell.month === 9 ? 'ramadan' : 'voluntary',
          status: nextVal ? 'completed' : 'removed',
          notes: `Logged from ${prefs.selectedTown}`,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/fastingLogs/${cell.key}`);
      }
    }

    showToast(
      nextVal
        ? `Fast marked: ${formatHijriDateString(cell.year, cell.month, cell.day)}`
        : `Fast removed: ${formatHijriDateString(cell.year, cell.month, cell.day)}`
    );
  };

  const toggleShawwal = (idx: number) => {
    const next = shawwalDays.map((v, i) => (i === idx ? !v : v));
    setShawwalDays(next);
    try {
      localStorage.setItem(`uc_shawwal_${selectedYear}`, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const yearOptions = useMemo(() => {
    const arr: number[] = [];
    for (let y = today.year - 3; y <= today.year + 6; y++) {
      arr.push(y);
    }
    return arr;
  }, [today.year]);

  const jumpToOccasion = (month: number, day: number) => {
    const m = yearData.months[month - 1];
    const targetCell = m?.days.find((d) => d.day === day);
    setSelectedMonth(month);
    if (targetCell) setSelectedDayKey(targetCell.key);
    setActiveTab(month === 9 ? 'ramadan' : 'month');
  };

  return (
    <div className="space-y-6 pb-10">
      {/* Pure Hijri Hero Header */}
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div>
            <div className="text-xs text-amber-200 font-semibold mb-1">
              Islamic Hijri Calendar (Umm al-Qura) · Pure Lunar Year
            </div>
            <h1 className="text-2xl md:text-3xl font-bold">{today.full}</h1>
            <p className="font-arabic text-xl md:text-2xl text-amber-100 mt-1" dir="rtl">
              {today.fullArabic}
            </p>
            <p className="text-xs text-emerald-50/85 mt-1.5">
              {today.weekday.nameEn} · {today.monthMeta.nameEn} ({today.monthMeta.nameAr}) · {prefs.selectedTown}
            </p>
          </div>
          <div className="flex flex-wrap gap-3 text-center">
            <div className="px-4 py-3 rounded-xl bg-white/15 border border-white/20">
              <div className="text-[11px] text-amber-200">Suhoor Ends (Fajr)</div>
              <div className="font-mono-num text-lg font-bold">{formatPrayerTime(todaySched.fajr)}</div>
            </div>
            <div className="px-4 py-3 rounded-xl bg-white/15 border border-white/20">
              <div className="text-[11px] text-amber-200">Iftar (Maghrib)</div>
              <div className="font-mono-num text-lg font-bold">{formatPrayerTime(todaySched.maghrib)}</div>
            </div>
            <div className="px-4 py-3 rounded-xl bg-white/15 border border-white/20">
              <div className="text-[11px] text-amber-200">Fasts ({selectedYear} AH)</div>
              <div className="font-mono-num text-lg font-bold">{yearFastCount}</div>
            </div>
          </div>
        </div>
      </section>

      {/* Year Controls & View Switcher */}
      <section className="uc-surface rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
        {/* Year selector */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => changeYear(selectedYear - 1)}
            className="p-2 rounded-xl uc-surface-alt border uc-border cursor-pointer hover:border-[#0B5D3B]"
            aria-label="Previous Hijri year"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <select
            value={selectedYear}
            onChange={(e) => changeYear(Number(e.target.value))}
            aria-label="Select Hijri year"
            className="px-3.5 py-2 rounded-xl uc-surface-alt border uc-border text-sm font-bold font-mono-num cursor-pointer"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y} AH ({toArabicDigits(y)} هـ)
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => changeYear(selectedYear + 1)}
            className="p-2 rounded-xl uc-surface-alt border uc-border cursor-pointer hover:border-[#0B5D3B]"
            aria-label="Next Hijri year"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <span className="text-xs uc-text-muted ml-1">
            {yearData.totalDays} lunar days · 12 months
          </span>
          {(selectedYear !== today.year || selectedMonth !== today.month) && (
            <button
              type="button"
              onClick={jumpToToday}
              className="px-3 py-1.5 rounded-xl uc-btn-primary text-xs font-semibold cursor-pointer ml-1"
            >
              Today ({today.day} {today.monthMeta.nameEn})
            </button>
          )}
        </div>

        {/* View Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 p-1 rounded-xl uc-surface-alt">
            {(
              [
                ['year', 'Full Year (12 Months)', CalendarDays],
                ['month', 'Month View', Calendar],
                ['ramadan', `Ramadan ${selectedYear}`, Moon],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap transition-colors ${
                  activeTab === id ? 'bg-[#0B5D3B] text-white' : 'uc-text-muted'
                }`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="px-3.5 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" /> Print
          </button>
        </div>
      </section>

      {/* Selected Hijri Day Inspector */}
      {selectedCell && (
        <section className="uc-surface rounded-2xl p-5 border uc-border flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold uc-gold-text">
              <span>{selectedCell.weekday.nameEn} ({selectedCell.weekday.nameAr})</span>
              {selectedCell.isToday && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-600/15 text-emerald-700 dark:text-emerald-300">
                  Today
                </span>
              )}
              {selectedCell.monthMeta.isSacred && (
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  Sacred Month
                </span>
              )}
              {selectedCell.monthMeta.isRamadan && (
                <span className="px-2 py-0.5 rounded-md bg-emerald-600 text-white">
                  Ramadan Fasting
                </span>
              )}
              {selectedCell.isWhiteDay && (
                <span className="px-2 py-0.5 rounded-md bg-amber-500/15 text-amber-700 dark:text-amber-300">
                  White Day (Ayyam al-Beed)
                </span>
              )}
              {selectedCell.isOddNightRamadan && (
                <span className="px-2 py-0.5 rounded-md bg-purple-500/15 text-purple-700 dark:text-purple-300">
                  Odd Night · Seek Laylatul Qadr
                </span>
              )}
            </div>
            <div className="text-xl font-bold flex flex-wrap items-baseline gap-3">
              <span>{formatHijriDateString(selectedCell.year, selectedCell.month, selectedCell.day)}</span>
              <span className="font-arabic text-lg uc-gold-text" dir="rtl">
                {formatHijriDateArabic(selectedCell.year, selectedCell.month, selectedCell.day)}
              </span>
            </div>
            {selectedCell.occasion ? (
              <p className="text-xs uc-text-muted">
                <strong>{selectedCell.occasion.name}</strong> — {selectedCell.occasion.note}
              </p>
            ) : selectedCell.isMonThuFast ? (
              <p className="text-xs uc-text-muted">
                Sunnah fast day ({selectedCell.weekday.nameEn}) — recommended voluntary fasting.
              </p>
            ) : (
              <p className="text-xs uc-text-muted">{selectedCell.monthMeta.note}</p>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <div className="px-3.5 py-2 rounded-xl uc-surface-alt text-center">
              <div className="text-[10px] uc-text-muted">Suhoor (Fajr)</div>
              <div className="font-mono-num text-sm font-bold">{formatPrayerTime(selectedDaySched.fajr)}</div>
            </div>
            <div className="px-3.5 py-2 rounded-xl uc-surface-alt text-center">
              <div className="text-[10px] uc-text-muted">Iftar (Maghrib)</div>
              <div className="font-mono-num text-sm font-bold">{formatPrayerTime(selectedDaySched.maghrib)}</div>
            </div>
            <button
              type="button"
              onClick={() => toggleFastDay(selectedCell)}
              className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap ${
                fastedMap[selectedCell.key] ? 'bg-emerald-600 text-white' : 'uc-btn-primary'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {fastedMap[selectedCell.key] ? 'Fasted' : 'Mark Fasted'}
            </button>
          </div>
        </section>
      )}

      {/* VIEW 1: FULL YEAR (ALL 12 HIJRI MONTHS) */}
      {activeTab === 'year' && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">
              Full Hijri Year Calendar — {selectedYear} AH ({toArabicDigits(selectedYear)} هـ)
            </h2>
            <div className="flex flex-wrap items-center gap-3 text-[11px] uc-text-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0B5D3B]" /> Today
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400" /> White Days (13–15)
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Fasted
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-600" /> Major Occasion
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {yearData.months.map((m) => (
              <article
                key={m.month}
                className={`uc-surface rounded-2xl p-4 space-y-3 border ${
                  m.meta.isRamadan
                    ? 'border-emerald-600 ring-1 ring-emerald-600/30'
                    : m.meta.isSacred
                      ? 'border-amber-500/50'
                      : 'uc-border'
                }`}
              >
                <div className="flex items-center justify-between gap-2 pb-2 border-b uc-border">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMonth(m.month);
                      setActiveTab(m.meta.isRamadan ? 'ramadan' : 'month');
                    }}
                    className="text-left cursor-pointer hover:opacity-80 min-w-0"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono-num text-[11px] font-bold uc-gold-text">
                        {String(m.month).padStart(2, '0')}
                      </span>
                      <h3 className="text-sm font-bold truncate">{m.meta.nameEn}</h3>
                      {m.meta.isRamadan && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-600 text-white">
                          Ramadan
                        </span>
                      )}
                      {m.meta.isSacred && !m.meta.isRamadan && (
                        <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          Sacred
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] uc-text-muted">{m.totalDays} lunar days</div>
                  </button>
                  <span className="font-arabic text-lg font-bold uc-gold-text shrink-0" dir="rtl">
                    {m.meta.nameAr}
                  </span>
                </div>

                {/* Weekday Header */}
                <div className="grid grid-cols-7 gap-1 text-center">
                  {HIJRI_WEEKDAYS.map((wd) => (
                    <div key={wd.index} className="text-[10px] font-semibold uc-text-muted py-0.5">
                      {wd.shortEn.slice(0, 2)}
                    </div>
                  ))}
                </div>

                {/* Day Cells */}
                <div className="grid grid-cols-7 gap-1 text-center">
                  {Array.from({ length: m.leadingBlankCount }).map((_, i) => (
                    <div key={`blank-${i}`} />
                  ))}
                  {m.days.map((d) => {
                    const isFasted = Boolean(fastedMap[d.key]);
                    const isSelected = selectedDayKey === d.key;
                    let cls = 'uc-surface-alt hover:border-[#0B5D3B]/50 border border-transparent';
                    if (d.isToday) {
                      cls = 'bg-[#0B5D3B] text-white font-bold ring-2 ring-amber-400';
                    } else if (isFasted) {
                      cls = 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-200 font-bold border border-emerald-500/40';
                    } else if (d.occasion?.kind === 'eid') {
                      cls = 'bg-amber-500/25 text-amber-900 dark:text-amber-200 font-bold border border-amber-500/50';
                    } else if (d.isWhiteDay) {
                      cls = 'bg-amber-400/15 font-semibold border border-amber-400/30';
                    } else if (d.isOddNightRamadan) {
                      cls = 'bg-purple-500/15 font-semibold border border-purple-400/30';
                    }
                    if (isSelected && !d.isToday) {
                      cls += ' ring-2 ring-[#0B5D3B]';
                    }
                    return (
                      <button
                        key={d.key}
                        type="button"
                        onClick={() => {
                          setSelectedMonth(m.month);
                          setSelectedDayKey(d.key);
                        }}
                        title={
                          d.occasion
                            ? `${formatHijriDateString(d.year, d.month, d.day)} — ${d.occasion.name}`
                            : formatHijriDateString(d.year, d.month, d.day, d.weekdayIndex)
                        }
                        className={`relative h-8 rounded-lg text-xs font-mono-num flex items-center justify-center cursor-pointer transition-colors ${cls}`}
                      >
                        {d.day}
                        {d.occasion && !d.isToday && (
                          <span className="absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-amber-600" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* VIEW 2: SINGLE HIJRI MONTH DETAIL */}
      {activeTab === 'month' && monthData && (
        <section className="uc-surface rounded-2xl p-5 md:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => stepMonth(-1)}
                className="p-2 rounded-xl uc-surface-alt border uc-border cursor-pointer"
                aria-label="Previous Hijri month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <span>{monthData.meta.nameEn} {selectedYear} AH</span>
                  <span className="font-arabic text-2xl uc-gold-text" dir="rtl">
                    {monthData.meta.nameAr}
                  </span>
                </h2>
                <p className="text-xs uc-text-muted">
                  Month {monthData.month} of 12 · {monthData.totalDays} lunar days · {monthData.meta.note}
                </p>
              </div>
              <button
                type="button"
                onClick={() => stepMonth(1)}
                className="p-2 rounded-xl uc-surface-alt border uc-border cursor-pointer"
                aria-label="Next Hijri month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Quick Month Chips */}
            <div className="flex flex-wrap gap-1">
              {HIJRI_MONTHS.map((hm) => (
                <button
                  key={hm.number}
                  type="button"
                  onClick={() => setSelectedMonth(hm.number)}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold cursor-pointer ${
                    selectedMonth === hm.number ? 'bg-[#0B5D3B] text-white' : 'uc-surface-alt uc-text-muted'
                  }`}
                >
                  {hm.number}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-7 gap-2 text-center">
            {HIJRI_WEEKDAYS.map((wd) => (
              <div key={wd.index} className="py-2 rounded-lg uc-surface-alt">
                <div className="text-xs font-bold">{wd.shortEn}</div>
                <div className="font-arabic text-xs uc-text-muted">{wd.nameAr}</div>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: monthData.leadingBlankCount }).map((_, i) => (
              <div key={`m-blank-${i}`} />
            ))}
            {monthData.days.map((d) => {
              const isFasted = Boolean(fastedMap[d.key]);
              const isSelected = selectedDayKey === d.key;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setSelectedDayKey(d.key)}
                  className={`min-h-[76px] md:min-h-[90px] p-2 rounded-xl border text-left flex flex-col justify-between cursor-pointer transition-colors ${
                    d.isToday
                      ? 'bg-[#0B5D3B] text-white border-amber-400 ring-2 ring-amber-400/70'
                      : isSelected
                        ? 'uc-surface-alt border-[#0B5D3B] ring-2 ring-[#0B5D3B]/40'
                        : isFasted
                          ? 'bg-emerald-500/15 border-emerald-500/40'
                          : d.occasion?.kind === 'eid'
                            ? 'bg-amber-500/20 border-amber-500/50'
                            : d.isWhiteDay
                              ? 'bg-amber-400/10 border-amber-400/35'
                              : 'uc-surface-alt uc-border hover:border-[#0B5D3B]/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-1">
                    <span className="font-mono-num text-sm md:text-base font-bold">{d.day}</span>
                    <span className={`font-arabic text-xs ${d.isToday ? 'text-amber-200' : 'uc-text-muted'}`}>
                      {toArabicDigits(d.day)}
                    </span>
                  </div>
                  <div className="space-y-0.5">
                    {d.occasion && (
                      <div className={`text-[10px] font-semibold leading-tight line-clamp-2 ${d.isToday ? 'text-amber-200' : 'uc-gold-text'}`}>
                        {d.occasion.name.split('(')[0].trim()}
                      </div>
                    )}
                    {!d.occasion && d.isWhiteDay && (
                      <div className={`text-[10px] font-medium ${d.isToday ? 'text-emerald-100' : 'uc-text-muted'}`}>
                        White Day
                      </div>
                    )}
                    {isFasted && (
                      <div className={`text-[10px] font-bold inline-flex items-center gap-0.5 ${d.isToday ? 'text-amber-200' : 'text-emerald-700 dark:text-emerald-300'}`}>
                        <CheckCircle2 className="w-2.5 h-2.5" /> Fasted
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* VIEW 3: FULL RAMADAN TIMETABLE (PURE HIJRI) */}
      {activeTab === 'ramadan' && ramadanData && (
        <section className="uc-surface rounded-2xl p-5 md:p-6 space-y-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b uc-border">
            <div>
              <div className="text-xs font-semibold uc-gold-text inline-flex items-center gap-1.5">
                <Moon className="w-3.5 h-3.5" /> Blessed Month of Fasting · Hijri Only
              </div>
              <h2 className="text-xl md:text-2xl font-bold flex flex-wrap items-center gap-2 mt-0.5">
                <span>Ramadan {selectedYear} AH Timetable</span>
                <span className="font-arabic text-2xl uc-gold-text" dir="rtl">
                  رَمَضَانُ {toArabicDigits(selectedYear)} هـ
                </span>
              </h2>
              <p className="text-xs uc-text-muted mt-0.5">
                {ramadanData.totalDays} days (1 Ramadan → {ramadanData.totalDays} Ramadan {selectedYear} AH) · Times computed for {prefs.selectedTown}
              </p>
            </div>
            <div className="p-3.5 rounded-xl uc-surface-alt min-w-[200px]">
              <div className="flex items-center justify-between text-xs font-semibold mb-1.5">
                <span>Ramadan Progress</span>
                <span className="font-mono-num uc-gold-text">
                  {ramadanCompletedCount} / {ramadanData.totalDays}
                </span>
              </div>
              <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#0B5D3B] transition-all"
                  style={{
                    width: `${Math.round((ramadanCompletedCount / Math.max(1, ramadanData.totalDays)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b uc-border uc-text-muted text-left">
                  <th className="py-2.5 px-2">Hijri Date</th>
                  <th className="py-2.5 px-2">Weekday</th>
                  <th className="py-2.5 px-2">
                    <span className="inline-flex items-center gap-1"><Moon className="w-3 h-3" /> Suhoor (Fajr)</span>
                  </th>
                  <th className="py-2.5 px-2">Dhuhr</th>
                  <th className="py-2.5 px-2">Asr</th>
                  <th className="py-2.5 px-2">
                    <span className="inline-flex items-center gap-1"><Sun className="w-3 h-3" /> Iftar (Maghrib)</span>
                  </th>
                  <th className="py-2.5 px-2">Isha</th>
                  <th className="py-2.5 px-2">Night</th>
                  <th className="py-2.5 px-2 text-right">Fast</th>
                </tr>
              </thead>
              <tbody className="divide-y uc-border">
                {ramadanRows.map(({ cell, sched }) => {
                  const done = Boolean(fastedMap[cell.key]);
                  return (
                    <tr
                      key={cell.key}
                      className={
                        cell.isToday
                          ? 'bg-emerald-500/15 font-bold'
                          : cell.isOddNightRamadan
                            ? 'bg-purple-500/10'
                            : done
                              ? 'bg-emerald-500/5'
                              : ''
                      }
                    >
                      <td className="py-2.5 px-2 font-semibold whitespace-nowrap">
                        <span>{cell.day} Ramadan {cell.year} AH</span>
                        <span className="font-arabic text-xs uc-text-muted ml-2" dir="rtl">
                          {toArabicDigits(cell.day)} رمضان
                        </span>
                      </td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        <span>{cell.weekday.shortEn}</span>
                        <span className="font-arabic text-xs uc-text-muted ml-1.5">{cell.weekday.nameAr}</span>
                      </td>
                      <td className="py-2.5 px-2 font-mono-num font-bold">{formatPrayerTime(sched.fajr)}</td>
                      <td className="py-2.5 px-2 font-mono-num">{formatPrayerTime(sched.dhuhr)}</td>
                      <td className="py-2.5 px-2 font-mono-num">{formatPrayerTime(sched.asr)}</td>
                      <td className="py-2.5 px-2 font-mono-num font-bold uc-gold-text">
                        {formatPrayerTime(sched.maghrib)}
                      </td>
                      <td className="py-2.5 px-2 font-mono-num">{formatPrayerTime(sched.isha)}</td>
                      <td className="py-2.5 px-2 whitespace-nowrap">
                        {cell.isOddNightRamadan ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-500/20 text-purple-700 dark:text-purple-200 text-[10px] font-bold">
                            <Sparkles className="w-2.5 h-2.5" />
                            {cell.day === 27 ? '27th Night' : 'Odd Night'}
                          </span>
                        ) : cell.isLastTenRamadan ? (
                          <span className="text-[10px] font-semibold uc-text-muted">Last 10</span>
                        ) : (
                          <span className="text-[10px] uc-text-muted">Day {cell.day}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <button
                          type="button"
                          onClick={() => toggleFastDay(cell)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer ${
                            done ? 'bg-emerald-600 text-white' : 'uc-surface-alt uc-text-muted'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          {done ? 'Done' : 'Mark'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Bottom Grid: Fasting Tracker & Year Occasions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Shawwal & Sunnah Tracker */}
        <section className="lg:col-span-5 uc-surface rounded-2xl p-6 space-y-5">
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Calendar className="w-5 h-5 uc-gold-text" /> Fasting Tracker ({selectedYear} AH)
          </h2>

          <div className="p-4 rounded-xl uc-surface-alt flex items-center justify-between gap-3">
            <div>
              <div className="text-sm font-semibold">Today's Hijri Fast</div>
              <div className="text-xs uc-text-muted">{today.full}</div>
            </div>
            <button
              type="button"
              onClick={() => {
                const todayYear = buildHijriYearCalendar(today.year);
                const cell = todayYear.months[today.month - 1]?.days.find((d) => d.key === today.key);
                if (cell) toggleFastDay(cell);
              }}
              className={`px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                fastedMap[today.key] ? 'bg-emerald-600 text-white' : 'uc-btn-primary'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              {fastedMap[today.key] ? 'Completed' : 'Mark Fasted'}
            </button>
          </div>

          <div>
            <div className="text-sm font-semibold mb-2">
              Six Days of Shawwal {selectedYear} AH ({shawwalDays.filter(Boolean).length}/6)
            </div>
            <div className="grid grid-cols-6 gap-2">
              {shawwalDays.map((done, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => toggleShawwal(i)}
                  className={`py-3 rounded-xl text-xs font-bold cursor-pointer transition-colors ${
                    done ? 'bg-[#0B5D3B] text-white' : 'uc-surface-alt'
                  }`}
                >
                  D{i + 1}
                </button>
              ))}
            </div>
          </div>

          <p className="text-xs uc-text-muted leading-relaxed">
            Recommended voluntary fasts in the Hijri calendar: Al-Ithnayn & Al-Khamis (Mondays & Thursdays), Ayyam al-Beed (13th, 14th, 15th of each Hijri month), Day of Arafah (9th Dhul Hijjah), and Tasu'a & Ashura (9th–10th Muharram).
          </p>
        </section>

        {/* Major Islamic Dates & Occasions (Hijri Dates Only) */}
        <section className="lg:col-span-7 uc-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-bold">
              Islamic Occasions — {selectedYear} AH
            </h2>
            <span className="font-arabic text-base uc-gold-text" dir="rtl">
              المناسبات الإسلامية {toArabicDigits(selectedYear)} هـ
            </span>
          </div>
          <div className="divide-y uc-border">
            {HIJRI_OCCASIONS.map((occ) => {
              const mData = yearData.months[occ.month - 1];
              const occCell = mData?.days.find((d) => d.day === occ.day);
              return (
                <button
                  key={occ.id}
                  type="button"
                  onClick={() => jumpToOccasion(occ.month, occ.day)}
                  className="w-full py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 text-left cursor-pointer hover:bg-emerald-500/5 px-2 -mx-2 rounded-xl transition-colors"
                >
                  <div>
                    <div className="text-sm font-semibold flex flex-wrap items-center gap-2">
                      <span>{occ.name}</span>
                      <span className="font-arabic text-xs uc-text-muted">{occ.nameAr}</span>
                    </div>
                    <div className="text-xs uc-text-muted">{occ.note}</div>
                  </div>
                  <div className="sm:text-right shrink-0">
                    <div className="text-xs font-bold uc-gold-text">
                      {occ.day} {HIJRI_MONTHS[occ.month - 1].nameEn} {selectedYear} AH
                    </div>
                    {occCell && (
                      <div className="text-[11px] uc-text-muted">
                        {occCell.weekday.nameEn} · {occCell.weekday.nameAr}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
