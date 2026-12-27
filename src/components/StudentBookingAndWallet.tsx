import { useEffect, useState } from 'react';
import {
  Calendar,
  CalendarPlus,
  CheckCircle2,
  Clock,
  PlusCircle,
  Wallet,
  X,
} from 'lucide-react';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { SURAHS } from '../data/quranMeta';
import { TeacherPricingConfig } from './StudentSubscriptionPanel';

export interface StudentWalletState {
  uid: string;
  fullName: string;
  balance: number;
  currency: string;
  totalDeposited: number;
  totalSpent: number;
}

export interface WalletDepositRow {
  id: string;
  amount: number;
  currency: string;
  paymentReference: string;
  paymentMethod: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote?: string;
}

export interface AvailabilitySlot {
  id: string;
  teacherUid: string;
  teacherName: string;
  dayLabel: string;
  startTime: string;
  durationMinutes: 30 | 60;
  language: 'en' | 'ha' | 'ar';
  active: boolean;
}

export interface AppointmentRow {
  id: string;
  studentUid: string;
  studentName: string;
  studentEmail?: string;
  slotId?: string;
  scheduledLabel: string;
  durationMinutes: 30 | 60;
  plan: 'daily' | 'weekly' | 'monthly' | 'wallet_per_minute';
  topic: string;
  surahNumber: number;
  status: 'open' | 'accepted' | 'in_progress' | 'completed' | 'cancelled';
  assignedTeacherUid?: string;
  assignedTeacherName?: string;
  totalMinutesOnline?: number;
  amountDeducted?: number;
  currency: string;
  createdAtMs: number;
}

export function formatCurrency(currency: string, amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const formatted = safe.toLocaleString(undefined, {
    minimumFractionDigits: safe % 1 !== 0 ? 2 : 0,
    maximumFractionDigits: 2,
  });
  if (currency === 'NGN') return `₦${formatted}`;
  if (currency === 'USD') return `$${formatted}`;
  if (currency === 'GBP') return `£${formatted}`;
  return `${currency} ${formatted}`;
}

export function playAppointmentBeep(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const playTone = (freq: number, startOffset: number, dur: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime + startOffset);
      gain.gain.setValueAtTime(0.001, ctx.currentTime + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.22, ctx.currentTime + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + startOffset + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(ctx.currentTime + startOffset);
      osc.stop(ctx.currentTime + startOffset + dur + 0.02);
    };
    // Crisp double-chime notification
    playTone(880, 0, 0.16);
    playTone(1174.66, 0.2, 0.24);
    setTimeout(() => {
      ctx.close().catch(() => null);
    }, 800);
  } catch {
    // ignore autoplay restriction errors gracefully
  }
}

interface StudentWalletCardProps {
  user: User | null;
  pricing: TeacherPricingConfig;
  wallet: StudentWalletState | null;
  depositModalOpen: boolean;
  onOpenDeposit: () => void;
  onCloseDeposit: () => void;
  onSignIn: () => void;
  onOpenBooking: () => void;
  showToast: (msg: string) => void;
}

