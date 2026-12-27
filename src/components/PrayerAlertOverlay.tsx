import {
  Bell,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Play,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { usePrayerNotifications } from '../context/PrayerNotificationContext';

export function PrayerAlertOverlay() {
  const { prefs, setRoute } = useApp();
  const {
    settings,
    activeAlert,
    dismissAlert,
    azanPlaying,
    previewAzan,
    stopAzan,
    azkarRecitation,
    nextAzkarItem,
    prevAzkarItem,
    stopAzkarRecitation,
  } = usePrayerNotifications();

  if (!activeAlert && !azanPlaying && !azkarRecitation) return null;

  const currentAzkar = azkarRecitation?.items[azkarRecitation.currentIndex] ?? null;

  return (
    <div className="no-print shadow-lg">
      {/* Prayer Time / Adhan Alert Strip */}
      {(activeAlert || azanPlaying) && (
        <div className="bg-gradient-to-r from-[#073E27] via-[#0B5D3B] to-[#073E27] text-white border-b border-amber-400/60">
          <div className="max-w-7xl mx-auto px-3 md:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-8 h-8 rounded-full bg-amber-400 text-emerald-950 flex items-center justify-center shrink-0 animate-pulse">
                {azanPlaying ? <Volume2 className="w-4 h-4" /> : <Bell className="w-4 h-4" />}
              </span>
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold truncate">
                  {activeAlert?.title ?? 'Adhan Playing'}
                </div>
                {activeAlert?.subtitle && (
                  <div className="text-[11px] text-emerald-100/90 truncate">
                    {activeAlert.subtitle}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {azanPlaying ? (
                <button
                  type="button"
                  onClick={stopAzan}
                  className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Square className="w-3 h-3 fill-current" /> Stop Adhan
                </button>
              ) : activeAlert?.kind === 'prayer' ? (
                <button
                  type="button"
                  onClick={() =>
                    previewAzan(settings.azanVoiceId, activeAlert.prayer === 'Fajr')
                  }
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Play className="w-3 h-3 fill-current" /> Play Adhan
                </button>
              ) : null}

              <button
                type="button"
                onClick={() => setRoute('azkar')}
                className="px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" /> Open Azkar
              </button>

              <button
                type="button"
                onClick={() => {
                  stopAzan();
                  dismissAlert();
                }}
                className="p-1.5 rounded-lg hover:bg-white/15 text-emerald-100 cursor-pointer"
                aria-label="Dismiss alert"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Daily Azkar Recitation Card */}
      {azkarRecitation && currentAzkar && (
        <div className="bg-[#052B1B] text-white border-b border-amber-400/40">
          <div className="max-w-7xl mx-auto px-3 md:px-6 py-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-[11px] font-bold text-amber-300 inline-flex items-center gap-1.5">
                {azkarRecitation.loading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Volume2 className="w-3.5 h-3.5" />
                )}
                <span>
                  {azkarRecitation.category} · {azkarRecitation.currentIndex + 1}/
                  {azkarRecitation.items.length}
                </span>
                <span className="text-emerald-200/80 font-normal">
                  ({currentAzkar.reference})
                </span>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={prevAzkarItem}
                  className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
                  aria-label="Previous Azkar"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={nextAzkarItem}
                  className="p-1 rounded-lg hover:bg-white/15 cursor-pointer"
                  aria-label="Next Azkar"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={stopAzkarRecitation}
                  className="ml-1 px-2.5 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-[11px] font-bold cursor-pointer inline-flex items-center gap-1"
                >
                  <Square className="w-2.5 h-2.5 fill-current" /> Stop
                </button>
              </div>
            </div>

            <p dir="rtl" className="font-arabic text-xl sm:text-2xl text-right leading-[1.9]">
              {currentAzkar.arabic}
            </p>
            <p className="text-[11px] italic text-emerald-100/80">
              {currentAzkar.transliteration}
            </p>
            {settings.afterPrayerAzkar.showTranslation && (
              <p className="text-xs text-emerald-50/95">
                <strong>{prefs.language === 'ha' ? 'Hausa' : 'English'}:</strong>{' '}
                {prefs.language === 'ha' ? currentAzkar.hausa : currentAzkar.english}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
