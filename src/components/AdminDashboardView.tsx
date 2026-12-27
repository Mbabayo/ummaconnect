import { useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  CreditCard,
  PlusCircle,
  ShieldCheck,
  UserCheck,
  Wallet,
  XCircle,
} from 'lucide-react';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useApp } from '../context/AppContext';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { BOOK_CATEGORIES } from '../data/islamicContent';
import { FbLiveAdminPanel } from './fblive/FbLiveAdminPanel';
import { AudioAdminPanel } from './audio/AudioAdminPanel';

interface FlagRow {
  id: string;
  question: string;
  reason: string;
  status: string;
}

interface TeacherAppRow {
  uid: string;
  fullName: string;
  email: string;
  specialty: string;
  languages: string[];
  qualifications: string;
  stateCity: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote: string;
}

interface SubRequestRow {
  id: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  plan: 'daily' | 'weekly' | 'monthly';
  amount: number;
  currency: string;
  paymentReference: string;
  paymentMethod: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote: string;
}

interface WalletEntryRow {
  id: string;
  teacherUid: string;
  teacherName: string;
  sessionTitle: string;
  sessionDate: string;
  hours: number;
  hourlyRate: number;
  amount: number;
  currency: string;
  notes: string;
  status: 'pending' | 'approved' | 'paid' | 'rejected';
  reviewNote: string;
}

interface TeacherBankInfo {
  bankName: string;
  accountName: string;
  accountNumber: string;
}

interface DepositRequestRow {
  id: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  amount: number;
  currency: string;
  paymentReference: string;
  paymentMethod: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote: string;
}