export function StudentWalletCard({
  user,
  pricing,
  wallet,
  depositModalOpen,
  onOpenDeposit,
  onCloseDeposit,
  onSignIn,
  onOpenBooking,
  showToast,
}: StudentWalletCardProps) {
  const [deposits, setDeposits] = useState<WalletDepositRow[]>([]);
  const [depositAmount, setDepositAmount] = useState('1000');
  const [paymentMethod, setPaymentMethod] = useState<'bank_transfer' | 'pos' | 'card_manual'>(
    'bank_transfer'
  );
  const [paymentRef, setPaymentRef] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Auto-create student wallet at 0 balance for verified students
  useEffect(() => {
    if (!user || !user.emailVerified) return;
    let cancelled = false;
    const ref = doc(db, 'studentWallets', user.uid);
    getDoc(ref)
      .then((snap) => {
        if (cancelled || snap.exists()) return;
        return setDoc(ref, {
          uid: user.uid,
          fullName: (user.displayName || user.email?.split('@')[0] || 'Student').slice(0, 100),
          balance: 0,
          currency: pricing.currency,
          totalDeposited: 0,
          totalSpent: 0,
          updatedAt: serverTimestamp(),
        });
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [user, pricing.currency]);

  // Listen to student's recent deposit requests
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setDeposits([]);
      return;
    }
    const q = query(
      collection(db, 'walletDeposits'),
      where('studentUid', '==', user.uid),
      limit(12)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setDeposits(
          snap.docs.map((dc) => {
            const d = dc.data();
            return {
              id: dc.id,
              amount: Number(d.amount ?? 0),
              currency: String(d.currency ?? pricing.currency),
              paymentReference: String(d.paymentReference ?? ''),
              paymentMethod: String(d.paymentMethod ?? 'bank_transfer'),
              status: (d.status as WalletDepositRow['status']) || 'pending',
              reviewNote: d.reviewNote ? String(d.reviewNote) : undefined,
            };
          })
        );
      },
      () => null
    );
    return () => unsub();
  }, [user, pricing.currency]);

  const submitDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      onCloseDeposit();
      onSignIn();
      return;
    }
    const amt = Number(depositAmount);
    if (!Number.isFinite(amt) || amt <= 0) {
      showToast('Enter a valid deposit amount greater than 0.');
      return;
    }
    setSubmitting(true);
    const id = `dep_${Date.now()}`;
    try {
      await setDoc(doc(db, 'walletDeposits', id), {
        studentUid: user.uid,
        studentName: (user.displayName || user.email?.split('@')[0] || 'Student').slice(0, 100),
        studentEmail: (user.email || '').slice(0, 200),
        amount: amt,
        currency: pricing.currency,
        paymentReference: paymentRef.trim().slice(0, 120),
        paymentMethod,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPaymentRef('');
      showToast('Deposit reference submitted! Admin will verify and credit your wallet.');
      onCloseDeposit();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `walletDeposits/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  const perMinRate = pricing.perMinuteRate ?? 20;
  const pendingDeposits = deposits.filter((d) => d.status === 'pending');

  return (
    <>
      <section className="uc-surface rounded-2xl p-5 space-y-4 border uc-border">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-bold uppercase tracking-wider uc-gold-text inline-flex items-center gap-1.5">
              <Wallet className="w-4 h-4" />
              My Student Wallet (Auto Per-Minute Deduction)
            </div>
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-mono-num text-2xl font-extrabold text-[#0B5D3B] dark:text-emerald-400">
                {formatCurrency(wallet?.currency || pricing.currency, wallet?.balance ?? 0)}
              </span>
              <span className="text-xs uc-text-muted font-mono-num">
                Rate: {formatCurrency(pricing.currency, perMinRate)} / minute online
              </span>
            </div>
            <p className="text-[11px] uc-text-muted">
              {user?.emailVerified
                ? `Total Deposited: ${formatCurrency(wallet?.currency || pricing.currency, wallet?.totalDeposited ?? 0)} · Total Spent: ${formatCurrency(wallet?.currency || pricing.currency, wallet?.totalSpent ?? 0)}${pendingDeposits.length > 0 ? ` · ${pendingDeposits.length} deposit(s) awaiting admin credit` : ''}`
                : 'Sign in with a verified email to automatically activate your prepaid student wallet.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenBooking}
              className="px-4 py-2.5 rounded-xl uc-btn-primary text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <CalendarPlus className="w-4 h-4" />
              Book Appointment
            </button>
            <button
              type="button"
              onClick={() => {
                if (!user?.emailVerified) {
                  onSignIn();
                } else {
                  onOpenDeposit();
                }
              }}
              className="px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              Deposit to Wallet
            </button>
          </div>
        </div>
      </section>

      {depositModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="uc-surface rounded-3xl w-full max-w-lg overflow-hidden shadow-2xl my-auto">
            <header className="flex items-center justify-between px-5 py-4 border-b uc-border">
              <div className="flex items-center gap-2">
                <Wallet className="w-5 h-5 uc-gold-text" />
                <h2 className="text-base font-bold">Deposit Money to Student Wallet</h2>
              </div>
              <button
                type="button"
                onClick={onCloseDeposit}
                className="p-1.5 rounded-lg uc-surface-alt cursor-pointer"
                aria-label="Close deposit modal"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-2xl uc-surface-alt border uc-border text-xs space-y-1">
                <div className="font-bold">Official Transfer Instructions</div>
                <p className="uc-text-muted leading-relaxed whitespace-pre-line">
                  {pricing.paymentInstructions}
                </p>
              </div>

              <form onSubmit={submitDeposit} className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uc-text-muted mb-1">
                      Amount ({pricing.currency})
                    </label>
                    <input
                      type="number"
                      min={1}
                      step="1"
                      required
                      value={depositAmount}
                      onChange={(e) => setDepositAmount(e.target.value)}
                      className="w-full px-3 py-2 text-sm font-mono-num rounded-xl uc-surface-alt border uc-border"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uc-text-muted mb-1">
                      Payment Method
                    </label>
                    <select
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(
                          e.target.value as 'bank_transfer' | 'pos' | 'card_manual'
                        )
                      }
                      className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
                    >
                      <option value="bank_transfer">Bank Transfer</option>
                      <option value="pos">POS Receipt</option>
                      <option value="card_manual">Direct Deposit</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uc-text-muted mb-1">
                    Transfer / Receipt Reference
                  </label>
                  <input
                    required
                    minLength={2}
                    maxLength={120}
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="e.g., TRF-20261221-9041"
                    className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
                  />
                </div>

                <p className="text-[11px] uc-text-muted">
                  No automatic card charge occurs in-app. After transferring, submit your reference so the Administrator can verify and credit your wallet balance. Online classes deduct{' '}
                  <strong>{formatCurrency(pricing.currency, perMinRate)}/min</strong> automatically.
                </p>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-2.5 rounded-xl uc-btn-primary text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting
                    ? 'Submitting...'
                    : `Submit Deposit (${formatCurrency(pricing.currency, Number(depositAmount) || 0)})`}
                </button>
              </form>

              {deposits.length > 0 && (
                <div className="pt-3 border-t uc-border space-y-2">
                  <div className="text-xs font-bold">Recent Deposits</div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {deposits.map((d) => (
                      <div
                        key={d.id}
                        className="p-2.5 rounded-xl uc-surface-alt flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div>
                          <strong className="font-mono-num">
                            {formatCurrency(d.currency, d.amount)}
                          </strong>{' '}
                          · Ref: {d.paymentReference}
                          {d.reviewNote && (
                            <span className="block uc-text-muted">Admin: {d.reviewNote}</span>
                          )}
                        </div>
                        <span
                          className={`uppercase font-bold shrink-0 ${
                            d.status === 'approved'
                              ? 'text-emerald-600'
                              : d.status === 'rejected'
                              ? 'text-red-600'
                              : 'text-amber-600'
                          }`}
                        >
                          {d.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface BookAppointmentModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  pricing: TeacherPricingConfig;
  walletBalance: number;
  defaultSurah: number;
  onOpenDeposit: () => void;
  onSignIn: () => void;
  showToast: (msg: string) => void;
}

export function BookAppointmentModal({
  isOpen,
  onClose,
  user,
  pricing,
  walletBalance,
  defaultSurah,
  onOpenDeposit,
  onSignIn,
  showToast,
}: BookAppointmentModalProps) {
  const [slots, setSlots] = useState<AvailabilitySlot[]>([]);
  const [plan, setPlan] = useState<'wallet_per_minute' | 'daily' | 'weekly' | 'monthly'>(
    'wallet_per_minute'
  );
  const [durationMinutes, setDurationMinutes] = useState<30 | 60>(30);
  const [selectedSlotId, setSelectedSlotId] = useState<string>('');
  const [customLabel, setCustomLabel] = useState('Today, Next Available Online Teacher');
  const [surahNumber, setSurahNumber] = useState<number>(defaultSurah || 1);
  const [topic, setTopic] = useState("Live Qur'an Recitation & Tajweed Lesson");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const q = query(
      collection(db, 'teacherAvailability'),
      where('active', '==', true),
      limit(40)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: AvailabilitySlot[] = snap.docs.map((dc) => {
          const d = dc.data();
          return {
            id: dc.id,
            teacherUid: String(d.teacherUid ?? ''),
            teacherName: String(d.teacherName ?? 'Approved Teacher'),
            dayLabel: String(d.dayLabel ?? ''),
            startTime: String(d.startTime ?? ''),
            durationMinutes: Number(d.durationMinutes) === 60 ? 60 : 30,
            language: (d.language as 'en' | 'ha' | 'ar') || 'en',
            active: Boolean(d.active),
          };
        });
        setSlots(list);
      },
      () => null
    );
    return () => unsub();
  }, [isOpen]);

  if (!isOpen) return null;

  const perMinRate = pricing.perMinuteRate ?? 20;
  const estimatedCost = perMinRate * durationMinutes;
  const matchingSlots = slots.filter((s) => s.durationMinutes === durationMinutes);
  const activeSlotsToShow = matchingSlots.length > 0 ? matchingSlots : slots;
  const chosenSlot = slots.find((s) => s.id === selectedSlotId) || null;

  const handleConfirmBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      onClose();
      onSignIn();
      return;
    }

    const scheduledLabel = chosenSlot
      ? `${chosenSlot.dayLabel} · ${chosenSlot.startTime} (${chosenSlot.durationMinutes}m · ${chosenSlot.teacherName})`
      : customLabel.trim().slice(0, 120) || 'Next Available Teacher';

    const id = `apt_${Date.now()}`;
    setSubmitting(true);
    try {
      await setDoc(doc(db, 'appointments', id), {
        studentUid: user.uid,
        studentName: (user.displayName || user.email?.split('@')[0] || 'Student').slice(0, 100),
        studentEmail: (user.email || '').slice(0, 200),
        ...(chosenSlot ? { slotId: chosenSlot.id } : {}),
        scheduledLabel,
        durationMinutes,
        plan,
        topic: topic.trim().slice(0, 160) || "Live Qur'an Lesson",
        surahNumber,
        status: 'open',
        totalMinutesOnline: 0,
        amountDeducted: 0,
        currency: pricing.currency,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (plan === 'wallet_per_minute' && walletBalance < estimatedCost) {
        showToast(
          'Appointment sent to online teachers! Please deposit funds to your wallet before starting.'
        );
        onClose();
        onOpenDeposit();
      } else {
        showToast(
          'Appointment requested! Every online approved teacher has been alerted with a chime.'
        );
        onClose();
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `appointments/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      role="dialog"
      aria-modal="true"
    >
      <div className="uc-surface rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl my-auto">
        <header className="flex items-center justify-between px-5 py-4 border-b uc-border">
          <div className="flex items-center gap-2">
            <CalendarPlus className="w-5 h-5 uc-gold-text" />
            <h2 className="text-base font-bold">Book Live Qur'an Appointment</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg uc-surface-alt cursor-pointer"
            aria-label="Close booking modal"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <form onSubmit={handleConfirmBooking} className="p-5 space-y-5">
          {/* 1. Choose Plan */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider uc-gold-text">
              1. Choose Payment Plan
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {(
                [
                  {
                    id: 'wallet_per_minute',
                    label: 'Pay-Per-Minute',
                    price: `${formatCurrency(pricing.currency, perMinRate)}/min`,
                    sub: 'Auto Wallet',
                  },
                  {
                    id: 'daily',
                    label: 'Daily',
                    price: formatCurrency(pricing.currency, pricing.dailyPrice),
                    sub: '24 hrs',
                  },
                  {
                    id: 'weekly',
                    label: 'Weekly',
                    price: formatCurrency(pricing.currency, pricing.weeklyPrice),
                    sub: '7 days',
                  },
                  {
                    id: 'monthly',
                    label: 'Monthly',
                    price: formatCurrency(pricing.currency, pricing.monthlyPrice),
                    sub: '30 days',
                  },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPlan(p.id)}
                  className={`p-3 rounded-2xl border-2 text-left cursor-pointer transition-all ${
                    plan === p.id
                      ? 'border-[#0B5D3B] bg-[#0B5D3B]/10'
                      : 'uc-surface-alt uc-border hover:border-[#0B5D3B]/40'
                  }`}
                >
                  <div className="text-[11px] font-bold">{p.label}</div>
                  <div className="text-sm font-extrabold font-mono-num mt-0.5">{p.price}</div>
                  <div className="text-[10px] uc-text-muted">{p.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {/* 2. Choose Lesson Duration */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider uc-gold-text">
              2. Lesson Period (30 min – 1 hour)
            </label>
            <div className="grid grid-cols-2 gap-3">
              {([30, 60] as const).map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => {
                    setDurationMinutes(mins);
                    setSelectedSlotId('');
                  }}
                  className={`p-3 rounded-2xl border-2 flex items-center justify-between cursor-pointer ${
                    durationMinutes === mins
                      ? 'border-[#0B5D3B] bg-[#0B5D3B]/10'
                      : 'uc-surface-alt uc-border'
                  }`}
                >
                  <span className="text-sm font-bold inline-flex items-center gap-1.5">
                    <Clock className="w-4 h-4 uc-gold-text" />
                    {mins === 30 ? '30 Minutes' : '1 Hour (60 min)'}
                  </span>
                  {plan === 'wallet_per_minute' && (
                    <span className="text-xs font-mono-num uc-text-muted">
                      ~{formatCurrency(pricing.currency, perMinRate * mins)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* 3. Choose Teacher Available Time Slot */}
          <div className="space-y-2">
            <label className="block text-xs font-bold uppercase tracking-wider uc-gold-text">
              3. Pick Available Time Created by Teachers
            </label>
            {activeSlotsToShow.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
                {activeSlotsToShow.map((slot) => (
                  <button
                    key={slot.id}
                    type="button"
                    onClick={() => {
                      setSelectedSlotId(slot.id);
                      setDurationMinutes(slot.durationMinutes);
                    }}
                    className={`p-3 rounded-xl border text-left text-xs cursor-pointer transition-all ${
                      selectedSlotId === slot.id
                        ? 'border-[#0B5D3B] bg-[#0B5D3B]/10'
                        : 'uc-surface-alt uc-border'
                    }`}
                  >
                    <div className="font-bold flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 uc-gold-text" />
                        {slot.dayLabel}
                      </span>
                      <span className="font-mono-num">{slot.durationMinutes}m</span>
                    </div>
                    <div className="uc-text-muted mt-0.5">
                      {slot.startTime} · {slot.teacherName} ({slot.language.toUpperCase()})
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="p-3 rounded-xl uc-surface-alt border uc-border space-y-2">
                <p className="text-xs uc-text-muted">
                  No specific teacher slots posted yet — enter your preferred time below and it will be sent to all online approved teachers immediately!
                </p>
                <input
                  value={customLabel}
                  onChange={(e) => setCustomLabel(e.target.value)}
                  maxLength={120}
                  placeholder="e.g., Today 5:00 PM WAT"
                  className="w-full px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
                />
              </div>
            )}
          </div>

          {/* 4. Surah & Lesson Focus */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Surah</label>
              <select
                value={surahNumber}
                onChange={(e) => setSurahNumber(Number(e.target.value))}
                className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
              >
                {SURAHS.map((s) => (
                  <option key={s.number} value={s.number}>
                    {s.number}. {s.name} ({s.arabic})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uc-text-muted mb-1">Lesson Topic</label>
              <input
                required
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                maxLength={160}
                className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
              />
            </div>
          </div>

          {/* Summary & Wallet Check */}
          <div className="p-3.5 rounded-2xl uc-surface-alt border uc-border flex flex-wrap items-center justify-between gap-2 text-xs">
            <div>
              <div className="font-semibold">
                Wallet Balance:{' '}
                <span className="font-mono-num text-[#0B5D3B] dark:text-emerald-400">
                  {formatCurrency(pricing.currency, walletBalance)}
                </span>
              </div>
              {plan === 'wallet_per_minute' && (
                <div className="uc-text-muted text-[11px]">
                  Estimated {durationMinutes}m cost:{' '}
                  {formatCurrency(pricing.currency, estimatedCost)} (deducted per minute while live)
                </div>
              )}
            </div>
            {plan === 'wallet_per_minute' && walletBalance < estimatedCost && (
              <span className="text-[11px] font-bold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Deposit prompt after booking
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-xl uc-btn-primary text-sm font-bold cursor-pointer disabled:opacity-50"
          >
            {submitting
              ? 'Sending Request...'
              : plan === 'wallet_per_minute' && walletBalance < estimatedCost
              ? 'Request Appointment & Proceed to Deposit'
              : 'Confirm & Alert Online Teachers'}
          </button>
        </form>
      </div>
    </div>
  );
}
