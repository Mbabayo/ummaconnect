import { useEffect, useRef, useState } from 'react';
import {
  Bell,
  BellOff,
  Calendar,
  CheckCircle2,
  Clock,
  PlusCircle,
  Radio,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { SURAHS } from '../data/quranMeta';
import { TeacherPricingConfig } from './StudentSubscriptionPanel';
import {
  AppointmentRow,
  AvailabilitySlot,
  formatCurrency,
  playAppointmentBeep,
} from './StudentBookingAndWallet';

interface TeacherAppointmentsPanelProps {
  user: User;
  teacherName: string;
  pricing: TeacherPricingConfig;
  defaultLang: 'en' | 'ha' | 'ar';
  onStartLiveForAppointment: (title: string, surahNumber: number) => void;
  showToast: (msg: string) => void;
}

export function TeacherAppointmentsPanel({
  user,
  teacherName,
  pricing,
  defaultLang,
  onStartLiveForAppointment,
  showToast,
}: TeacherAppointmentsPanelProps) {
  // Teacher Availability Manager
  const [mySlots, setMySlots] = useState<AvailabilitySlot[]>([]);
  const [dayLabel, setDayLabel] = useState(() =>
    new Date().toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
  );
  const [startTime, setStartTime] = useState('17:00');
  const [durationMinutes, setDurationMinutes] = useState<30 | 60>(30);
  const [slotLang, setSlotLang] = useState<'en' | 'ha' | 'ar'>(defaultLang);
  const [savingSlot, setSavingSlot] = useState(false);

  // Shared Open Appointments Pool + Real-Time Beep Alerts
  const [openAppointments, setOpenAppointments] = useState<AppointmentRow[]>([]);
  const [myAppointments, setMyAppointments] = useState<AppointmentRow[]>([]);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [completingId, setCompletingId] = useState<string | null>(null);
  const [alertFlash, setAlertFlash] = useState<string | null>(null);

  const initialLoadDoneRef = useRef(false);
  const seenOpenIdsRef = useRef<Set<string>>(new Set());

  // Subscribe to teacher's own availability slots
  useEffect(() => {
    const q = query(
      collection(db, 'teacherAvailability'),
      where('teacherUid', '==', user.uid),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMySlots(
          snap.docs.map((dc) => {
            const d = dc.data();
            return {
              id: dc.id,
              teacherUid: String(d.teacherUid ?? ''),
              teacherName: String(d.teacherName ?? teacherName),
              dayLabel: String(d.dayLabel ?? ''),
              startTime: String(d.startTime ?? ''),
              durationMinutes: Number(d.durationMinutes) === 60 ? 60 : 30,
              language: (d.language as 'en' | 'ha' | 'ar') || 'en',
              active: Boolean(d.active),
            };
          })
        );
      },
      () => null
    );
    return () => unsub();
  }, [user.uid, teacherName]);

  // Subscribe to ALL open appointments (shared pool for any online approved teacher)
  useEffect(() => {
    const q = query(
      collection(db, 'appointments'),
      where('status', '==', 'open'),
      limit(40)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: AppointmentRow[] = snap.docs.map((dc) => {
          const d = dc.data();
          return {
            id: dc.id,
            studentUid: String(d.studentUid ?? ''),
            studentName: String(d.studentName ?? 'Student'),
            studentEmail: d.studentEmail ? String(d.studentEmail) : undefined,
            slotId: d.slotId ? String(d.slotId) : undefined,
            scheduledLabel: String(d.scheduledLabel ?? ''),
            durationMinutes: Number(d.durationMinutes) === 60 ? 60 : 30,
            plan: (d.plan as AppointmentRow['plan']) || 'wallet_per_minute',
            topic: String(d.topic ?? "Qur'an Lesson"),
            surahNumber: Number(d.surahNumber ?? 1),
            status: 'open',
            totalMinutesOnline: Number(d.totalMinutesOnline ?? 0),
            amountDeducted: Number(d.amountDeducted ?? 0),
            currency: String(d.currency ?? pricing.currency),
            createdAtMs: d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now(),
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);

        // Detect newly arriving open appointments and trigger beep + banner + browser notification
        if (initialLoadDoneRef.current) {
          const brandNew = list.filter((item) => !seenOpenIdsRef.current.has(item.id));
          if (brandNew.length > 0) {
            const latest = brandNew[0];
            if (soundEnabled) {
              playAppointmentBeep();
            }
            setAlertFlash(
              `New appointment request from ${latest.studentName} (${latest.durationMinutes} min · ${latest.scheduledLabel})`
            );
            if (
              typeof Notification !== 'undefined' &&
              Notification.permission === 'granted'
            ) {
              try {
                new Notification("New Qur'an Lesson Request", {
                  body: `${latest.studentName} requested a ${latest.durationMinutes}-min lesson (${latest.topic})`,
                });
              } catch {
                // ignore
              }
            }
          }
        } else {
          initialLoadDoneRef.current = true;
        }

        seenOpenIdsRef.current = new Set(list.map((x) => x.id));
        setOpenAppointments(list);
      },
      () => null
    );
    return () => unsub();
  }, [pricing.currency, soundEnabled]);

  // Subscribe to appointments assigned to this teacher
  useEffect(() => {
    const q = query(
      collection(db, 'appointments'),
      where('assignedTeacherUid', '==', user.uid),
      limit(30)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: AppointmentRow[] = snap.docs.map((dc) => {
          const d = dc.data();
          return {
            id: dc.id,
            studentUid: String(d.studentUid ?? ''),
            studentName: String(d.studentName ?? 'Student'),
            scheduledLabel: String(d.scheduledLabel ?? ''),
            durationMinutes: Number(d.durationMinutes) === 60 ? 60 : 30,
            plan: (d.plan as AppointmentRow['plan']) || 'wallet_per_minute',
            topic: String(d.topic ?? "Qur'an Lesson"),
            surahNumber: Number(d.surahNumber ?? 1),
            status: (d.status as AppointmentRow['status']) || 'accepted',
            assignedTeacherUid: d.assignedTeacherUid ? String(d.assignedTeacherUid) : undefined,
            assignedTeacherName: d.assignedTeacherName ? String(d.assignedTeacherName) : undefined,
            totalMinutesOnline: Number(d.totalMinutesOnline ?? 0),
            amountDeducted: Number(d.amountDeducted ?? 0),
            currency: String(d.currency ?? pricing.currency),
            createdAtMs: d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now(),
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setMyAppointments(list);
      },
      () => null
    );
    return () => unsub();
  }, [user.uid, pricing.currency]);

  const addSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSlot(true);
    const id = `slot_${Date.now()}`;
    try {
      await setDoc(doc(db, 'teacherAvailability', id), {
        teacherUid: user.uid,
        teacherName: teacherName.slice(0, 100),
        dayLabel: dayLabel.trim().slice(0, 60) || 'Today',
        startTime: startTime.trim().slice(0, 30) || '17:00',
        durationMinutes,
        language: slotLang,
        active: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(`Published ${durationMinutes}-minute availability slot`);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `teacherAvailability/${id}`);
    } finally {
      setSavingSlot(false);
    }
  };

  const toggleSlotActive = async (slot: AvailabilitySlot) => {
    try {
      await updateDoc(doc(db, 'teacherAvailability', slot.id), {
        active: !slot.active,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `teacherAvailability/${slot.id}`);
    }
  };

  const removeSlot = async (slotId: string) => {
    try {
      await deleteDoc(doc(db, 'teacherAvailability', slotId));
      showToast('Time slot removed');
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `teacherAvailability/${slotId}`);
    }
  };

  // Atomic first-teacher-to-accept claim via Firestore transaction
  const claimAppointment = async (apt: AppointmentRow) => {
    setClaimingId(apt.id);
    const ref = doc(db, 'appointments', apt.id);
    try {
      await runTransaction(db, async (tx) => {
        const snap = await tx.get(ref);
        if (!snap.exists()) {
          throw new Error('This appointment is no longer available.');
        }
        const current = snap.data();
        if (current.status !== 'open') {
          throw new Error('Another online teacher already accepted this student.');
        }
        tx.update(ref, {
          status: 'accepted',
          assignedTeacherUid: user.uid,
          assignedTeacherName: teacherName.slice(0, 100),
          updatedAt: serverTimestamp(),
        });
      });
      setAlertFlash(null);
      showToast(`Accepted ${apt.studentName}'s appointment! Ready to start live class.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to claim appointment.';
      showToast(msg);
    } finally {
      setClaimingId(null);
    }
  };

  // Complete session & create pending teacher wallet entry (24h Admin Approval)
  const completeAndSubmitToWallet = async (apt: AppointmentRow) => {
    setCompletingId(apt.id);
    const hours = Math.round((apt.durationMinutes / 60) * 100) / 100;
    const rate = pricing.hourlyTeacherRate;
    const amount = Math.round(hours * rate * 100) / 100;
    const walletEntryId = `tw_apt_${apt.id}`;
    const slaHours = pricing.teacherApprovalSlaHours ?? 24;

    try {
      await updateDoc(doc(db, 'appointments', apt.id), {
        status: 'completed',
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'teacherWalletEntries', walletEntryId), {
        teacherUid: user.uid,
        teacherName: teacherName.slice(0, 100),
        sessionTitle: `${apt.studentName} · ${apt.topic}`.slice(0, 140),
        sessionDate: new Date().toISOString().slice(0, 10),
        hours,
        hourlyRate: rate,
        amount,
        currency: pricing.currency,
        notes: `Appointment ${apt.scheduledLabel} (${apt.durationMinutes} min). Submitted for admin approval within ${slaHours} hours.`.slice(
          0,
          500
        ),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      showToast(
        `Session completed! Wallet payout (${formatCurrency(pricing.currency, amount)}) submitted for admin approval within ${slaHours} hrs.`
      );
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `appointments/${apt.id}`);
    } finally {
      setCompletingId(null);
    }
  };

  const enableBrowserNotif = () => {
    if (typeof Notification === 'undefined') return;
    Notification.requestPermission()
      .then((res) => {
        showToast(
          res === 'granted'
            ? 'Browser appointment notifications enabled'
            : 'Notification permission dismissed'
        );
      })
      .catch(() => null);
  };

  const slaHours = pricing.teacherApprovalSlaHours ?? 24;

  return (
    <section className="space-y-5">
      {/* Live Beep Alert Banner */}
      {alertFlash && (
        <div className="p-4 rounded-2xl bg-amber-400 text-emerald-950 font-bold text-sm flex flex-wrap items-center justify-between gap-3 animate-pulse">
          <span className="inline-flex items-center gap-2">
            <Bell className="w-5 h-5" />
            {alertFlash}
          </span>
          <button
            type="button"
            onClick={() => setAlertFlash(null)}
            className="text-xs underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Shared Open Appointments Pool */}
        <div className="lg:col-span-7 uc-surface rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold inline-flex items-center gap-2">
                <Bell className="w-4 h-4 text-amber-500" />
                Open Student Appointments ({openAppointments.length})
              </h2>
              <p className="text-[11px] uc-text-muted">
                All online approved teachers receive a beep alert. First teacher to accept attends the student.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setSoundEnabled((v) => !v)}
                className="px-2.5 py-1.5 rounded-lg uc-surface-alt border uc-border text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                {soundEnabled ? (
                  <>
                    <Volume2 className="w-3.5 h-3.5 text-emerald-600" /> Sound On
                  </>
                ) : (
                  <>
                    <BellOff className="w-3.5 h-3.5 text-red-500" /> Muted
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  playAppointmentBeep();
                  enableBrowserNotif();
                }}
                className="px-2.5 py-1.5 rounded-lg uc-surface-alt border uc-border text-[11px] font-semibold cursor-pointer"
              >
                Test Beep
              </button>
            </div>
          </div>

          {openAppointments.length === 0 ? (
            <div className="p-6 rounded-2xl uc-surface-alt text-center text-xs uc-text-muted">
              No open student requests right now. Keep this tab open to hear a chime immediately when a student books an appointment.
            </div>
          ) : (
            <div className="space-y-3">
              {openAppointments.map((apt) => {
                const surah = SURAHS.find((s) => s.number === apt.surahNumber);
                return (
                  <article
                    key={apt.id}
                    className="p-4 rounded-2xl uc-surface-alt border-2 border-amber-500/40 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold">{apt.studentName}</div>
                        <div className="text-xs uc-text-muted">
                          {apt.scheduledLabel} ·{' '}
                          <strong className="font-mono-num">{apt.durationMinutes} min</strong> ·{' '}
                          Plan: <span className="uppercase">{apt.plan.replace(/_/g, ' ')}</span>
                        </div>
                        <div className="text-xs mt-1">
                          Surah {surah?.name ?? apt.surahNumber} — {apt.topic}
                        </div>
                      </div>
                      <span className="px-2 py-0.5 rounded-md bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold uppercase">
                        Open
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={claimingId === apt.id}
                      onClick={() => claimAppointment(apt)}
                      className="w-full py-2 rounded-xl uc-btn-primary text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      {claimingId === apt.id ? 'Accepting...' : 'Accept & Attend Student'}
                    </button>
                  </article>
                );
              })}
            </div>
          )}

          {/* My Accepted / Active Appointments */}
          {myAppointments.length > 0 && (
            <div className="pt-3 border-t uc-border space-y-2.5">
              <h3 className="text-sm font-bold">My Accepted Sessions ({myAppointments.length})</h3>
              <div className="space-y-2.5">
                {myAppointments.map((apt) => (
                  <div
                    key={apt.id}
                    className="p-3.5 rounded-xl uc-surface-alt border uc-border space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2 text-xs">
                      <div>
                        <div className="font-bold">{apt.studentName} — {apt.topic}</div>
                        <div className="uc-text-muted">
                          {apt.scheduledLabel} · {apt.durationMinutes} min
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-md ${
                          apt.status === 'completed'
                            ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                        }`}
                      >
                        {apt.status}
                      </span>
                    </div>

                    {apt.status !== 'completed' && (
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            onStartLiveForAppointment(
                              `${apt.studentName}: ${apt.topic}`,
                              apt.surahNumber
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Radio className="w-3.5 h-3.5" /> Start Live Class
                        </button>
                        <button
                          type="button"
                          disabled={completingId === apt.id}
                          onClick={() => completeAndSubmitToWallet(apt)}
                          className="px-3 py-1.5 rounded-lg bg-[#0B5D3B] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          {completingId === apt.id
                            ? 'Submitting...'
                            : `Complete & Claim Wallet (${slaHours}h approval)`}
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Teacher Convenient Time Slot Manager (30m / 1hr) */}
        <div className="lg:col-span-5 uc-surface rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-bold inline-flex items-center gap-2">
              <Calendar className="w-4 h-4 uc-gold-text" />
              My Convenient Teaching Times
            </h2>
            <p className="text-[11px] uc-text-muted">
              Publish 30-minute or 1-hour slots so students can book appointments directly.
            </p>
          </div>

          <form onSubmit={addSlot} className="space-y-3">
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">Day / Date</label>
                <input
                  required
                  value={dayLabel}
                  onChange={(e) => setDayLabel(e.target.value)}
                  maxLength={60}
                  placeholder="e.g., Mon, Dec 22"
                  className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">Start Time</label>
                <input
                  required
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">Duration</label>
                <select
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value) === 60 ? 60 : 30)}
                  className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
                >
                  <option value={30}>30 Minutes</option>
                  <option value={60}>1 Hour (60 min)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uc-text-muted mb-1">Language</label>
                <select
                  value={slotLang}
                  onChange={(e) => setSlotLang(e.target.value as 'en' | 'ha' | 'ar')}
                  className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
                >
                  <option value="en">English</option>
                  <option value="ha">Hausa</option>
                  <option value="ar">Arabic</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={savingSlot}
              className="w-full py-2.5 rounded-xl uc-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <PlusCircle className="w-4 h-4" />
              {savingSlot ? 'Publishing...' : 'Publish Available Time Slot'}
            </button>
          </form>

          <div className="space-y-2 pt-2 border-t uc-border">
            <div className="text-xs font-bold">Published Slots ({mySlots.length})</div>
            {mySlots.length === 0 ? (
              <p className="text-[11px] uc-text-muted">No slots published yet.</p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                {mySlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="p-2.5 rounded-xl uc-surface-alt border uc-border flex items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="font-semibold">
                        {slot.dayLabel} · {slot.startTime}
                      </div>
                      <div className="text-[11px] uc-text-muted inline-flex items-center gap-1.5">
                        <Clock className="w-3 h-3" /> {slot.durationMinutes} min ·{' '}
                        {slot.language.toUpperCase()}
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => toggleSlotActive(slot)}
                        className={`px-2 py-1 rounded-md text-[10px] font-bold uppercase cursor-pointer ${
                          slot.active
                            ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                            : 'bg-neutral-500/20 uc-text-muted'
                        }`}
                      >
                        {slot.active ? 'Open' : 'Paused'}
                      </button>
                      <button
                        type="button"
                        onClick={() => removeSlot(slot.id)}
                        className="p-1 rounded-md text-red-500 hover:bg-red-500/10 cursor-pointer"
                        aria-label="Delete slot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
