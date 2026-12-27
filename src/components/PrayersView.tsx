import { useMemo, useRef, useState } from 'react';
import { Bell, BellOff, MapPin, Navigation, Printer, Search } from 'lucide-react';
import { ALL_NIGERIA_TOWNS_FLAT, NIGERIA_LOCATIONS } from '../data/nigeriaLocations';
import {
  AsrMethod,
  CalcMethodId,
  computePrayerSchedule,
  formatPrayerTime,
} from '../lib/prayerTimes';
import { buildHijriYearCalendar, getHijriToday, toArabicDigits } from '../lib/hijriCalendar';
import { useApp } from '../context/AppContext';
import { usePrayerNotifications } from '../context/PrayerNotificationContext';
import { PrayerNotificationSettings } from './PrayerNotificationSettings';

export function PrayersView() {
  const { prefs, updatePrefs, showToast } = useApp();
  const { settings } = usePrayerNotifications();
  const notifRef = useRef<HTMLDivElement | null>(null);
  const [townQuery, setTownQuery] = useState('');
  const [showMonthly, setShowMonthly] = useState(false);

  const currentStateObj =
    NIGERIA_LOCATIONS.find((s) => s.state === prefs.selectedState) ?? NIGERIA_LOCATIONS[0];

  const searchResults = useMemo(() => {
    const q = townQuery.trim().toLowerCase();
    if (!q) return [];
    return ALL_NIGERIA_TOWNS_FLAT.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.lga.toLowerCase().includes(q) ||
        t.state.toLowerCase().includes(q)
    ).slice(0, 12);
  }, [townQuery]);

  const schedule = useMemo(
    () =>
      computePrayerSchedule(
        prefs.lat,
        prefs.lng,
        new Date(),
        prefs.calcMethod,
        prefs.asrMethod,
        prefs.adjustMinutes
      ),
    [prefs.lat, prefs.lng, prefs.calcMethod, prefs.asrMethod, prefs.adjustMinutes]
  );

  const hijriToday = useMemo(() => getHijriToday(), []);
  const hijriMonthData = useMemo(
    () => buildHijriYearCalendar(hijriToday.year).months[hijriToday.month - 1],
    [hijriToday.year, hijriToday.month]
  );

  const monthly = useMemo(() => {
    if (!hijriMonthData) return [];
    return hijriMonthData.days.map((cell) => {
      const sched = computePrayerSchedule(
        prefs.lat,
        prefs.lng,
        cell.solarAnchor,
        prefs.calcMethod,
        prefs.asrMethod,
        prefs.adjustMinutes
      );
      return {
        key: cell.key,
        hijriDay: cell.day,
        weekdayShort: cell.weekday.shortEn,
        isToday: cell.isToday,
        fajr: sched.fajr,
        sunrise: sched.sunrise,
        dhuhr: sched.dhuhr,
        asr: sched.asr,
        maghrib: sched.maghrib,
        isha: sched.isha,
      };
    });
  }, [hijriMonthData, prefs.lat, prefs.lng, prefs.calcMethod, prefs.asrMethod, prefs.adjustMinutes]);

  const useGps = () => {
    if (!navigator.geolocation) {
      showToast('Geolocation not supported in this browser.');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        updatePrefs({
          lat: Number(pos.coords.latitude.toFixed(4)),
          lng: Number(pos.coords.longitude.toFixed(4)),
          selectedTown: 'Current GPS Location',
          selectedLga: `${pos.coords.latitude.toFixed(2)}°N, ${pos.coords.longitude.toFixed(2)}°E`,
          selectedState: 'GPS',
        });
        showToast('Prayer times updated for your GPS coordinates');
      },
      () => showToast('GPS permission denied. Please choose your Nigerian town manually.')
    );
  };

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden no-print">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="text-xs text-amber-200 font-semibold mb-1">
              All 36 Nigerian States + FCT Abuja · Astronomical Calculation (Adhan Engine)
            </div>
            <h1 className="text-2xl md:text-3xl font-bold">Nigerian Prayer Timetable</h1>
            <p className="text-sm text-emerald-50/90 mt-1 inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-amber-300" />
              {prefs.selectedTown} ({prefs.selectedLga}), {prefs.selectedState} · Qibla {schedule.qiblaBearing}°
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => notifRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              {settings.enabled ? <Bell className="w-4 h-4 text-amber-300" /> : <BellOff className="w-4 h-4" />}
              {settings.enabled
                ? `Alerts ON · ${settings.globalAzanEnabled ? 'Adhan ON' : 'Silent'}${settings.afterPrayerAzkar.enabled ? ` · Azkar +${settings.afterPrayerAzkar.delayMinutes}m` : ''}`
                : 'Alerts OFF'}
            </button>
            <button
              onClick={useGps}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 font-semibold text-xs inline-flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <Navigation className="w-4 h-4" /> Use GPS Location
            </button>
          </div>
        </div>
      </section>

      {/* Location Selector */}
      <section className="uc-surface rounded-2xl p-5 space-y-4 no-print">
        <div className="relative">
          <Search className="w-4 h-4 uc-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={townQuery}
            onChange={(e) => setTownQuery(e.target.value)}
            placeholder="Quick-search any Nigerian town, LGA, or state (e.g., Zaria, Daura, Ilorin, Lekki)..."
            className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none"
          />
          {searchResults.length > 0 && (
            <div className="absolute z-20 left-0 right-0 mt-1 uc-surface rounded-xl shadow-lg max-h-60 overflow-y-auto divide-y uc-border">
              {searchResults.map((t) => (
                <button
                  key={`${t.state}-${t.name}`}
                  onClick={() => {
                    updatePrefs({
                      selectedState: t.state,
                      selectedLga: t.lga,
                      selectedTown: t.name,
                      lat: t.lat,
                      lng: t.lng,
                    });
                    setTownQuery('');
                    showToast(`Updated location to ${t.name}, ${t.state}`);
                  }}
                  className="w-full text-left px-4 py-2.5 text-sm hover:opacity-80 cursor-pointer"
                >
                  <strong>{t.name}</strong> <span className="uc-text-muted text-xs">· {t.lga} · {t.state} ({t.zone})</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div>
            <label className="block text-xs font-semibold uc-text-muted mb-1">State (36 + FCT)</label>
            <select
              value={prefs.selectedState === 'GPS' ? currentStateObj.state : prefs.selectedState}
              onChange={(e) => {
                const st = NIGERIA_LOCATIONS.find((s) => s.state === e.target.value);
                if (st && st.towns[0]) {
                  updatePrefs({
                    selectedState: st.state,
                    selectedLga: st.towns[0].lga,
                    selectedTown: st.towns[0].name,
                    lat: st.towns[0].lat,
                    lng: st.towns[0].lng,
                  });
                }
              }}
              className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
            >
              {NIGERIA_LOCATIONS.map((s) => (
                <option key={s.state} value={s.state}>{s.state}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uc-text-muted mb-1">LGA / Town</label>
            <select
              value={prefs.selectedTown}
              onChange={(e) => {
                const town = currentStateObj.towns.find((t) => t.name === e.target.value);
                if (town) {
                  updatePrefs({
                    selectedTown: town.name,
                    selectedLga: town.lga,
                    lat: town.lat,
                    lng: town.lng,
                  });
                }
              }}
              className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
            >
              {currentStateObj.towns.map((t) => (
                <option key={t.name} value={t.name}>{t.name} ({t.lga})</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uc-text-muted mb-1">Method</label>
            <select
              value={prefs.calcMethod}
              onChange={(e) => updatePrefs({ calcMethod: e.target.value as CalcMethodId })}
              className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
            >
              <option value="MWL">Muslim World League</option>
              <option value="Egyptian">Egyptian General Authority</option>
              <option value="UmmAlQura">Umm al-Qura (Makkah)</option>
              <option value="Karachi">Univ. Islamic Sciences Karachi</option>
              <option value="ISNA">ISNA</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uc-text-muted mb-1">Asr School</label>
            <select
              value={prefs.asrMethod}
              onChange={(e) => updatePrefs({ asrMethod: e.target.value as AsrMethod })}
              className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
            >
              <option value="standard">Standard (Maliki/Shafi'i/Hanbali)</option>
              <option value="hanafi">Hanafi</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uc-text-muted mb-1">Adjust (mins)</label>
            <input
              type="number"
              min={-15}
              max={15}
              value={prefs.adjustMinutes}
              onChange={(e) => updatePrefs({ adjustMinutes: Number(e.target.value) || 0 })}
              className="w-full px-3 py-2 font-mono-num text-sm rounded-xl uc-surface-alt border uc-border"
            />
          </div>
        </div>
      </section>

      {/* Today's Cards */}
      <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[
          ['Fajr', schedule.fajr],
          ['Sunrise', schedule.sunrise],
          ['Dhuhr', schedule.dhuhr],
          ['Asr', schedule.asr],
          ['Maghrib', schedule.maghrib],
          ['Isha', schedule.isha],
        ].map(([name, dt]) => {
          const isNext = name === schedule.nextPrayerName;
          return (
            <div
              key={name as string}
              className={`rounded-2xl p-5 text-center ${
                isNext ? 'bg-[#0B5D3B] text-white' : 'uc-surface'
              }`}
            >
              <div className={`text-xs font-semibold ${isNext ? 'text-amber-300' : 'uc-text-muted'}`}>
                {name as string}
              </div>
              <div className="font-mono-num text-xl font-bold mt-2">
                {formatPrayerTime(dt as Date)}
              </div>
              {isNext && <div className="text-[11px] text-emerald-100 mt-1">Next prayer</div>}
            </div>
          );
        })}
      </section>

      {/* Prayer Notifications, Optional Adhan & Customizable Daily Azkar Recitation */}
      <div ref={notifRef}>
        <PrayerNotificationSettings />
      </div>

      {/* Monthly Hijri Timetable & Printable Calendar */}
      <section className="uc-surface rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold flex flex-wrap items-center gap-2">
            <span>
              Hijri Monthly Timetable — {hijriToday.monthMeta.nameEn} {hijriToday.year} AH
            </span>
            <span className="font-arabic text-lg uc-gold-text" dir="rtl">
              {hijriToday.monthMeta.nameAr} {toArabicDigits(hijriToday.year)} هـ
            </span>
          </h2>
          <div className="flex gap-2 no-print">
            <button
              onClick={() => setShowMonthly((v) => !v)}
              className="px-4 py-2 rounded-xl uc-surface-alt text-xs font-semibold cursor-pointer"
            >
              {showMonthly ? 'Hide Table' : 'Show Full Hijri Month'}
            </button>
            <button
              onClick={() => {
                setShowMonthly(true);
                setTimeout(() => window.print(), 100);
              }}
              className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" /> Print Calendar
            </button>
          </div>
        </div>
        {showMonthly && (
          <div className="overflow-x-auto">
            <table className="w-full text-xs border-collapse">
              <thead>
                <tr className="border-b uc-border uc-text-muted text-left">
                  <th className="py-2 pr-2">Hijri Date</th>
                  <th className="py-2 px-2">Day</th>
                  <th className="py-2 px-2">Fajr</th>
                  <th className="py-2 px-2">Sunrise</th>
                  <th className="py-2 px-2">Dhuhr</th>
                  <th className="py-2 px-2">Asr</th>
                  <th className="py-2 px-2">Maghrib</th>
                  <th className="py-2 pl-2">Isha</th>
                </tr>
              </thead>
              <tbody className="divide-y uc-border font-mono-num">
                {monthly.map((row) => (
                  <tr key={row.key} className={row.isToday ? 'bg-emerald-500/10 font-bold' : ''}>
                    <td className="py-2 pr-2 font-sans whitespace-nowrap">
                      {row.hijriDay} {hijriToday.monthMeta.nameEn}
                    </td>
                    <td className="py-2 px-2 font-sans">{row.weekdayShort}</td>
                    <td className="py-2 px-2">{formatPrayerTime(row.fajr)}</td>
                    <td className="py-2 px-2">{formatPrayerTime(row.sunrise)}</td>
                    <td className="py-2 px-2">{formatPrayerTime(row.dhuhr)}</td>
                    <td className="py-2 px-2">{formatPrayerTime(row.asr)}</td>
                    <td className="py-2 px-2">{formatPrayerTime(row.maghrib)}</td>
                    <td className="py-2 pl-2">{formatPrayerTime(row.isha)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