export function AdminDashboardView() {
  const { user, isAdmin, showToast } = useApp();
  const [stats, setStats] = useState({
    users: 0,
    announcements: 0,
    books: 0,
    flags: 0,
    teachers: 0,
  });
  const [flags, setFlags] = useState<FlagRow[]>([]);
  const [teacherApps, setTeacherApps] = useState<TeacherAppRow[]>([]);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});

  // Pricing config state
  const [currency, setCurrency] = useState('NGN');
  const [dailyPrice, setDailyPrice] = useState('500');
  const [weeklyPrice, setWeeklyPrice] = useState('2500');
  const [monthlyPrice, setMonthlyPrice] = useState('8000');
  const [hourlyTeacherRate, setHourlyTeacherRate] = useState('2000');
  const [perMinuteRate, setPerMinuteRate] = useState('20');
  const [teacherApprovalSlaHours, setTeacherApprovalSlaHours] = useState('24');
  const [requireSubscription, setRequireSubscription] = useState(true);
  const [paymentInstructions, setPaymentInstructions] = useState(
    'Transfer to the official UMMAH CONNECT account and enter your payment reference below. An administrator will verify and activate your access.'
  );
  const [savingPricing, setSavingPricing] = useState(false);

  // Student subscription payment requests
  const [subRequests, setSubRequests] = useState<SubRequestRow[]>([]);
  const [subNotes, setSubNotes] = useState<Record<string, string>>({});

  // Student wallet deposit requests
  const [depositRequests, setDepositRequests] = useState<DepositRequestRow[]>([]);
  const [depositNotes, setDepositNotes] = useState<Record<string, string>>({});

  // Teacher wallet entries & bank details
  const [walletEntries, setWalletEntries] = useState<WalletEntryRow[]>([]);
  const [walletNotes, setWalletNotes] = useState<Record<string, string>>({});
  const [walletAmounts, setWalletAmounts] = useState<Record<string, string>>({});
  const [bankMap, setBankMap] = useState<Record<string, TeacherBankInfo>>({});

  // Announcements & Books
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [bookTitle, setBookTitle] = useState('');
  const [bookAuthor, setBookAuthor] = useState('');
  const [bookCategory, setBookCategory] = useState<string>('Aqeedah');
  const [bookSummary, setBookSummary] = useState('');
  const [bookLicense, setBookLicense] = useState('Public Domain / Authorised');

  const loadData = async () => {
    if (!isAdmin) return;
    try {
      const [uSnap, aSnap, bSnap, fSnap, tSnap, pSnap, sSnap, wSnap, wbSnap, depSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'announcements'), limit(50))),
        getDocs(query(collection(db, 'libraryCatalog'), limit(50))),
        getDocs(query(collection(db, 'flaggedAnswers'), orderBy('createdAt', 'desc'), limit(30))),
        getDocs(query(collection(db, 'teacherApplications'), limit(50))),
        getDoc(doc(db, 'appConfig', 'teacherPricing')),
        getDocs(query(collection(db, 'subscriptionRequests'), limit(60))),
        getDocs(query(collection(db, 'teacherWalletEntries'), limit(80))),
        getDocs(query(collection(db, 'teacherWallets'), limit(60))),
        getDocs(query(collection(db, 'walletDeposits'), limit(80))),
      ]);

      const apps: TeacherAppRow[] = tSnap.docs.map((dc) => {
        const d = dc.data();
        return {
          uid: dc.id,
          fullName: String(d.fullName ?? ''),
          email: String(d.email ?? ''),
          specialty: String(d.specialty ?? ''),
          languages: Array.isArray(d.languages) ? d.languages.map((x) => String(x)) : [],
          qualifications: String(d.qualifications ?? ''),
          stateCity: String(d.stateCity ?? ''),
          status: (d.status as TeacherAppRow['status']) || 'pending',
          reviewNote: String(d.reviewNote ?? ''),
        };
      });
      apps.sort((a, b) => {
        const rank = (s: string) => (s === 'pending' ? 0 : s === 'approved' ? 1 : 2);
        return rank(a.status) - rank(b.status);
      });
      setTeacherApps(apps);

      if (pSnap.exists()) {
        const p = pSnap.data();
        setCurrency(String(p.currency ?? 'NGN'));
        setDailyPrice(String(p.dailyPrice ?? 500));
        setWeeklyPrice(String(p.weeklyPrice ?? 2500));
        setMonthlyPrice(String(p.monthlyPrice ?? 8000));
        setHourlyTeacherRate(String(p.hourlyTeacherRate ?? 2000));
        setPerMinuteRate(String(p.perMinuteRate ?? 20));
        setTeacherApprovalSlaHours(String(p.teacherApprovalSlaHours ?? 24));
        setRequireSubscription(Boolean(p.requireSubscription ?? true));
        if (p.paymentInstructions) setPaymentInstructions(String(p.paymentInstructions));
      }

      const reqs: SubRequestRow[] = sSnap.docs.map((dc) => {
        const d = dc.data();
        return {
          id: dc.id,
          studentUid: String(d.studentUid ?? ''),
          studentName: String(d.studentName ?? ''),
          studentEmail: String(d.studentEmail ?? ''),
          plan: (d.plan as SubRequestRow['plan']) || 'monthly',
          amount: Number(d.amount ?? 0),
          currency: String(d.currency ?? 'NGN'),
          paymentReference: String(d.paymentReference ?? ''),
          paymentMethod: String(d.paymentMethod ?? 'bank_transfer'),
          status: (d.status as SubRequestRow['status']) || 'pending',
          reviewNote: String(d.reviewNote ?? ''),
        };
      });
      reqs.sort((a, b) => (a.status === 'pending' ? -1 : 1) - (b.status === 'pending' ? -1 : 1));
      setSubRequests(reqs);

      const entries: WalletEntryRow[] = wSnap.docs.map((dc) => {
        const d = dc.data();
        return {
          id: dc.id,
          teacherUid: String(d.teacherUid ?? ''),
          teacherName: String(d.teacherName ?? ''),
          sessionTitle: String(d.sessionTitle ?? ''),
          sessionDate: String(d.sessionDate ?? ''),
          hours: Number(d.hours ?? 0),
          hourlyRate: Number(d.hourlyRate ?? 0),
          amount: Number(d.amount ?? 0),
          currency: String(d.currency ?? 'NGN'),
          notes: String(d.notes ?? ''),
          status: (d.status as WalletEntryRow['status']) || 'pending',
          reviewNote: String(d.reviewNote ?? ''),
        };
      });
      entries.sort((a, b) => {
        const r = (s: string) => (s === 'pending' ? 0 : s === 'approved' ? 1 : s === 'paid' ? 2 : 3);
        return r(a.status) - r(b.status);
      });
      setWalletEntries(entries);

      const banks: Record<string, TeacherBankInfo> = {};
      wbSnap.docs.forEach((dc) => {
        const d = dc.data();
        banks[dc.id] = {
          bankName: String(d.bankName ?? ''),
          accountName: String(d.accountName ?? ''),
          accountNumber: String(d.accountNumber ?? ''),
        };
      });
      setBankMap(banks);

      const deps: DepositRequestRow[] = depSnap.docs.map((dc) => {
        const d = dc.data();
        return {
          id: dc.id,
          studentUid: String(d.studentUid ?? ''),
          studentName: String(d.studentName ?? ''),
          studentEmail: String(d.studentEmail ?? ''),
          amount: Number(d.amount ?? 0),
          currency: String(d.currency ?? 'NGN'),
          paymentReference: String(d.paymentReference ?? ''),
          paymentMethod: String(d.paymentMethod ?? 'bank_transfer'),
          status: (d.status as DepositRequestRow['status']) || 'pending',
          reviewNote: String(d.reviewNote ?? ''),
        };
      });
      deps.sort((a, b) => (a.status === 'pending' ? -1 : 1) - (b.status === 'pending' ? -1 : 1));
      setDepositRequests(deps);

      setStats({
        users: uSnap.size,
        announcements: aSnap.size,
        books: bSnap.size,
        flags: fSnap.size,
        teachers: apps.filter((a) => a.status === 'approved').length,
      });
      setFlags(
        fSnap.docs.map((dc) => {
          const d = dc.data();
          return {
            id: dc.id,
            question: String(d.question ?? ''),
            reason: String(d.reason ?? ''),
            status: String(d.status ?? 'pending'),
          };
        })
      );
    } catch (err) {
      console.warn('Admin load error:', err);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAdmin]);

  if (!isAdmin || !user) {
    return (
      <div className="uc-surface rounded-2xl p-10 text-center space-y-2">
        <ShieldCheck className="w-8 h-8 mx-auto uc-text-muted" />
        <h2 className="text-lg font-bold">Administrator Access Required</h2>
        <p className="text-sm uc-text-muted">Sign in with an authorised administrator account to manage UMMAH CONNECT.</p>
      </div>
    );
  }

  const savePricingConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPricing(true);
    try {
      await setDoc(doc(db, 'appConfig', 'teacherPricing'), {
        currency: currency.trim().toUpperCase().slice(0, 10) || 'NGN',
        dailyPrice: Math.max(0, Number(dailyPrice) || 0),
        weeklyPrice: Math.max(0, Number(weeklyPrice) || 0),
        monthlyPrice: Math.max(0, Number(monthlyPrice) || 0),
        hourlyTeacherRate: Math.max(0, Number(hourlyTeacherRate) || 0),
        perMinuteRate: Math.max(0, Number(perMinuteRate) || 0),
        teacherApprovalSlaHours: Math.min(168, Math.max(1, Number(teacherApprovalSlaHours) || 24)),
        paymentInstructions: paymentInstructions.trim().slice(0, 1000),
        requireSubscription,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'auditLogs', `log_${Date.now()}`), {
        actorUid: user.uid,
        action: 'update_teacher_pricing',
        target: 'appConfig/teacherPricing',
        details: `${currency} D:${dailyPrice} W:${weeklyPrice} M:${monthlyPrice} Rate:${hourlyTeacherRate}/hr Min:${perMinuteRate}/m SLA:${teacherApprovalSlaHours}h`.slice(0, 200),
        createdAt: serverTimestamp(),
      });
      showToast('Pricing, per-minute wallet rate & teacher payout settings saved');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'appConfig/teacherPricing');
    } finally {
      setSavingPricing(false);
    }
  };

  const reviewSubRequest = async (req: SubRequestRow, decision: 'approved' | 'rejected') => {
    const note = (subNotes[req.id] ?? req.reviewNote ?? '').trim().slice(0, 500);
    try {
      await updateDoc(doc(db, 'subscriptionRequests', req.id), {
        status: decision,
        reviewNote: note,
        updatedAt: serverTimestamp(),
      });
      if (decision === 'approved') {
        const now = new Date();
        const days = req.plan === 'daily' ? 1 : req.plan === 'weekly' ? 7 : 30;
        const expires = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
        await setDoc(doc(db, 'studentSubscriptions', req.studentUid), {
          uid: req.studentUid,
          fullName: req.studentName.slice(0, 100),
          email: req.studentEmail.slice(0, 200),
          plan: req.plan,
          amountPaid: req.amount,
          currency: req.currency,
          status: 'active',
          startedAt: Timestamp.fromDate(now),
          expiresAt: Timestamp.fromDate(expires),
          updatedAt: serverTimestamp(),
        });
      }
      await setDoc(doc(db, 'auditLogs', `log_${Date.now()}`), {
        actorUid: user.uid,
        action: `subscription_${decision}`,
        target: req.studentUid,
        details: `${req.studentName} · ${req.plan} · ${req.currency} ${req.amount} (${req.paymentReference})`.slice(0, 200),
        createdAt: serverTimestamp(),
      });
      showToast(
        decision === 'approved'
          ? `Student ${req.plan} subscription activated!`
          : 'Subscription request rejected'
      );
      loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `subscriptionRequests/${req.id}`);
    }
  };

  const reviewWalletDeposit = async (
    dep: DepositRequestRow,
    decision: 'approved' | 'rejected'
  ) => {
    const note = (depositNotes[dep.id] ?? dep.reviewNote ?? '').trim().slice(0, 500);
    const depRef = doc(db, 'walletDeposits', dep.id);
    const walletRef = doc(db, 'studentWallets', dep.studentUid);
    try {
      await runTransaction(db, async (tx) => {
        const depSnap = await tx.get(depRef);
        if (!depSnap.exists()) throw new Error('Deposit record not found.');
        if (depSnap.data().status !== 'pending') {
          throw new Error('This deposit has already been processed.');
        }

        if (decision === 'approved') {
          const wSnap = await tx.get(walletRef);
          if (wSnap.exists()) {
            const wd = wSnap.data();
            tx.update(walletRef, {
              balance: Number(wd.balance ?? 0) + dep.amount,
              totalDeposited: Number(wd.totalDeposited ?? 0) + dep.amount,
              currency: dep.currency,
              updatedAt: serverTimestamp(),
            });
          } else {
            tx.set(walletRef, {
              uid: dep.studentUid,
              fullName: dep.studentName.slice(0, 100) || 'Student',
              balance: dep.amount,
              currency: dep.currency,
              totalDeposited: dep.amount,
              totalSpent: 0,
              updatedAt: serverTimestamp(),
            });
          }
        }

        tx.update(depRef, {
          status: decision,
          reviewNote: note,
          updatedAt: serverTimestamp(),
        });
      });

      await setDoc(doc(db, 'auditLogs', `log_${Date.now()}`), {
        actorUid: user.uid,
        action: `wallet_deposit_${decision}`,
        target: dep.studentUid,
        details: `${dep.studentName} · ${dep.currency} ${dep.amount} (${dep.paymentReference})`.slice(0, 200),
        createdAt: serverTimestamp(),
      });
      showToast(
        decision === 'approved'
          ? `Credited ${dep.currency} ${dep.amount.toLocaleString()} to ${dep.studentName}'s wallet!`
          : 'Deposit request rejected'
      );
      loadData();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to process deposit.';
      showToast(msg);
    }
  };

  const reviewWalletEntry = async (
    entry: WalletEntryRow,
    decision: 'approved' | 'paid' | 'rejected'
  ) => {
    const note = (walletNotes[entry.id] ?? entry.reviewNote ?? '').trim().slice(0, 500);
    const rawAmt = walletAmounts[entry.id];
    const finalAmount =
      rawAmt !== undefined && rawAmt !== '' && Number.isFinite(Number(rawAmt))
        ? Math.max(0, Number(rawAmt))
        : entry.amount;
    try {
      await updateDoc(doc(db, 'teacherWalletEntries', entry.id), {
        status: decision,
        amount: finalAmount,
        reviewNote: note,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'auditLogs', `log_${Date.now()}`), {
        actorUid: user.uid,
        action: `teacher_wallet_${decision}`,
        target: entry.id,
        details: `${entry.teacherName} · ${entry.hours}h · ${entry.currency} ${finalAmount}`.slice(0, 200),
        createdAt: serverTimestamp(),
      });
      showToast(`Wallet entry marked ${decision} (${entry.currency} ${finalAmount.toLocaleString()})`);
      loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `teacherWalletEntries/${entry.id}`);
    }
  };

  const reviewTeacherApp = async (app: TeacherAppRow, decision: 'approved' | 'rejected') => {
    const note = (reviewNotes[app.uid] ?? app.reviewNote ?? '').trim().slice(0, 500);
    try {
      await updateDoc(doc(db, 'teacherApplications', app.uid), {
        status: decision,
        reviewNote: note,
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'auditLogs', `log_${Date.now()}`), {
        actorUid: user.uid,
        action: `teacher_${decision}`,
        target: app.uid,
        details: `${app.fullName} — ${note || decision}`.slice(0, 200),
        createdAt: serverTimestamp(),
      });
      showToast(`Teacher application ${decision}`);
      loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `teacherApplications/${app.uid}`);
    }
  };

  const publishAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = `ann_${Date.now()}`;
    try {
      await setDoc(doc(db, 'announcements', id), {
        title: annTitle.slice(0, 160),
        body: annBody.slice(0, 2000),
        language: 'all',
        priority: 'normal',
        createdBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await setDoc(doc(db, 'auditLogs', `log_${Date.now()}`), {
        actorUid: user.uid,
        action: 'publish_announcement',
        target: id,
        details: annTitle.slice(0, 200),
        createdAt: serverTimestamp(),
      });
      setAnnTitle('');
      setAnnBody('');
      showToast('Announcement published');
      loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `announcements/${id}`);
    }
  };

  const addBook = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = `book_${Date.now()}`;
    try {
      await setDoc(doc(db, 'libraryCatalog', id), {
        title: bookTitle.slice(0, 200),
        author: bookAuthor.slice(0, 150),
        category: bookCategory,
        language: 'English',
        summary: bookSummary.slice(0, 1500),
        license: bookLicense.slice(0, 120),
        attribution: 'Published via UMMAH CONNECT Admin Console',
        updatedAt: serverTimestamp(),
      });
      setBookTitle('');
      setBookAuthor('');
      setBookSummary('');
      showToast('Book added to library catalog');
      loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `libraryCatalog/${id}`);
    }
  };

  const resolveFlag = async (flagId: string) => {
    try {
      await updateDoc(doc(db, 'flaggedAnswers', flagId), {
        status: 'resolved',
        updatedAt: serverTimestamp(),
      });
      showToast('Flag marked resolved');
      loadData();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `flaggedAnswers/${flagId}`);
    }
  };

  const pendingTeachersCount = teacherApps.filter((a) => a.status === 'pending').length;
  const pendingSubsCount = subRequests.filter((r) => r.status === 'pending').length;
  const pendingDepositsCount = depositRequests.filter((d) => d.status === 'pending').length;
  const pendingWalletsCount = walletEntries.filter((w) => w.status === 'pending').length;

  const chartData = [
    { name: 'Users', count: stats.users },
    { name: 'Teachers', count: stats.teachers },
    { name: 'Notices', count: stats.announcements },
    { name: 'Books', count: stats.books },
    { name: 'Flags', count: stats.flags },
  ];

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10">
          <div className="text-xs text-amber-200 font-semibold mb-1">
            Role-Based Access Control · Audit Logged
          </div>
          <h1 className="text-2xl md:text-3xl font-bold">Administrator Dashboard</h1>
          <p className="text-sm text-emerald-50/90 mt-1">
            Control student subscription prices (daily/weekly/monthly), approve teacher roles & hourly wallet payouts, and moderate platform content.
          </p>
        </div>
      </section>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        {[
          ['Registered Users', stats.users],
          ['Approved Teachers', stats.teachers],
          ['Pending Teachers', pendingTeachersCount],
          ['Pending Payments', pendingSubsCount],
          ['Pending Payouts', pendingWalletsCount],
        ].map(([label, val]) => (
          <div key={label as string} className="uc-surface rounded-2xl p-5">
            <div className="text-xs uc-text-muted">{label}</div>
            <div className="font-mono-num text-3xl font-bold mt-1">{val}</div>
          </div>
        ))}
      </div>

      {/* LIVE QUR'AN PRICING & HOURLY RATE CONTROL */}
      <form onSubmit={savePricingConfig} className="uc-surface rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <CreditCard className="w-4 h-4 uc-gold-text" />
            Subscription Prices & Teacher Hourly Rate Control
          </h2>
          <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
            <input
              type="checkbox"
              checked={requireSubscription}
              onChange={(e) => setRequireSubscription(e.target.checked)}
              className="accent-[#0B5D3B] w-4 h-4"
            />
            Require active subscription to join live classes
          </label>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
          <div>
            <label className="block text-[11px] font-semibold uc-text-muted mb-1">Currency</label>
            <select
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
            >
              <option value="NGN">NGN (₦)</option>
              <option value="USD">USD ($)</option>
              <option value="GBP">GBP (£)</option>
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-semibold uc-text-muted mb-1">Daily Plan</label>
            <input
              type="number"
              min={0}
              required
              value={dailyPrice}
              onChange={(e) => setDailyPrice(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num rounded-xl uc-surface-alt border uc-border"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uc-text-muted mb-1">Weekly Plan</label>
            <input
              type="number"
              min={0}
              required
              value={weeklyPrice}
              onChange={(e) => setWeeklyPrice(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num rounded-xl uc-surface-alt border uc-border"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uc-text-muted mb-1">Monthly Plan</label>
            <input
              type="number"
              min={0}
              required
              value={monthlyPrice}
              onChange={(e) => setMonthlyPrice(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num rounded-xl uc-surface-alt border uc-border"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uc-text-muted mb-1">
              Student / Min
            </label>
            <input
              type="number"
              min={0}
              step="0.5"
              required
              value={perMinuteRate}
              onChange={(e) => setPerMinuteRate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num rounded-xl uc-surface-alt border uc-border"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uc-text-muted mb-1">
              Teacher / Hour
            </label>
            <input
              type="number"
              min={0}
              required
              value={hourlyTeacherRate}
              onChange={(e) => setHourlyTeacherRate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num rounded-xl uc-surface-alt border uc-border"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uc-text-muted mb-1">
              Approval SLA (h)
            </label>
            <input
              type="number"
              min={1}
              max={168}
              required
              value={teacherApprovalSlaHours}
              onChange={(e) => setTeacherApprovalSlaHours(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num rounded-xl uc-surface-alt border uc-border"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uc-text-muted mb-1">
            Payment Instructions Shown to Students (Bank / Account Details)
          </label>
          <textarea
            value={paymentInstructions}
            onChange={(e) => setPaymentInstructions(e.target.value)}
            maxLength={1000}
            rows={2}
            placeholder="e.g., Bank Name, Account Name, Account Number, WhatsApp confirmation info..."
            className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
          />
        </div>

        <button
          type="submit"
          disabled={savingPricing}
          className="px-5 py-2.5 rounded-xl uc-btn-primary text-xs font-semibold cursor-pointer disabled:opacity-50"
        >
          {savingPricing ? 'Saving...' : 'Save Prices & Hourly Rate'}
        </button>
      </form>

      {/* STUDENT SUBSCRIPTION PAYMENT APPROVAL QUEUE */}
      <section className="uc-surface rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <CreditCard className="w-4 h-4 uc-gold-text" />
            Student Subscription Payments
          </h2>
          <span className="text-xs font-semibold uc-gold-text">
            {pendingSubsCount} awaiting verification
          </span>
        </div>

        {subRequests.length === 0 ? (
          <p className="text-sm uc-text-muted">No student subscription payment requests yet.</p>
        ) : (
          <div className="space-y-3">
            {subRequests.map((req) => (
              <article
                key={req.id}
                className="p-4 rounded-2xl uc-surface-alt border uc-border space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold">{req.studentName}</div>
                    <div className="text-xs uc-text-muted">
                      {req.studentEmail || req.studentUid} · Plan:{' '}
                      <strong className="uppercase">{req.plan}</strong> ·{' '}
                      <strong className="font-mono-num">
                        {req.currency} {req.amount.toLocaleString()}
                      </strong>
                    </div>
                    <div className="text-xs mt-1">
                      <strong>Reference:</strong>{' '}
                      <span className="font-mono-num">{req.paymentReference}</span> ({req.paymentMethod.replace('_', ' ')})
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg self-start ${
                      req.status === 'approved'
                        ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                        : req.status === 'rejected'
                        ? 'bg-red-600/15 text-red-700 dark:text-red-300'
                        : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {req.status}
                  </span>
                </div>

                {req.status === 'pending' && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      value={subNotes[req.id] ?? req.reviewNote}
                      onChange={(e) =>
                        setSubNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      maxLength={500}
                      placeholder="Optional verification note"
                      className="flex-1 px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => reviewSubRequest(req, 'approved')}
                        className="px-3.5 py-2 rounded-xl bg-[#0B5D3B] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Activate
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewSubRequest(req, 'rejected')}
                        className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* STUDENT WALLET DEPOSIT APPROVALS QUEUE */}
      <section className="uc-surface rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Wallet className="w-4 h-4 uc-gold-text" />
            Student Wallet Deposit Approvals
          </h2>
          <span className="text-xs font-semibold uc-gold-text">
            {pendingDepositsCount} awaiting credit
          </span>
        </div>

        {depositRequests.length === 0 ? (
          <p className="text-sm uc-text-muted">No student wallet deposit requests yet.</p>
        ) : (
          <div className="space-y-3">
            {depositRequests.map((dep) => (
              <article
                key={dep.id}
                className="p-4 rounded-2xl uc-surface-alt border uc-border space-y-2.5"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold">{dep.studentName}</div>
                    <div className="text-xs uc-text-muted">
                      {dep.studentEmail || dep.studentUid} · Deposit:{' '}
                      <strong className="font-mono-num text-[#0B5D3B] dark:text-emerald-300">
                        {dep.currency} {dep.amount.toLocaleString()}
                      </strong>
                    </div>
                    <div className="text-xs mt-1">
                      <strong>Reference:</strong>{' '}
                      <span className="font-mono-num">{dep.paymentReference}</span> ({dep.paymentMethod.replace('_', ' ')})
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg self-start ${
                      dep.status === 'approved'
                        ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                        : dep.status === 'rejected'
                        ? 'bg-red-600/15 text-red-700 dark:text-red-300'
                        : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {dep.status}
                  </span>
                </div>

                {dep.status === 'pending' && (
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      value={depositNotes[dep.id] ?? dep.reviewNote}
                      onChange={(e) =>
                        setDepositNotes((prev) => ({ ...prev, [dep.id]: e.target.value }))
                      }
                      maxLength={500}
                      placeholder="Optional credit / verification note"
                      className="flex-1 px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
                    />
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => reviewWalletDeposit(dep, 'approved')}
                        className="px-3.5 py-2 rounded-xl bg-[#0B5D3B] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve & Credit Wallet
                      </button>
                      <button
                        type="button"
                        onClick={() => reviewWalletDeposit(dep, 'rejected')}
                        className="px-3.5 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                )}
              </article>
            ))}
          </div>
        )}
      </section>

      {/* TEACHER WALLET & HOURLY PAYOUT APPROVAL QUEUE */}
      <section className="uc-surface rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <Wallet className="w-4 h-4 uc-gold-text" />
            Teacher Wallet — Hourly Service Approvals & Payouts
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-800 dark:text-amber-300 inline-flex items-center gap-1">
              <Clock className="w-3 h-3" /> SLA: {teacherApprovalSlaHours}h approval
            </span>
            <span className="text-xs font-semibold uc-gold-text">
              {pendingWalletsCount} pending approval
            </span>
          </div>
        </div>

        {walletEntries.length === 0 ? (
          <p className="text-sm uc-text-muted">No teacher hourly earning claims submitted yet.</p>
        ) : (
          <div className="space-y-3">
            {walletEntries.map((entry) => {
              const bank = bankMap[entry.teacherUid];
              return (
                <article
                  key={entry.id}
                  className="p-4 rounded-2xl uc-surface-alt border uc-border space-y-2.5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold">
                        {entry.teacherName} — {entry.sessionTitle}
                      </div>
                      <div className="text-xs uc-text-muted">
                        Date: {entry.sessionDate} ·{' '}
                        <strong className="font-mono-num">{entry.hours.toFixed(2)} hr(s)</strong> ×{' '}
                        {entry.currency} {entry.hourlyRate.toLocaleString()} ={' '}
                        <strong className="font-mono-num text-[#0B5D3B] dark:text-emerald-300">
                          {entry.currency} {entry.amount.toLocaleString()}
                        </strong>
                      </div>
                      {bank && (
                        <div className="text-[11px] uc-text-muted mt-1">
                          <strong>Payout Account:</strong> {bank.bankName} · {bank.accountName} ·{' '}
                          <span className="font-mono-num">{bank.accountNumber}</span>
                        </div>
                      )}
                      {entry.notes && (
                        <div className="text-[11px] mt-1">Notes: {entry.notes}</div>
                      )}
                    </div>
                    <span
                      className={`text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg self-start ${
                        entry.status === 'paid'
                          ? 'bg-emerald-700 text-white'
                          : entry.status === 'approved'
                          ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          : entry.status === 'rejected'
                          ? 'bg-red-600/15 text-red-700 dark:text-red-300'
                          : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                      }`}
                    >
                      {entry.status}
                    </span>
                  </div>

                  {entry.status !== 'paid' && entry.status !== 'rejected' && (
                    <div className="flex flex-col sm:flex-row gap-2">
                      <input
                        type="number"
                        min={0}
                        step="1"
                        title="Custom agreed payout amount"
                        value={walletAmounts[entry.id] ?? String(entry.amount)}
                        onChange={(e) =>
                          setWalletAmounts((prev) => ({ ...prev, [entry.id]: e.target.value }))
                        }
                        className="w-full sm:w-32 px-3 py-2 text-xs font-mono-num rounded-xl uc-surface border uc-border"
                      />
                      <input
                        value={walletNotes[entry.id] ?? entry.reviewNote}
                        onChange={(e) =>
                          setWalletNotes((prev) => ({ ...prev, [entry.id]: e.target.value }))
                        }
                        maxLength={500}
                        placeholder="Optional payout / transfer reference note"
                        className="flex-1 px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
                      />
                      <div className="flex items-center gap-2 shrink-0">
                        {entry.status === 'pending' && (
                          <button
                            type="button"
                            onClick={() => reviewWalletEntry(entry, 'approved')}
                            className="px-3 py-2 rounded-xl bg-[#0B5D3B] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => reviewWalletEntry(entry, 'paid')}
                          className="px-3 py-2 rounded-xl bg-amber-400 text-emerald-950 text-xs font-semibold cursor-pointer"
                        >
                          Mark Paid
                        </button>
                        <button
                          type="button"
                          onClick={() => reviewWalletEntry(entry, 'rejected')}
                          className="px-3 py-2 rounded-xl bg-red-600 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* TEACHER APPROVAL QUEUE */}
      <section className="uc-surface rounded-2xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold flex items-center gap-2">
            <UserCheck className="w-4 h-4 uc-gold-text" />
            Live Qur'an Teacher Applications
          </h2>
          <span className="text-xs font-semibold uc-gold-text">
            {pendingTeachersCount} pending review
          </span>
        </div>

        {teacherApps.length === 0 ? (
          <p className="text-sm uc-text-muted">No teacher applications submitted yet.</p>
        ) : (
          <div className="space-y-3">
            {teacherApps.map((app) => (
              <article
                key={app.uid}
                className="p-4 rounded-2xl uc-surface-alt border uc-border space-y-3"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold">{app.fullName}</div>
                    <div className="text-xs uc-text-muted">
                      {app.email || app.uid} · {app.stateCity} ·{' '}
                      {app.languages.map((l) => l.toUpperCase()).join(' / ') || 'EN'}
                    </div>
                    <div className="text-xs font-semibold uc-gold-text mt-1">
                      {app.specialty}
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-bold uppercase px-2.5 py-1 rounded-lg self-start ${
                      app.status === 'approved'
                        ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                        : app.status === 'rejected'
                        ? 'bg-red-600/15 text-red-700 dark:text-red-300'
                        : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                    }`}
                  >
                    {app.status}
                  </span>
                </div>

                <p className="text-xs leading-relaxed">
                  <strong>Qualifications / Ijazah:</strong> {app.qualifications}
                </p>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <input
                    value={reviewNotes[app.uid] ?? app.reviewNote}
                    onChange={(e) =>
                      setReviewNotes((prev) => ({ ...prev, [app.uid]: e.target.value }))
                    }
                    maxLength={500}
                    placeholder="Optional review note (shown to applicant)"
                    className="flex-1 px-3 py-2 text-xs rounded-xl uc-surface border uc-border"
                  />
                  <div className="flex items-center gap-2 shrink-0">
                    {app.status !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => reviewTeacherApp(app, 'approved')}
                        className="px-3.5 py-2 rounded-xl bg-[#0B5D3B] hover:opacity-90 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                    )}
                    {app.status !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => reviewTeacherApp(app, 'rejected')}
                        className="px-3.5 py-2 rounded-xl bg-red-600 hover:opacity-90 text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="uc-surface rounded-2xl p-6">
        <h2 className="text-base font-bold mb-4">Platform Records Overview</h2>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <XAxis dataKey="name" stroke="#64748b" fontSize={12} />
              <YAxis allowDecimals={false} stroke="#64748b" fontSize={12} />
              <Tooltip />
              <Bar dataKey="count" fill="#0B5D3B" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={publishAnnouncement} className="uc-surface rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2">
            <PlusCircle className="w-4 h-4 uc-gold-text" /> Publish Announcement
          </h2>
          <input required value={annTitle} onChange={(e) => setAnnTitle(e.target.value)} placeholder="Announcement title" className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border" />
          <textarea required value={annBody} onChange={(e) => setAnnBody(e.target.value)} rows={3} placeholder="Announcement details..." className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border" />
          <button type="submit" className="px-5 py-2 rounded-xl uc-btn-primary text-xs font-semibold cursor-pointer">
            Publish & Log
          </button>
        </form>

        <form onSubmit={addBook} className="uc-surface rounded-2xl p-6 space-y-3">
          <h2 className="text-base font-bold flex items-center gap-2">
            <PlusCircle className="w-4 h-4 uc-gold-text" /> Add Authorised Book
          </h2>
          <div className="grid grid-cols-2 gap-2">
            <input required value={bookTitle} onChange={(e) => setBookTitle(e.target.value)} placeholder="Book Title" className="px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border" />
            <input required value={bookAuthor} onChange={(e) => setBookAuthor(e.target.value)} placeholder="Author" className="px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select value={bookCategory} onChange={(e) => setBookCategory(e.target.value)} className="px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border">
              {BOOK_CATEGORIES.filter((c) => c !== 'All').map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            <input required value={bookLicense} onChange={(e) => setBookLicense(e.target.value)} placeholder="License / Permission" className="px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border" />
          </div>
          <textarea required value={bookSummary} onChange={(e) => setBookSummary(e.target.value)} rows={2} placeholder="Brief summary..." className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border" />
          <button type="submit" className="px-5 py-2 rounded-xl uc-btn-primary text-xs font-semibold cursor-pointer">
            Add to Catalog
          </button>
        </form>
      </div>

      <section className="uc-surface rounded-2xl p-6 space-y-3">
        <h2 className="text-base font-bold">Flagged AI Answers Queue</h2>
        {flags.length === 0 ? (
          <p className="text-sm uc-text-muted">No flagged AI answers awaiting review.</p>
        ) : (
          <div className="divide-y uc-border">
            {flags.map((fl) => (
              <div key={fl.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">{fl.question}</div>
                  <div className="text-xs uc-text-muted">{fl.reason} · Status: {fl.status}</div>
                </div>
                {fl.status !== 'resolved' && (
                  <button onClick={() => resolveFlag(fl.id)} className="px-3 py-1.5 rounded-lg uc-btn-primary text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Resolve
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <AudioAdminPanel />
      <FbLiveAdminPanel />
    </div>
  );
}
