import { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, Clock, PlusCircle, Wallet } from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { TeacherPricingConfig } from './StudentSubscriptionPanel';

interface WalletEntry {
  id: string;
  sessionTitle: string;
  sessionDate: string;
  hours: number;
  hourlyRate: number;
  amount: number;
  currency: string;
  notes?: string;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  reviewNote?: string;
}

interface TeacherWalletPanelProps {
  user: User;
  teacherName: string;
  pricing: TeacherPricingConfig;
  suggestedHours?: number;
  suggestedTitle?: string;
  showToast: (msg: string) => void;
}

export function TeacherWalletPanel({
  user,
  teacherName,
  pricing,
  suggestedHours,
  suggestedTitle,
  showToast,
}: TeacherWalletPanelProps) {
  const [bankExists, setBankExists] = useState(false);
  const [bankName, setBankName] = useState('');
  const [accountName, setAccountName] = useState(teacherName);
  const [accountNumber, setAccountNumber] = useState('');
  const [approvedHourlyRate, setApprovedHourlyRate] = useState<number | null>(null);
  const [savingBank, setSavingBank] = useState(false);

  const [entries, setEntries] = useState<WalletEntry[]>([]);
  const [sessionTitle, setSessionTitle] = useState(suggestedTitle || 'Live Tajweed Class');
  const [sessionDate, setSessionDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [hours, setHours] = useState(suggestedHours ? String(suggestedHours) : '1.0');
  const [notes, setNotes] = useState('');
  const [submittingEntry, setSubmittingEntry] = useState(false);

  useEffect(() => {
    if (suggestedHours && suggestedHours > 0) {
      setHours(suggestedHours.toFixed(2));
    }
    if (suggestedTitle) {
      setSessionTitle(suggestedTitle);
    }
  }, [suggestedHours, suggestedTitle]);

  useEffect(() => {
    const unsubWallet = onSnapshot(
      doc(db, 'teacherWallets', user.uid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setBankExists(true);
          setBankName(String(d.bankName ?? ''));
          setAccountName(String(d.accountName ?? teacherName));
          setAccountNumber(String(d.accountNumber ?? ''));
          setApprovedHourlyRate(
            typeof d.approvedHourlyRate === 'number' ? d.approvedHourlyRate : null
          );
        } else {
          setBankExists(false);
        }
      },
      () => null
    );

    const q = query(
      collection(db, 'teacherWalletEntries'),
      where('teacherUid', '==', user.uid),
      limit(50)
    );
    const unsubEntries = onSnapshot(
      q,
      (snap) => {
        const list: WalletEntry[] = snap.docs.map((dc) => {
          const d = dc.data();
          return {
            id: dc.id,
            sessionTitle: String(d.sessionTitle ?? ''),
            sessionDate: String(d.sessionDate ?? ''),
            hours: Number(d.hours ?? 0),
            hourlyRate: Number(d.hourlyRate ?? 0),
            amount: Number(d.amount ?? 0),
            currency: String(d.currency ?? pricing.currency),
            notes: d.notes ? String(d.notes) : undefined,
            status: (d.status as WalletEntry['status']) || 'pending',
            reviewNote: d.reviewNote ? String(d.reviewNote) : undefined,
          };
        });
        list.sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
        setEntries(list);
      },
      () => null
    );

    return () => {
      unsubWallet();
      unsubEntries();
    };
  }, [user.uid, teacherName, pricing.currency]);

  const effectiveHourlyRate = approvedHourlyRate ?? pricing.hourlyTeacherRate;
  const approvedBalance = entries
    .filter((e) => e.status === 'approved')
    .reduce((sum, e) => sum + e.amount, 0);
  const pendingBalance = entries
    .filter((e) => e.status === 'pending')
    .reduce((sum, e) => sum + e.amount, 0);
  const paidTotal = entries
    .filter((e) => e.status === 'paid')
    .reduce((sum, e) => sum + e.amount, 0);
  const totalHoursLogged = entries
    .filter((e) => e.status !== 'rejected')
    .reduce((sum, e) => sum + e.hours, 0);

  const saveBankProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingBank(true);
    const ref = doc(db, 'teacherWallets', user.uid);
    const payload = {
      teacherName: teacherName.slice(0, 100),
      bankName: bankName.trim().slice(0, 100),
      accountName: accountName.trim().slice(0, 100),
      accountNumber: accountNumber.trim().slice(0, 40),
      updatedAt: serverTimestamp(),
    };
    try {
      if (bankExists) {
        await updateDoc(ref, payload);
      } else {
        await setDoc(ref, { uid: user.uid, ...payload });
      }
      showToast('Payout bank details saved to your Teacher Wallet');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `teacherWallets/${user.uid}`);
    } finally {
      setSavingBank(false);
    }
  };

  const submitHoursClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    const numHours = Math.min(24, Math.max(0.1, Number(hours) || 0));
    const amount = Math.round(numHours * effectiveHourlyRate * 100) / 100;
    const id = `tw_${Date.now()}`;
    setSubmittingEntry(true);
    try {
      await setDoc(doc(db, 'teacherWalletEntries', id), {
        teacherUid: user.uid,
        teacherName: teacherName.slice(0, 100),
        sessionTitle: sessionTitle.trim().slice(0, 140) || 'Qur\'an Teaching Session',
        sessionDate: sessionDate.slice(0, 30),
        hours: numHours,
        hourlyRate: effectiveHourlyRate,
        amount,
        currency: pricing.currency,
        notes: notes.trim().slice(0, 500),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setNotes('');
      showToast('Teaching hours submitted for admin payout approval');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `teacherWalletEntries/${id}`);
    } finally {
      setSubmittingEntry(false);
    }
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold inline-flex items-center gap-2">
          <Wallet className="w-5 h-5 uc-gold-text" />
          Teacher Wallet & Hourly Earnings
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 inline-flex items-center gap-1">
            <Clock className="w-3 h-3" />
            Admin approval within {pricing.teacherApprovalSlaHours ?? 24} hrs
          </span>
          <span className="text-xs font-semibold uc-gold-text font-mono-num">
            Rate: {pricing.currency} {effectiveHourlyRate.toLocaleString()} / hr
          </span>
        </div>
      </div>

      {/* Wallet KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="uc-surface rounded-2xl p-4">
          <div className="text-[11px] uc-text-muted">Approved Balance</div>
          <div className="font-mono-num text-xl font-bold text-[#0B5D3B] dark:text-emerald-400 mt-0.5">
            {pricing.currency} {approvedBalance.toLocaleString()}
          </div>
        </div>
        <div className="uc-surface rounded-2xl p-4">
          <div className="text-[11px] uc-text-muted">Pending Approval</div>
          <div className="font-mono-num text-xl font-bold text-amber-600 mt-0.5">
            {pricing.currency} {pendingBalance.toLocaleString()}
          </div>
        </div>
        <div className="uc-surface rounded-2xl p-4">
          <div className="text-[11px] uc-text-muted">Total Paid Out</div>
          <div className="font-mono-num text-xl font-bold mt-0.5">
            {pricing.currency} {paidTotal.toLocaleString()}
          </div>
        </div>
        <div className="uc-surface rounded-2xl p-4">
          <div className="text-[11px] uc-text-muted">Logged Hours</div>
          <div className="font-mono-num text-xl font-bold mt-0.5">
            {totalHoursLogged.toFixed(2)} hrs
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Submit Hourly Service Claim */}
        <form onSubmit={submitHoursClaim} className="lg:col-span-7 uc-surface rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold inline-flex items-center gap-2">
            <PlusCircle className="w-4 h-4 uc-gold-text" />
            Log Completed Teaching Hours for Payment
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input
              required
              value={sessionTitle}
              onChange={(e) => setSessionTitle(e.target.value)}
              maxLength={140}
              placeholder="Class title (e.g. Surah Al-Mulk Tajweed)"
              className="px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
            />
            <input
              required
              type="date"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
              className="px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold uc-text-muted mb-1">
                Hours Taught (0.1 – 24)
              </label>
              <input
                required
                type="number"
                step="0.1"
                min="0.1"
                max="24"
                value={hours}
                onChange={(e) => setHours(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num rounded-xl uc-surface-alt border uc-border"
              />
            </div>
            <div className="p-2.5 rounded-xl uc-surface-alt border uc-border flex flex-col justify-center">
              <span className="text-[11px] uc-text-muted">Estimated Payout (Pending Admin)</span>
              <span className="text-base font-bold font-mono-num text-[#0B5D3B] dark:text-emerald-400">
                {pricing.currency}{' '}
                {Math.round(Math.max(0, Number(hours) || 0) * effectiveHourlyRate).toLocaleString()}
              </span>
            </div>
          </div>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={500}
            rows={2}
            placeholder="Brief note about student/class attendance or Surah covered..."
            className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
          />
          <button
            type="submit"
            disabled={submittingEntry}
            className="px-5 py-2.5 rounded-xl uc-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            {submittingEntry ? 'Submitting...' : 'Submit Hours for Admin Approval'}
          </button>
        </form>

        {/* Payout Bank Details */}
        <form onSubmit={saveBankProfile} className="lg:col-span-5 uc-surface rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold inline-flex items-center gap-2">
            <Banknote className="w-4 h-4 uc-gold-text" />
            Payout Bank Account
          </h3>
          <input
            required
            value={bankName}
            onChange={(e) => setBankName(e.target.value)}
            maxLength={100}
            placeholder="Bank Name (e.g. Jaiz Bank, GTBank, Access)"
            className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
          />
          <input
            required
            value={accountName}
            onChange={(e) => setAccountName(e.target.value)}
            maxLength={100}
            placeholder="Account Name"
            className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
          />
          <input
            required
            minLength={4}
            maxLength={40}
            value={accountNumber}
            onChange={(e) => setAccountNumber(e.target.value)}
            placeholder="Account Number"
            className="w-full px-3 py-2 text-sm font-mono-num rounded-xl uc-surface-alt border uc-border"
          />
          <p className="text-[11px] uc-text-muted leading-relaxed">
            Your payout hourly rate is set by the Administrator. Once hours are approved, payouts are transferred to this account and marked Paid.
          </p>
          <button
            type="submit"
            disabled={savingBank}
            className="w-full py-2.5 rounded-xl uc-surface-alt border uc-border text-xs font-semibold cursor-pointer hover:opacity-90 disabled:opacity-50"
          >
            {savingBank ? 'Saving...' : 'Save Bank Account Details'}
          </button>
        </form>
      </div>

      {/* Earnings Ledger */}
      <div className="uc-surface rounded-2xl p-5 space-y-3">
        <h3 className="text-sm font-bold">Wallet Earnings Ledger ({entries.length})</h3>
        {entries.length === 0 ? (
          <p className="text-xs uc-text-muted">No teaching sessions logged yet.</p>
        ) : (
          <div className="space-y-2">
            {entries.map((e) => (
              <div
                key={e.id}
                className="p-3 rounded-xl uc-surface-alt flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div>
                  <div className="font-semibold">{e.sessionTitle}</div>
                  <div className="uc-text-muted">
                    {e.sessionDate} · {e.hours.toFixed(2)} hrs × {e.currency}{' '}
                    {e.hourlyRate.toLocaleString()}
                  </div>
                  {e.reviewNote && (
                    <div className="text-[11px] uc-gold-text mt-0.5">Admin: {e.reviewNote}</div>
                  )}
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono-num font-bold">
                    {e.currency} {e.amount.toLocaleString()}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase inline-flex items-center gap-1 ${
                      e.status === 'paid'
                        ? 'bg-emerald-700 text-white'
                        : e.status === 'approved'
                        ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                        : e.status === 'rejected'
                        ? 'bg-red-600/15 text-red-700 dark:text-red-300'
                        : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {e.status === 'pending' && <Clock className="w-3 h-3" />}
                    {(e.status === 'approved' || e.status === 'paid') && (
                      <CheckCircle2 className="w-3 h-3" />
                    )}
                    {e.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
