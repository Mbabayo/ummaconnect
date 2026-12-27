import { useEffect, useMemo, useState } from 'react';
import {
  Bell,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Flame,
  RotateCcw,
  Search,
  Star,
} from 'lucide-react';
import { collection, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { SURAHS } from '../data/quranMeta';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export type HifzStatus = 'not_started' | 'learning' | 'memorised';

export interface HifzEntry {
  surahNumber: number;
  surahName: string;
  status: HifzStatus;
  memorisedAyahs: number;
  totalAyahs: number;
  revisionCount: number;
  lastRevisedAt?: string;
  nextReviewDate?: string;
  confidence: number;
  notes?: string;
}

const LOCAL_KEY = 'uc_hifz_progress_v1';
const REMINDER_KEY = 'uc_hifz_reminder_v1';

function addDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

function nextIntervalDays(confidence: number, revisionCount: number): number {
  const base = confidence >= 5 ? 14 : confidence === 4 ? 7 : confidence === 3 ? 3 : confidence === 2 ? 2 : 1;
  return Math.min(30, Math.round(base * (1 + Math.min(revisionCount, 6) * 0.25)));
}

export function HifzView() {
  const { user, setActiveQuranSurah, setRoute, showToast } = useApp();
  const [entries, setEntries] = useState<Record<number, HifzEntry>>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_KEY);
      return saved ? (JSON.parse(saved) as Record<number, HifzEntry>) : {};
    } catch {
      return {};
    }
  });
  const [persistedKeys, setPersistedKeys] = useState<Set<string>>(() => new Set());
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'due' | HifzStatus>('all');
  const [reminderEnabled, setReminderEnabled] = useState(() => {
    try {
      const r = JSON.parse(localStorage.getItem(REMINDER_KEY) || '{}');
      return Boolean(r.enabled);
    } catch {
      return false;
    }
  });
  const [reminderTime, setReminderTime] = useState(() => {
    try {
      const r = JSON.parse(localStorage.getItem(REMINDER_KEY) || '{}');
      return typeof r.time === 'string' && r.time.length >= 4 ? r.time : '06:00';
    } catch {
      return '06:00';
    }
  });

  const today = new Date().toISOString().slice(0, 10);

  useEffect(() => {
    if (!user || !user.emailVerified) return;
    getDocs(query(collection(db, 'users', user.uid, 'hifzProgress'), limit(114)))
      .then((snap) => {
        const remote: Record<number, HifzEntry> = {};
        const keys = new Set<string>();
        snap.docs.forEach((dc) => {
          const d = dc.data();
          const num = Number(d.surahNumber);
          if (!Number.isInteger(num) || num < 1 || num > 114) return;
          keys.add(dc.id);
          remote[num] = {
            surahNumber: num,
            surahName: String(d.surahName ?? SURAHS[num - 1]?.name ?? ''),
            status: (d.status as HifzStatus) || 'not_started',
            memorisedAyahs: Number(d.memorisedAyahs ?? 0),
            totalAyahs: Number(d.totalAyahs ?? SURAHS[num - 1]?.ayahs ?? 1),
            revisionCount: Number(d.revisionCount ?? 0),
            lastRevisedAt: d.lastRevisedAt ? String(d.lastRevisedAt) : undefined,
            nextReviewDate: d.nextReviewDate ? String(d.nextReviewDate) : undefined,
            confidence: Math.min(5, Math.max(1, Number(d.confidence ?? 3))),
            notes: d.notes ? String(d.notes) : undefined,
          };
        });
        setPersistedKeys(keys);
        setEntries((prev) => {
          const merged = { ...prev, ...remote };
          try {
            localStorage.setItem(LOCAL_KEY, JSON.stringify(merged));
          } catch {
            // ignore
          }
          return merged;
        });
      })
      .catch(() => null);
  }, [user]);

  const persistEntry = async (entry: HifzEntry) => {
    setEntries((prev) => {
      const next = { ...prev, [entry.surahNumber]: entry };
      try {
        localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });

    if (user && user.emailVerified) {
      const docId = `s${entry.surahNumber}`;
      const ref = doc(db, 'users', user.uid, 'hifzProgress', docId);
      const boundedAyahs = Math.min(entry.totalAyahs, Math.max(0, Math.round(entry.memorisedAyahs)));
      const boundedConfidence = Math.min(5, Math.max(1, Math.round(entry.confidence)));
      try {
        if (persistedKeys.has(docId)) {
          await updateDoc(ref, {
            status: entry.status,
            memorisedAyahs: boundedAyahs,
            revisionCount: Math.min(10000, Math.max(0, Math.round(entry.revisionCount))),
            lastRevisedAt: (entry.lastRevisedAt ?? '').slice(0, 40),
            nextReviewDate: (entry.nextReviewDate ?? '').slice(0, 20),
            confidence: boundedConfidence,
            notes: (entry.notes ?? '').slice(0, 500),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            surahNumber: entry.surahNumber,
            surahName: entry.surahName.slice(0, 100),
            status: entry.status,
            memorisedAyahs: boundedAyahs,
            totalAyahs: entry.totalAyahs,
            revisionCount: Math.min(10000, Math.max(0, Math.round(entry.revisionCount))),
            lastRevisedAt: (entry.lastRevisedAt ?? '').slice(0, 40),
            nextReviewDate: (entry.nextReviewDate ?? '').slice(0, 20),
            confidence: boundedConfidence,
            notes: (entry.notes ?? '').slice(0, 500),
            updatedAt: serverTimestamp(),
          });
          setPersistedKeys((prev) => new Set(prev).add(docId));
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/hifzProgress/${docId}`);
      }
    }
  };

  const getEntry = (surahNumber: number): HifzEntry => {
    const s = SURAHS[surahNumber - 1] ?? SURAHS[0];
    return (
      entries[surahNumber] ?? {
        surahNumber: s.number,
        surahName: s.name,
        status: 'not_started',
        memorisedAyahs: 0,
        totalAyahs: s.ayahs,
        revisionCount: 0,
        confidence: 3,
      }
    );
  };

  const handleMarkRevised = async (surahNumber: number, confidenceOverride?: number) => {
    const cur = getEntry(surahNumber);
    const confidence = confidenceOverride ?? cur.confidence;
    const revCount = cur.revisionCount + 1;
    const interval = nextIntervalDays(confidence, revCount);
    const next: HifzEntry = {
      ...cur,
      status: cur.status === 'not_started' ? 'learning' : cur.status,
      revisionCount: revCount,
      confidence,
      lastRevisedAt: new Date().toISOString(),
      nextReviewDate: addDaysIso(interval),
    };
    await persistEntry(next);
    showToast(`Revised ${cur.surahName} — next review in ${interval} day${interval === 1 ? '' : 's'}`);
  };

  const handleStatusChange = async (surahNumber: number, status: HifzStatus) => {
    const cur = getEntry(surahNumber);
    const next: HifzEntry = {
      ...cur,
      status,
      memorisedAyahs: status === 'memorised' ? cur.totalAyahs : status === 'not_started' ? 0 : cur.memorisedAyahs,
      nextReviewDate:
        status === 'not_started'
          ? ''
          : cur.nextReviewDate || addDaysIso(status === 'memorised' ? 7 : 1),
    };
    await persistEntry(next);
  };

  const saveReminder = async () => {
    const payload = { enabled: reminderEnabled, time: reminderTime };
    try {
      localStorage.setItem(REMINDER_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
    if (user && user.emailVerified) {
      try {
        await setDoc(doc(db, 'users', user.uid, 'reminders', 'hifz_daily'), {
          category: 'Hifz',
          label: 'Daily Hifz & Revision Reminder',
          time: reminderTime.slice(0, 10),
          enabled: reminderEnabled,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/reminders/hifz_daily`);
      }
    }
    showToast(reminderEnabled ? `Daily Hifz reminder saved for ${reminderTime}` : 'Daily Hifz reminder paused');
  };

  const stats = useMemo(() => {
    let memorisedSurahs = 0;
    let learningSurahs = 0;
    let memorisedAyahs = 0;
    let dueCount = 0;
    for (const s of SURAHS) {
      const e = entries[s.number];
      if (!e) continue;
      if (e.status === 'memorised') memorisedSurahs++;
      if (e.status === 'learning') learningSurahs++;
      memorisedAyahs += e.memorisedAyahs;
      if (e.nextReviewDate && e.nextReviewDate <= today && e.status !== 'not_started') dueCount++;
    }
    return {
      memorisedSurahs,
      learningSurahs,
      memorisedAyahs,
      dueCount,
      pct: Math.round((memorisedAyahs / 6236) * 100),
    };
  }, [entries, today]);

  const dueQueue = useMemo(() => {
    return SURAHS.map((s) => getEntry(s.number))
      .filter((e) => e.status !== 'not_started' && e.nextReviewDate && e.nextReviewDate <= today)
      .sort((a, b) => (a.nextReviewDate ?? '').localeCompare(b.nextReviewDate ?? ''));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, today]);

  const filteredSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return SURAHS.filter((s) => {
      const e = getEntry(s.number);
      if (statusFilter === 'due' && !(e.status !== 'not_started' && e.nextReviewDate && e.nextReviewDate <= today)) {
        return false;
      }
      if (statusFilter !== 'all' && statusFilter !== 'due' && e.status !== statusFilter) {
        return false;
      }
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.english.toLowerCase().includes(q) &&
        !s.hausa.toLowerCase().includes(q) &&
        !s.arabic.includes(q) &&
        String(s.number) !== q
      ) {
        return false;
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, statusFilter, entries, today]);

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-xs text-amber-200 font-semibold mb-1">
              Hifz Management System · All 114 Surahs
            </div>
            <h1 className="text-2xl md:text-3xl font-bold">Track Memorisation & Spaced Revision</h1>
            <p className="text-sm text-emerald-50/90 mt-1">
              Log your progress across all 6,236 ayahs, rate confidence for spaced repetition scheduling, and keep your daily revision streak offline or synced to your account.
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
            <div className="rounded-xl bg-white/15 border border-white/20 px-4 py-2.5 text-center">
              <div className="font-mono-num text-xl font-bold text-amber-300">{stats.memorisedSurahs}</div>
              <div className="text-[11px] text-emerald-100">Memorised</div>
            </div>
            <div className="rounded-xl bg-white/15 border border-white/20 px-4 py-2.5 text-center">
              <div className="font-mono-num text-xl font-bold">{stats.learningSurahs}</div>
              <div className="text-[11px] text-emerald-100">In Progress</div>
            </div>
            <div className="rounded-xl bg-white/15 border border-white/20 px-4 py-2.5 text-center">
              <div className="font-mono-num text-xl font-bold">{stats.dueCount}</div>
              <div className="text-[11px] text-emerald-100">Due Today</div>
            </div>
            <div className="rounded-xl bg-white/15 border border-white/20 px-4 py-2.5 text-center">
              <div className="font-mono-num text-xl font-bold">{stats.pct}%</div>
              <div className="text-[11px] text-emerald-100">6,236 Ayahs</div>
            </div>
          </div>
        </div>
      </section>

      {/* Spaced Revision Queue & Daily Reminder */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 uc-surface rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold inline-flex items-center gap-2">
              <CalendarClock className="w-4 h-4 uc-gold-text" /> Revision Queue Due Today
            </h2>
            <span className="text-xs uc-text-muted">{dueQueue.length} Surah{dueQueue.length === 1 ? '' : 's'}</span>
          </div>
          {dueQueue.length === 0 ? (
            <p className="text-sm uc-text-muted py-3">
              No Surahs are overdue right now. Mark any Surah below as "Learning" or "Memorised" to schedule spaced revision reminders.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {dueQueue.slice(0, 6).map((item) => (
                <div key={item.surahNumber} className="p-3.5 rounded-xl uc-surface-alt flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold truncate">{item.surahNumber}. {item.surahName}</div>
                    <div className="text-[11px] uc-text-muted">Due: {item.nextReviewDate} · Confidence {item.confidence}/5</div>
                  </div>
                  <button
                    onClick={() => handleMarkRevised(item.surahNumber)}
                    className="px-3 py-1.5 rounded-lg uc-btn-primary text-xs font-semibold cursor-pointer shrink-0"
                  >
                    Revised
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-4 uc-surface rounded-2xl p-5 space-y-3">
          <h2 className="text-base font-bold inline-flex items-center gap-2">
            <Bell className="w-4 h-4 uc-gold-text" /> Daily Reminder
          </h2>
          <label className="flex items-center justify-between gap-3 text-sm cursor-pointer">
            <span>Enable revision reminder</span>
            <input
              type="checkbox"
              checked={reminderEnabled}
              onChange={(e) => setReminderEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#0B5D3B]"
            />
          </label>
          <div>
            <label className="block text-xs uc-text-muted mb-1">Preferred time</label>
            <input
              type="time"
              value={reminderTime}
              onChange={(e) => setReminderTime(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
            />
          </div>
          <button
            onClick={saveReminder}
            className="w-full py-2.5 rounded-xl uc-btn-primary text-xs font-semibold cursor-pointer"
          >
            Save Reminder
          </button>
        </div>
      </section>

      {/* Filter Bar */}
      <section className="uc-surface rounded-2xl p-4 flex flex-col md:flex-row gap-3 md:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 uc-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search any of the 114 Surahs..."
            className="w-full pl-9 pr-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border focus:outline-none"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(
            [
              ['all', 'All (114)'],
              ['due', 'Due Today'],
              ['learning', 'Learning'],
              ['memorised', 'Memorised'],
              ['not_started', 'Not Started'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              onClick={() => setStatusFilter(id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap ${
                statusFilter === id ? 'bg-[#0B5D3B] text-white' : 'uc-surface-alt uc-text-muted'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </section>

      {/* 114-Surah Progress List */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
        {filteredSurahs.map((s) => {
          const e = getEntry(s.number);
          const pct = Math.round((e.memorisedAyahs / s.ayahs) * 100);
          const isDue = e.status !== 'not_started' && e.nextReviewDate && e.nextReviewDate <= today;
          return (
            <article key={s.number} className="uc-surface rounded-2xl p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs uc-text-muted">
                    Surah {s.number} · Juz {s.juz} · {s.ayahs} vv
                  </div>
                  <h3 className="text-base font-bold truncate">{s.name}</h3>
                </div>
                <span className="font-arabic text-xl shrink-0">{s.arabic}</span>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="uc-text-muted">{e.memorisedAyahs} / {s.ayahs} ayahs</span>
                  <span className="font-mono-num font-semibold" style={{ color: 'var(--uc-primary)' }}>{pct}%</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                  <div className="h-full bg-[#0B5D3B] transition-all" style={{ width: `${pct}%` }} />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <select
                  value={e.status}
                  onChange={(ev) => handleStatusChange(s.number, ev.target.value as HifzStatus)}
                  className="px-2.5 py-1.5 text-xs rounded-lg uc-surface-alt border uc-border"
                >
                  <option value="not_started">Not Started</option>
                  <option value="learning">Learning</option>
                  <option value="memorised">Memorised</option>
                </select>
                <input
                  type="number"
                  min={0}
                  max={s.ayahs}
                  value={e.memorisedAyahs}
                  onChange={(ev) => {
                    const val = Math.min(s.ayahs, Math.max(0, Number(ev.target.value) || 0));
                    const nextStatus: HifzStatus = val === s.ayahs ? 'memorised' : val > 0 ? 'learning' : 'not_started';
                    void persistEntry({
                      ...e,
                      memorisedAyahs: val,
                      status: nextStatus,
                      nextReviewDate: val > 0 ? e.nextReviewDate || addDaysIso(1) : '',
                    });
                  }}
                  aria-label={`Memorised ayahs for ${s.name}`}
                  className="px-2.5 py-1.5 text-xs rounded-lg uc-surface-alt border uc-border font-mono-num"
                />
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="uc-text-muted inline-flex items-center gap-1">
                  <Flame className="w-3.5 h-3.5 text-amber-500" /> {e.revisionCount} revisions
                </span>
                <div className="flex items-center gap-0.5" aria-label="Confidence">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => persistEntry({ ...e, confidence: star })}
                      className="cursor-pointer p-0.5"
                    >
                      <Star className={`w-3.5 h-3.5 ${star <= e.confidence ? 'text-amber-400 fill-amber-400' : 'text-neutral-300 dark:text-neutral-600'}`} />
                    </button>
                  ))}
                </div>
              </div>

              {e.nextReviewDate && e.status !== 'not_started' && (
                <div className={`text-[11px] font-medium ${isDue ? 'text-amber-600' : 'uc-text-muted'}`}>
                  Next review: {e.nextReviewDate}{isDue ? ' (Due today)' : ''}
                </div>
              )}

              <div className="flex items-center gap-2 pt-2 border-t uc-border">
                <button
                  onClick={() => handleMarkRevised(s.number)}
                  className="flex-1 py-1.5 rounded-lg uc-btn-primary text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                >
                  {e.status === 'memorised' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                  Log Revision
                </button>
                <button
                  onClick={() => {
                    setActiveQuranSurah(s.number);
                    setRoute('quran');
                  }}
                  className="px-3 py-1.5 rounded-lg uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <BookOpen className="w-3.5 h-3.5" /> Read
                </button>
              </div>
            </article>
          );
        })}
      </section>
    </div>
  );
}
