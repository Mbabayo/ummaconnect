import { useEffect, useState } from 'react';
import {
  Bell,
  BellOff,
  BookOpen,
  CheckCircle2,
  Clock,
  CloudDownload,
  Loader2,
  Play,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { usePrayerNotifications } from '../context/PrayerNotificationContext';
import {
  AZAN_VOICES,
  AzkarAutoCategory,
  DailyAzkarScheduleItem,
  FAJR_SPECIAL_AZAN_URL,
  OBLIGATORY_PRAYERS,
  ObligatoryPrayer,
  getPrayerArabicName,
} from '../lib/prayerNotifications';
import { downloadAzanAudio, isAzanCached } from '../lib/offlineMedia';

const DELAY_PRESETS = [5, 10, 15, 20, 30, 45, 60];
const PRE_PRAYER_OPTIONS = [
  { value: 0, label: 'At prayer time' },
  { value: 5, label: '5 min before' },
  { value: 10, label: '10 min before' },
  { value: 15, label: '15 min before' },
  { value: 30, label: '30 min before' },
];

export function PrayerNotificationSettings() {
  const {
    settings,
    updateSettings,
    permissionState,
    requestBrowserPermission,
    azanPlaying,
    azanPreviewId,
    previewAzan,
    stopAzan,
    triggerTestPrayerAlert,
    triggerTestAzkarNow,
    pendingAzkar,
    cancelPendingAzkar,
  } = usePrayerNotifications();

  const [azanOfflineReady, setAzanOfflineReady] = useState(false);
  const [savingAzan, setSavingAzan] = useState(false);

  const selectedAzanVoice =
    AZAN_VOICES.find((v) => v.id === settings.azanVoiceId) ?? AZAN_VOICES[0];

  useEffect(() => {
    let active = true;
    const check = async () => {
      if (!selectedAzanVoice.url) {
        if (active) setAzanOfflineReady(true);
        return;
      }
      const mainCached = await isAzanCached(selectedAzanVoice.url);
      if (active) setAzanOfflineReady(mainCached);
    };
    void check();
    return () => {
      active = false;
    };
  }, [selectedAzanVoice.url]);

  const handleSaveAzanOffline = async () => {
    if (!selectedAzanVoice.url || savingAzan) return;
    setSavingAzan(true);
    const okMain = await downloadAzanAudio(selectedAzanVoice.url);
    if (settings.fajrSpecialAzan) {
      await downloadAzanAudio(FAJR_SPECIAL_AZAN_URL);
    }
    setSavingAzan(false);
    setAzanOfflineReady(okMain);
  };

  const updatePrayer = (
    prayer: ObligatoryPrayer,
    patch: Partial<{ enabled: boolean; preMinutes: number; azan: boolean }>
  ) => {
    updateSettings((prev) => ({
      ...prev,
      perPrayer: {
        ...prev.perPrayer,
        [prayer]: { ...prev.perPrayer[prayer], ...patch },
      },
    }));
  };

  const updateAfterPrayer = (
    patch: Partial<typeof settings.afterPrayerAzkar>
  ) => {
    updateSettings((prev) => ({
      ...prev,
      afterPrayerAzkar: { ...prev.afterPrayerAzkar, ...patch },
    }));
  };

  const updateDailySchedule = (
    id: DailyAzkarScheduleItem['id'],
    patch: Partial<DailyAzkarScheduleItem>
  ) => {
    updateSettings((prev) => ({
      ...prev,
      dailyAzkarSchedules: prev.dailyAzkarSchedules.map((s) =>
        s.id === id ? { ...s, ...patch } : s
      ),
    }));
  };

  return (
    <section className="uc-surface rounded-2xl p-5 md:p-6 space-y-6 no-print">
      {/* Header & Master Switches */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b uc-border pb-4">
        <div className="space-y-1">
          <h2 className="text-lg font-bold inline-flex items-center gap-2">
            <Bell className="w-5 h-5 uc-gold-text" />
            Prayer Time Alerts, Optional Adhan &amp; Daily Azkar
          </h2>
          <p className="text-xs uc-text-muted max-w-2xl">
            Customize notifications for each prayer, enable or mute the Adhan call at any time, and schedule automatic daily Azkar recitation any number of minutes after prayer.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => updateSettings({ enabled: !settings.enabled })}
            className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
              settings.enabled
                ? 'bg-[#0B5D3B] text-white'
                : 'uc-surface-alt border uc-border uc-text-muted'
            }`}
          >
            {settings.enabled ? <Bell className="w-3.5 h-3.5" /> : <BellOff className="w-3.5 h-3.5" />}
            Alerts: {settings.enabled ? 'ON' : 'OFF'}
          </button>

          {permissionState !== 'unsupported' && permissionState !== 'granted' && (
            <button
              type="button"
              onClick={requestBrowserPermission}
              className="px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold cursor-pointer"
            >
              Enable Device Notifications
            </button>
          )}
          {permissionState === 'granted' && (
            <button
              type="button"
              onClick={() =>
                updateSettings({ browserNotifications: !settings.browserNotifications })
              }
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                settings.browserNotifications
                  ? 'border-[#0B5D3B] text-[#0B5D3B] dark:text-emerald-300 bg-[#0B5D3B]/10'
                  : 'uc-surface-alt uc-border uc-text-muted'
              }`}
            >
              Device Alerts: {settings.browserNotifications ? 'ON' : 'OFF'}
            </button>
          )}
        </div>
      </div>

      {/* Pending Post-Prayer Azkar Queue (if active) */}
      {pendingAzkar.length > 0 && (
        <div className="p-3.5 rounded-xl bg-amber-500/10 border border-amber-500/30 space-y-2">
          <div className="text-xs font-bold text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5" /> Upcoming Scheduled Azkar Recitation
          </div>
          <div className="flex flex-wrap gap-2">
            {pendingAzkar.map((task) => {
              const minsLeft = Math.max(
                0,
                Math.ceil((task.dueAtMs - Date.now()) / 60000)
              );
              return (
                <div
                  key={task.id}
                  className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/70 dark:bg-black/30 border border-amber-500/30 text-xs"
                >
                  <span className="font-semibold">{task.category}</span>
                  <span className="font-mono-num uc-text-muted">in {minsLeft} min</span>
                  <button
                    type="button"
                    onClick={() => cancelPendingAzkar(task.id)}
                    className="p-0.5 rounded hover:opacity-70 cursor-pointer"
                    aria-label="Cancel scheduled Azkar"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Optional Adhan Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 p-4 rounded-2xl uc-surface-alt border uc-border space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold inline-flex items-center gap-1.5">
                {settings.globalAzanEnabled ? (
                  <Volume2 className="w-4 h-4 uc-gold-text" />
                ) : (
                  <VolumeX className="w-4 h-4 uc-text-muted" />
                )}
                Adhan Call (Optional)
              </h3>
              <p className="text-[11px] uc-text-muted mt-0.5">
                Play the Adhan automatically at prayer time, or switch off for silent notifications only.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                updateSettings({ globalAzanEnabled: !settings.globalAzanEnabled })
              }
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${
                settings.globalAzanEnabled
                  ? 'bg-[#0B5D3B] text-white'
                  : 'uc-surface border uc-border uc-text-muted'
              }`}
            >
              {settings.globalAzanEnabled ? 'Adhan ON' : 'Muted'}
            </button>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-semibold uc-text-muted">
              Select Adhan Voice / Muezzin
            </label>
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {AZAN_VOICES.map((voice) => {
                const selected = settings.azanVoiceId === voice.id;
                const isPreviewing = azanPlaying && azanPreviewId === voice.id;
                return (
                  <div
                    key={voice.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-colors ${
                      selected
                        ? 'bg-[#0B5D3B]/10 border-[#0B5D3B]'
                        : 'uc-surface uc-border'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => updateSettings({ azanVoiceId: voice.id })}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="text-xs font-bold truncate">{voice.label}</div>
                      <div className="text-[10px] uc-text-muted truncate">{voice.subtitle}</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => previewAzan(voice.id)}
                      className="px-2.5 py-1 rounded-lg uc-surface-alt border uc-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
                    >
                      {isPreviewing ? (
                        <>
                          <Square className="w-3 h-3 fill-current" /> Stop
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-current" /> Preview
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={settings.fajrSpecialAzan}
                onChange={(e) =>
                  updateSettings({ fajrSpecialAzan: e.target.checked })
                }
                className="accent-[#0B5D3B]"
              />
              Use special Fajr Adhan
            </label>
            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={settings.pauseQuranOnAlert}
                onChange={(e) =>
                  updateSettings({ pauseQuranOnAlert: e.target.checked })
                }
                className="accent-[#0B5D3B]"
              />
              Pause Qur&apos;an audio on alert
            </label>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px] uc-text-muted">
              <span>Adhan &amp; Azkar Volume</span>
              <span className="font-mono-num font-bold">
                {Math.round(settings.azanVolume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.05}
              value={settings.azanVolume}
              onChange={(e) =>
                updateSettings({ azanVolume: Number(e.target.value) })
              }
              className="w-full accent-[#0B5D3B]"
            />
          </div>

          {selectedAzanVoice.url && (
            <div className="pt-1">
              {azanOfflineReady ? (
                <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Selected Adhan saved for offline prayer alerts
                </div>
              ) : (
                <button
                  type="button"
                  disabled={savingAzan}
                  onClick={() => void handleSaveAzanOffline()}
                  className="px-3 py-1.5 rounded-lg uc-surface border uc-border text-[11px] font-bold inline-flex items-center gap-1.5 hover:border-[#0B5D3B] disabled:opacity-50 cursor-pointer"
                >
                  {savingAzan ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CloudDownload className="w-3.5 h-3.5" />
                  )}
                  {savingAzan ? 'Saving Adhan...' : 'Save Adhan for Offline Alerts'}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Customizable Daily Azkar Recitation After Prayer */}
        <div className="lg:col-span-6 p-4 rounded-2xl uc-surface-alt border uc-border space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold inline-flex items-center gap-1.5">
                <BookOpen className="w-4 h-4 uc-gold-text" />
                Auto Daily Azkar After Prayer
              </h3>
              <p className="text-[11px] uc-text-muted mt-0.5">
                Automatically remind or recite daily Azkar aloud after your chosen number of minutes.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                updateAfterPrayer({ enabled: !settings.afterPrayerAzkar.enabled })
              }
              className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer shrink-0 ${
                settings.afterPrayerAzkar.enabled
                  ? 'bg-[#0B5D3B] text-white'
                  : 'uc-surface border uc-border uc-text-muted'
              }`}
            >
              {settings.afterPrayerAzkar.enabled ? 'Enabled' : 'Off'}
            </button>
          </div>

          <div className="space-y-2">
            <label className="block text-[11px] font-semibold uc-text-muted">
              Recite Azkar After (Minutes After Prayer)
            </label>
            <div className="flex flex-wrap gap-1.5">
              {DELAY_PRESETS.map((min) => (
                <button
                  key={min}
                  type="button"
                  onClick={() => updateAfterPrayer({ delayMinutes: min })}
                  className={`px-2.5 py-1.5 rounded-lg text-xs font-mono-num font-bold cursor-pointer border ${
                    settings.afterPrayerAzkar.delayMinutes === min
                      ? 'bg-[#0B5D3B] text-white border-[#0B5D3B]'
                      : 'uc-surface uc-border hover:opacity-80'
                  }`}
                >
                  {min}m
                </button>
              ))}
              <div className="inline-flex items-center gap-1 ml-auto">
                <input
                  type="number"
                  min={1}
                  max={180}
                  value={settings.afterPrayerAzkar.delayMinutes}
                  onChange={(e) =>
                    updateAfterPrayer({
                      delayMinutes: Math.max(
                        1,
                        Math.min(180, Number(e.target.value) || 1)
                      ),
                    })
                  }
                  className="w-16 px-2 py-1 text-xs font-mono-num font-bold rounded-lg uc-surface border uc-border text-center"
                />
                <span className="text-[11px] uc-text-muted">min</span>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uc-text-muted mb-1">
                Azkar Selection
              </label>
              <select
                value={settings.afterPrayerAzkar.category}
                onChange={(e) =>
                  updateAfterPrayer({
                    category: e.target.value as AzkarAutoCategory,
                  })
                }
                className="w-full px-2.5 py-2 text-xs rounded-xl uc-surface border uc-border font-semibold"
              >
                <option value="auto">Smart Auto (matches prayer time)</option>
                <option value="After-Prayer Azkar">After-Prayer Azkar</option>
                <option value="Morning Azkar">Morning Azkar</option>
                <option value="Evening Azkar">Evening Azkar</option>
                <option value="Before Sleeping">Before Sleeping</option>
                <option value="Daily Supplications">Daily Supplications</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uc-text-muted mb-1">
                Alert &amp; Recitation Mode
              </label>
              <select
                value={settings.afterPrayerAzkar.mode}
                onChange={(e) =>
                  updateAfterPrayer({
                    mode: e.target.value as 'voice' | 'banner' | 'both',
                  })
                }
                className="w-full px-2.5 py-2 text-xs rounded-xl uc-surface border uc-border font-semibold"
              >
                <option value="both">Voice Recitation + Banner</option>
                <option value="voice">Voice Recitation Aloud</option>
                <option value="banner">Silent Notification Only</option>
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs">
              <span className="uc-text-muted font-semibold">Recite count:</span>
              <select
                value={settings.afterPrayerAzkar.itemCount}
                onChange={(e) =>
                  updateAfterPrayer({ itemCount: Number(e.target.value) })
                }
                className="px-2 py-1 rounded-lg uc-surface border uc-border text-xs font-mono-num font-bold"
              >
                <option value={1}>1 Azkar</option>
                <option value={2}>2 Azkar</option>
                <option value={3}>3 Azkar</option>
              </select>
            </label>

            <label className="inline-flex items-center gap-2 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={settings.afterPrayerAzkar.showTranslation}
                onChange={(e) =>
                  updateAfterPrayer({ showTranslation: e.target.checked })
                }
                className="accent-[#0B5D3B]"
              />
              Show EN/Hausa translation
            </label>
          </div>
        </div>
      </div>

      {/* Per-Prayer Customization Table */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-bold">Customize Each Prayer</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {OBLIGATORY_PRAYERS.map((prayer) => {
            const pCfg = settings.perPrayer[prayer];
            return (
              <div
                key={prayer}
                className={`p-3.5 rounded-2xl border space-y-2.5 transition-colors ${
                  pCfg.enabled
                    ? 'uc-surface-alt border-[#0B5D3B]/40'
                    : 'uc-surface-alt uc-border opacity-60'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <div>
                    <div className="text-xs font-bold">{prayer}</div>
                    <div className="font-arabic text-sm uc-gold-text leading-none">
                      {getPrayerArabicName(prayer)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => updatePrayer(prayer, { enabled: !pCfg.enabled })}
                    className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                      pCfg.enabled
                        ? 'bg-[#0B5D3B] text-white'
                        : 'uc-surface border uc-border uc-text-muted'
                    }`}
                  >
                    {pCfg.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>

                <div>
                  <label className="block text-[10px] uc-text-muted mb-1">
                    Reminder timing
                  </label>
                  <select
                    value={pCfg.preMinutes}
                    disabled={!pCfg.enabled}
                    onChange={(e) =>
                      updatePrayer(prayer, { preMinutes: Number(e.target.value) })
                    }
                    className="w-full px-2 py-1 text-[11px] rounded-lg uc-surface border uc-border disabled:opacity-50"
                  >
                    {PRE_PRAYER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <label className="flex items-center justify-between text-[11px] cursor-pointer">
                  <span className="uc-text-muted">Play Adhan</span>
                  <input
                    type="checkbox"
                    disabled={!pCfg.enabled || !settings.globalAzanEnabled}
                    checked={pCfg.azan && settings.globalAzanEnabled}
                    onChange={(e) =>
                      updatePrayer(prayer, { azan: e.target.checked })
                    }
                    className="accent-[#0B5D3B]"
                  />
                </label>
              </div>
            );
          })}
        </div>
      </div>

      {/* Custom Daily Azkar Schedules (Morning / Evening / Sleep) */}
      <div className="space-y-2.5">
        <h3 className="text-sm font-bold">Daily Azkar Schedule (Morning, Evening &amp; Sleep)</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {settings.dailyAzkarSchedules.map((sch) => (
            <div
              key={sch.id}
              className="p-3.5 rounded-2xl uc-surface-alt border uc-border space-y-2.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="font-bold">{sch.label}</div>
                <button
                  type="button"
                  onClick={() => updateDailySchedule(sch.id, { enabled: !sch.enabled })}
                  className={`px-2.5 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                    sch.enabled ? 'bg-[#0B5D3B] text-white' : 'uc-surface border uc-border uc-text-muted'
                  }`}
                >
                  {sch.enabled ? 'ON' : 'OFF'}
                </button>
              </div>

              <select
                value={sch.triggerMode}
                onChange={(e) =>
                  updateDailySchedule(sch.id, {
                    triggerMode: e.target.value as 'after_prayer' | 'fixed_time',
                  })
                }
                className="w-full px-2 py-1.5 text-[11px] rounded-lg uc-surface border uc-border font-semibold"
              >
                <option value="after_prayer">Minutes after prayer</option>
                <option value="fixed_time">Fixed clock time</option>
              </select>

              {sch.triggerMode === 'after_prayer' ? (
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={180}
                    value={sch.delayMinutes}
                    onChange={(e) =>
                      updateDailySchedule(sch.id, {
                        delayMinutes: Math.max(1, Math.min(180, Number(e.target.value) || 1)),
                      })
                    }
                    className="w-16 px-2 py-1 font-mono-num font-bold text-[11px] rounded-lg uc-surface border uc-border text-center"
                  />
                  <span className="text-[11px] uc-text-muted">min after</span>
                  <select
                    value={sch.anchorPrayer}
                    onChange={(e) =>
                      updateDailySchedule(sch.id, {
                        anchorPrayer: e.target.value as ObligatoryPrayer,
                      })
                    }
                    className="flex-1 px-2 py-1 text-[11px] rounded-lg uc-surface border uc-border"
                  >
                    {OBLIGATORY_PRAYERS.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <input
                  type="time"
                  value={sch.fixedTime}
                  onChange={(e) =>
                    updateDailySchedule(sch.id, { fixedTime: e.target.value })
                  }
                  className="w-full px-2 py-1 font-mono-num text-xs rounded-lg uc-surface border uc-border"
                />
              )}

              <label className="inline-flex items-center gap-2 text-[11px] uc-text-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={sch.autoRecite}
                  onChange={(e) =>
                    updateDailySchedule(sch.id, { autoRecite: e.target.checked })
                  }
                  className="accent-[#0B5D3B]"
                />
                Auto-recite aloud
              </label>
            </div>
          ))}
        </div>
      </div>

      {/* Live Preview & Test Controls */}
      <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t uc-border">
        <button
          type="button"
          onClick={() => triggerTestPrayerAlert('Dhuhr')}
          className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Bell className="w-3.5 h-3.5" /> Test Prayer Notification
        </button>
        <button
          type="button"
          onClick={() => triggerTestAzkarNow()}
          className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <BookOpen className="w-3.5 h-3.5" /> Test Daily Azkar Recitation
        </button>
        {azanPlaying && (
          <button
            type="button"
            onClick={stopAzan}
            className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Square className="w-3.5 h-3.5 fill-current" /> Stop Adhan
          </button>
        )}
      </div>
    </section>
  );
}
