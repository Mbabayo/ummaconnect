import { useEffect, useState } from 'react';
import { CheckSquare, Heart, Printer, Square, Users } from 'lucide-react';
import { collection, doc, getDocs, limit, query, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import {
  DEFAULT_FAMILY_ACTIVITIES,
  KIDS_LEARNING_CARDS,
  PARENTING_GUIDES,
} from '../data/expansionContent';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

interface ActivityState {
  completed: boolean;
  notes?: string;
}

const LOCAL_KEY = 'uc_family_checklist_v1';

export function FamilyEducationView() {
  const { user, prefs, showToast } = useApp();
  const [state, setState] = useState<Record<string, ActivityState>>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_KEY);
      return saved ? (JSON.parse(saved) as Record<string, ActivityState>) : {};
    } catch {
      return {};
    }
  });
  const [persistedIds, setPersistedIds] = useState<Set<string>>(() => new Set());
  const [activeTab, setActiveTab] = useState<'checklist' | 'kids' | 'parents'>('checklist');

  useEffect(() => {
    if (!user || !user.emailVerified) return;
    getDocs(query(collection(db, 'users', user.uid, 'familyActivities'), limit(40)))
      .then((snap) => {
        const remote: Record<string, ActivityState> = {};
        const ids = new Set<string>();
        snap.docs.forEach((dc) => {
          const d = dc.data();
          ids.add(dc.id);
          remote[dc.id] = {
            completed: Boolean(d.completed),
            notes: d.notes ? String(d.notes) : undefined,
          };
        });
        setPersistedIds(ids);
        setState((prev) => {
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

  const toggleActivity = async (activity: (typeof DEFAULT_FAMILY_ACTIVITIES)[number]) => {
    const cur = state[activity.id] ?? { completed: false, notes: activity.notes };
    const nextCompleted = !cur.completed;
    const nextState = { ...state, [activity.id]: { ...cur, completed: nextCompleted } };
    setState(nextState);
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify(nextState));
    } catch {
      // ignore
    }

    if (user && user.emailVerified) {
      const ref = doc(db, 'users', user.uid, 'familyActivities', activity.id);
      try {
        if (persistedIds.has(activity.id)) {
          await updateDoc(ref, {
            completed: nextCompleted,
            notes: (cur.notes ?? activity.notes).slice(0, 400),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            category: activity.category.slice(0, 60),
            title: activity.title.slice(0, 160),
            completed: nextCompleted,
            notes: (cur.notes ?? activity.notes).slice(0, 400),
            updatedAt: serverTimestamp(),
          });
          setPersistedIds((prev) => new Set(prev).add(activity.id));
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/familyActivities/${activity.id}`);
      }
    }
    showToast(nextCompleted ? 'Family goal checked off' : 'Family goal unchecked');
  };

  const completedCount = DEFAULT_FAMILY_ACTIVITIES.filter((a) => state[a.id]?.completed).length;

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden no-print">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-xs text-amber-200 font-semibold mb-1">
              Islamic Family Education · Parents, Kids & Youth
            </div>
            <h1 className="text-2xl md:text-3xl font-bold">Nurture Faith & Character at Home</h1>
            <p className="text-sm text-emerald-50/90 mt-1">
              Prophetic parenting guides, bilingual Arabic/English/Hausa learning cards for children, and a printable weekly family worship checklist.
            </p>
          </div>
          <button
            onClick={() => window.print()}
            className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0 self-start"
          >
            <Printer className="w-3.5 h-3.5" /> Print Checklist
          </button>
        </div>
      </section>

      <div className="flex flex-wrap gap-2 no-print">
        {(
          [
            ['checklist', `Weekly Checklist (${completedCount}/${DEFAULT_FAMILY_ACTIVITIES.length})`],
            ['kids', 'Bilingual Kids\' Cards'],
            ['parents', 'Parenting Guides'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setActiveTab(id)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer whitespace-nowrap ${
              activeTab === id ? 'bg-[#0B5D3B] text-white' : 'uc-surface border uc-border uc-text-muted'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {activeTab === 'checklist' && (
        <section className="uc-surface rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold inline-flex items-center gap-2">
              <Users className="w-5 h-5 uc-gold-text" /> Printable Weekly Family Worship Checklist
            </h2>
            <span className="font-mono-num text-sm font-bold" style={{ color: 'var(--uc-primary)' }}>
              {completedCount} / {DEFAULT_FAMILY_ACTIVITIES.length}
            </span>
          </div>
          <div className="divide-y uc-border">
            {DEFAULT_FAMILY_ACTIVITIES.map((a) => {
              const checked = Boolean(state[a.id]?.completed);
              return (
                <button
                  key={a.id}
                  type="button"
                  onClick={() => toggleActivity(a)}
                  className="w-full py-3.5 flex items-start gap-3 text-left cursor-pointer hover:opacity-85 transition-opacity"
                >
                  {checked ? (
                    <CheckSquare className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <Square className="w-5 h-5 uc-text-muted shrink-0 mt-0.5" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold uc-gold-text">{a.category}</div>
                    <div className={`text-sm font-semibold ${checked ? 'line-through opacity-70' : ''}`}>
                      {a.title}
                    </div>
                    <p className="text-xs uc-text-muted mt-0.5">{a.notes}</p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {activeTab === 'kids' && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {KIDS_LEARNING_CARDS.map((card) => (
            <article key={card.id} className="uc-surface rounded-2xl p-6 text-center space-y-3">
              <div className="text-xs font-semibold uc-gold-text">{card.category}</div>
              <p className="font-arabic text-3xl leading-[2.1]" dir="rtl">{card.arabic}</p>
              <div>
                <h3 className="text-base font-bold">{prefs.language === 'ha' ? card.titleHa : card.titleEn}</h3>
                <p className="text-sm mt-1">{card.meaningEn}</p>
                <p className="text-xs uc-text-muted mt-1 italic">Hausa: {card.meaningHa}</p>
              </div>
            </article>
          ))}
        </section>
      )}

      {activeTab === 'parents' && (
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {PARENTING_GUIDES.map((g) => (
            <article key={g.id} className="uc-surface rounded-2xl p-6 space-y-3">
              <div className="text-xs font-semibold uc-gold-text inline-flex items-center gap-1">
                <Heart className="w-3.5 h-3.5" /> {g.audience}
              </div>
              <h3 className="text-base font-bold leading-snug">{g.title}</h3>
              <p className="text-sm uc-text-muted leading-relaxed">{g.summary}</p>
              <ul className="space-y-1.5 text-sm list-disc pl-5">
                {g.tips.map((t, idx) => (
                  <li key={idx}>{t}</li>
                ))}
              </ul>
              <div className="text-[11px] uc-text-muted pt-2 border-t uc-border">
                Reference: {g.reference}
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
