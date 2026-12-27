import { useEffect, useState } from 'react';
import { Compass, AlertTriangle, Navigation } from 'lucide-react';
import { computePrayerSchedule } from '../lib/prayerTimes';
import { useApp } from '../context/AppContext';

export function QiblaView() {
  const { prefs, showToast } = useApp();
  const [heading, setHeading] = useState<number | null>(null);
  const [sensorActive, setSensorActive] = useState(false);

  const schedule = computePrayerSchedule(prefs.lat, prefs.lng);
  const bearing = schedule.qiblaBearing;
  const relativeRotation = heading !== null ? (bearing - heading + 360) % 360 : bearing;

  useEffect(() => {
    const handler = (e: DeviceOrientationEvent) => {
      const webkit = (e as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkit === 'number') {
        setHeading(webkit);
      } else if (typeof e.alpha === 'number') {
        setHeading((360 - e.alpha) % 360);
      }
    };
    if (sensorActive) {
      window.addEventListener('deviceorientation', handler, true);
    }
    return () => window.removeEventListener('deviceorientation', handler, true);
  }, [sensorActive]);

  const enableCompass = async () => {
    const DOE = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof DOE.requestPermission === 'function') {
      try {
        const state = await DOE.requestPermission();
        if (state !== 'granted') {
          showToast('Compass permission denied. Follow the bearing angle manually.');
          return;
        }
      } catch {
        showToast('Compass sensor unavailable on this device.');
        return;
      }
    }
    setSensorActive(true);
    showToast('Move your phone in a figure-8 to calibrate the compass.');
  };

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10">
          <div className="text-xs text-amber-200 font-semibold mb-1">
            Direction to the Kaaba (21.4225°N, 39.8262°E)
          </div>
          <h1 className="text-2xl md:text-3xl font-bold">Qibla Direction Finder</h1>
          <p className="text-sm text-emerald-50/90 mt-1">
            Calculated for {prefs.selectedTown}, {prefs.selectedState} ({prefs.lat.toFixed(3)}°N, {prefs.lng.toFixed(3)}°E).
          </p>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
        <section className="lg:col-span-7 uc-surface rounded-2xl p-8 flex flex-col items-center justify-center">
          <div className="relative w-64 h-64 sm:w-80 sm:h-80 rounded-full border-4 uc-border uc-surface-alt flex items-center justify-center shadow-inner">
            <span className="absolute top-3 text-xs font-bold uc-text-muted">N</span>
            <span className="absolute bottom-3 text-xs font-bold uc-text-muted">S</span>
            <span className="absolute right-3 text-xs font-bold uc-text-muted">E</span>
            <span className="absolute left-3 text-xs font-bold uc-text-muted">W</span>
            <div className="absolute inset-6 rounded-full border border-dashed uc-border" />

            {/* Rotating Qibla Pointer */}
            <div
              className="absolute inset-0 flex items-start justify-center transition-transform duration-200"
              style={{ transform: `rotate(${relativeRotation}deg)` }}
            >
              <div className="mt-7 flex flex-col items-center">
                <div className="w-8 h-8 rounded-lg bg-[#0B5D3B] text-amber-300 flex items-center justify-center shadow-md">
                  <Navigation className="w-4 h-4 fill-current" />
                </div>
                <div className="w-1 h-20 sm:h-28 bg-gradient-to-b from-[#0B5D3B] to-amber-500 rounded-full" />
              </div>
            </div>

            <div className="relative z-10 text-center uc-surface rounded-full w-24 h-24 flex flex-col items-center justify-center shadow-sm">
              <div className="font-mono-num text-xl font-bold" style={{ color: 'var(--uc-primary)' }}>
                {bearing}°
              </div>
              <div className="text-[10px] uc-text-muted font-medium">from North</div>
            </div>
          </div>

          <button
            onClick={enableCompass}
            className="mt-6 px-5 py-2.5 rounded-xl uc-btn-primary text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            {sensorActive ? 'Compass Active' : 'Enable Live Device Compass'}
          </button>
        </section>

        <section className="lg:col-span-5 uc-surface rounded-2xl p-6 space-y-4">
          <h2 className="text-lg font-bold">Calibration & Guidance</h2>
          <p className="text-sm leading-relaxed uc-text-muted">
            From <strong>{prefs.selectedTown}</strong>, face <strong>{bearing}° clockwise from true North</strong> (generally East-Northeast across Nigeria).
          </p>
          <ol className="list-decimal list-inside space-y-2 text-sm">
            <li>Hold your device flat, parallel to the ground.</li>
            <li>Rotate slowly in a figure-8 motion to calibrate the magnetometer.</li>
            <li>Keep away from metallic objects, speakers, or magnetic phone cases.</li>
            <li>If no live compass sensor is present (e.g. desktop), orient North with a reference map and turn {bearing}° clockwise.</li>
          </ol>
          <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-xs flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>Magnetic interference from steel structures, cars, or electronics can temporarily skew compass readings.</span>
          </div>
        </section>
      </div>
    </div>
  );
}
