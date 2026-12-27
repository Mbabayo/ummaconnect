import { useMemo, useState } from 'react';
import { Building2, Clock, ExternalLink, MapPin, Navigation, Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { NIGERIA_MASJIDS } from '../data/expansionContent';

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function MasjidLocatorView() {
  const { prefs, showToast } = useApp();
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('All');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);

  const states = useMemo(
    () => ['All', ...Array.from(new Set(NIGERIA_MASJIDS.map((m) => m.state))).sort()],
    []
  );

  const handleUseGps = () => {
    if (!navigator.geolocation) {
      showToast('GPS geolocation is not available in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
        showToast('Sorted by distance from your GPS location');
      },
      () => {
        setLocating(false);
        setCoords({ lat: prefs.lat, lng: prefs.lng });
        showToast(`Using saved town (${prefs.selectedTown}) for distance sorting`);
      },
      { timeout: 6000 }
    );
  };

  const refLat = coords?.lat ?? prefs.lat;
  const refLng = coords?.lng ?? prefs.lng;

  const results = useMemo(() => {
    const q = search.trim().toLowerCase();
    return NIGERIA_MASJIDS.filter((m) => {
      if (stateFilter !== 'All' && m.state !== stateFilter) return false;
      if (
        q &&
        !m.name.toLowerCase().includes(q) &&
        !m.city.toLowerCase().includes(q) &&
        !m.state.toLowerCase().includes(q) &&
        !m.address.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    })
      .map((m) => ({
        ...m,
        distanceKm: haversineKm(refLat, refLng, m.lat, m.lng),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [search, stateFilter, refLat, refLng]);

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-xs text-amber-200 font-semibold mb-1">
              Masjid Locator · Nigerian Mosques & Islamic Centres
            </div>
            <h1 className="text-2xl md:text-3xl font-bold">Find Nearby Mosques</h1>
            <p className="text-sm text-emerald-50/90 mt-1">
              Browse major mosques across Nigeria sorted by distance from your saved town ({prefs.selectedTown}) or optional GPS location, with direct map directions.
            </p>
          </div>
          <button
            onClick={handleUseGps}
            disabled={locating}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 self-start"
          >
            <Navigation className="w-3.5 h-3.5" /> {locating ? 'Locating...' : coords ? 'Update GPS' : 'Sort by GPS'}
          </button>
        </div>
      </section>

      <section className="uc-surface rounded-2xl p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 uc-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search mosque name, city, or address..."
            className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none"
          />
        </div>
        <select
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="px-3 py-2.5 text-sm rounded-xl uc-surface-alt border uc-border"
        >
          {states.map((st) => (
            <option key={st} value={st}>{st === 'All' ? 'All States' : st}</option>
          ))}
        </select>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {results.map((m) => (
          <article key={m.id} className="uc-surface rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-semibold uc-gold-text inline-flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5" /> {m.state}
                </span>
                <span className="font-mono-num text-xs uc-text-muted">
                  {m.distanceKm < 1 ? `${Math.round(m.distanceKm * 1000)} m` : `${m.distanceKm.toFixed(1)} km`}
                </span>
              </div>
              {m.arabicName && (
                <div className="font-arabic text-lg text-right" dir="rtl">{m.arabicName}</div>
              )}
              <h2 className="text-base font-bold leading-snug">{m.name}</h2>
              <p className="text-xs uc-text-muted inline-flex items-start gap-1.5">
                <MapPin className="w-3.5 h-3.5 shrink-0 mt-0.5" /> {m.address}
              </p>
              <p className="text-xs uc-text-muted inline-flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" /> Jumu'ah: {m.jummahTime}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-1">
                {m.services.map((svc) => (
                  <span key={svc} className="text-[11px] px-2 py-0.5 rounded-lg uc-surface-alt uc-text-muted">
                    {svc}
                  </span>
                ))}
              </div>
            </div>

            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" /> Directions
            </a>
          </article>
        ))}
      </section>
    </div>
  );
}
