import { useEffect, useState } from 'react';
import { CheckCircle2, Clock, CreditCard, Lock, X } from 'lucide-react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

export interface TeacherPricingConfig {
  currency: string;
  dailyPrice: number;
  weeklyPrice: number;
  monthlyPrice: number;
  hourlyTeacherRate: number;
  perMinuteRate?: number;
  teacherApprovalSlaHours?: number;
  paymentInstructions: string;
  requireSubscription: boolean;
}

export interface ActiveSubscriptionInfo {
  plan: 'daily' | 'weekly' | 'monthly';
  status: 'active' | 'expired' | 'revoked';
  expiresAtMs: number;
  amountPaid: number;
  currency: string;
}

interface PendingRequestRow {
  id: string;
  plan: 'daily' | 'weekly' | 'monthly';
  amount: number;
  currency: string;
  paymentReference: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote?: string;
}

interface StudentSubscriptionPanelProps {
  user: User | null;
  pricing: TeacherPricingConfig;
  activeSub: ActiveSubscriptionInfo | null;
  hasAccess: boolean;
  isOpen: boolean;
  onOpen: () => void;
  onClose: () => void;
  onSignIn: () => void;
  showToast: (msg: string) => void;
}

export function StudentSubscriptionPanel({
  user,
  pricing,
  activeSub,
  hasAccess,
  isOpen,
  onOpen,
  onClose,
  onSignIn,
  showToast,
}: StudentSubscriptionPanelProps) {
  const [selectedPlan, setSelectedPlan] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [paymentMethod, setPaymentMethod] = useState<'bank_transfer' | 'pos' | 'card_manual'>('bank_transfer');
  const [paymentReference, setPaymentReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [requests, setRequests] = useState<PendingRequestRow[]>([]);

  useEffect(() => {
    if (!user || !user.emailVerified) {
      setRequests([]);
      return;
    }
    const q = query(
      collection(db, 'subscriptionRequests'),
      where('studentUid', '==', user.uid),
      limit(10)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        setRequests(
          snap.docs.map((dc) => {
            const d = dc.data();
            return {
              id: dc.id,
              plan: (d.plan as PendingRequestRow['plan']) || 'monthly',
              amount: Number(d.amount ?? 0),
              currency: String(d.currency ?? pricing.currency),
              paymentReference: String(d.paymentReference ?? ''),
              status: (d.status as PendingRequestRow['status']) || 'pending',
              reviewNote: d.reviewNote ? String(d.reviewNote) : undefined,
            };
          })
        );
      },
      () => null
    );
    return () => unsub();
  }, [user, pricing.currency]);

  const plans: { id: 'daily' | 'weekly' | 'monthly'; label: string; duration: string; price: number }[] = [
    { id: 'daily', label: 'Daily Pass', duration: '24 Hours Access', price: pricing.dailyPrice },
    { id: 'weekly', label: 'Weekly Pass', duration: '7 Days Access', price: pricing.weeklyPrice },
    { id: 'monthly', label: 'Monthly Pass', duration: '30 Days Access', price: pricing.monthlyPrice },
  ];

  const chosen = plans.find((p) => p.id === selectedPlan) ?? plans[2];
  const pendingReq = requests.find((r) => r.status === 'pending');

  const submitPaymentRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      onSignIn();
      return;
    }
    setSubmitting(true);
    const id = `sub_${Date.now()}`;
    try {
      await setDoc(doc(db, 'subscriptionRequests', id), {
        studentUid: user.uid,
        studentName: (user.displayName || user.email?.split('@')[0] || 'Student').slice(0, 100),
        studentEmail: (user.email || '').slice(0, 200),
        plan: chosen.id,
        amount: chosen.price,
        currency: pricing.currency,
        paymentReference: paymentReference.trim().slice(0, 120),
        paymentMethod,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setPaymentReference('');
      showToast('Payment confirmation sent! Admin will verify and activate your access.');
      onClose();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `subscriptionRequests/${id}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      {/* Subscription Status Bar */}
      <section className="uc-surface rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 border uc-border">
        <div className="space-y-1">
          <div className="text-xs font-bold uppercase tracking-wider uc-gold-text inline-flex items-center gap-1.5">
            {hasAccess ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : pendingReq ? (
              <Clock className="w-4 h-4 text-amber-500" />
            ) : (
              <Lock className="w-3.5 h-3.5" />
            )}
            {activeSub && activeSub.status === 'active' && activeSub.expiresAtMs > Date.now()
              ? `Active ${activeSub.plan.toUpperCase()} Subscription`
              : !pricing.requireSubscription
              ? 'Open Access Enabled'
              : pendingReq
              ? 'Payment Verification Pending'
              : 'Subscription Required for Live Classes'}
          </div>
          <p className="text-xs uc-text-muted">
            {activeSub && activeSub.status === 'active' && activeSub.expiresAtMs > Date.now()
              ? `Your live Qur'an class access is active until ${new Date(activeSub.expiresAtMs).toLocaleDateString()}.`
              : !pricing.requireSubscription
              ? 'The administrator currently has free open access enabled. You can also support classes via a subscription plan.'
              : pendingReq
              ? `Submitted ${pendingReq.plan} plan (${pendingReq.currency} ${pendingReq.amount.toLocaleString()} · Ref: ${pendingReq.paymentReference}). Awaiting administrator approval.`
              : `Plans set by Admin: Daily ${pricing.currency} ${pricing.dailyPrice.toLocaleString()} · Weekly ${pricing.currency} ${pricing.weeklyPrice.toLocaleString()} · Monthly ${pricing.currency} ${pricing.monthlyPrice.toLocaleString()}.`}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpen}
          className={`px-5 py-2.5 rounded-xl text-xs font-bold inline-flex items-center gap-2 shrink-0 cursor-pointer transition-colors ${
            hasAccess && pricing.requireSubscription
              ? 'uc-surface-alt border uc-border'
              : 'bg-amber-400 hover:bg-amber-300 text-emerald-950'
          }`}
        >
          <CreditCard className="w-4 h-4" />
          {activeSub && activeSub.expiresAtMs > Date.now()
            ? 'Renew / Change Plan'
            : 'Subscribe & Pay for Class'}
        </button>
      </section>

      {/* Payment Modal */}
      {isOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
          role="dialog"
          aria-modal="true"
        >
          <div className="uc-surface rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl my-auto">
            <header className="flex items-center justify-between px-5 py-4 border-b uc-border">
              <div className="flex items-center gap-2">
                <CreditCard className="w-5 h-5 uc-gold-text" />
                <h2 className="text-base font-bold">Live Qur'an Class Subscription</h2>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg uc-surface-alt cursor-pointer"
                aria-label="Close subscription modal"
              >
                <X className="w-4 h-4" />
              </button>
            </header>

            <div className="p-5 space-y-5">
              {/* Plan Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {plans.map((p) => {
                  const active = selectedPlan === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPlan(p.id)}
                      className={`p-4 rounded-2xl text-left border-2 cursor-pointer transition-all space-y-1 ${
                        active
                          ? 'border-[#0B5D3B] bg-[#0B5D3B]/10'
                          : 'uc-surface-alt uc-border hover:border-[#0B5D3B]/40'
                      }`}
                    >
                      <div className="text-xs font-bold uppercase uc-gold-text">{p.label}</div>
                      <div className="text-xl font-extrabold font-mono-num">
                        {pricing.currency} {p.price.toLocaleString()}
                      </div>
                      <div className="text-[11px] uc-text-muted">{p.duration}</div>
                    </button>
                  );
                })}
              </div>

              {/* Admin-controlled payment instructions */}
              <div className="p-4 rounded-2xl uc-surface-alt border uc-border space-y-1.5">
                <div className="text-xs font-bold">Payment Instructions (Admin Verified)</div>
                <p className="text-xs uc-text-muted leading-relaxed whitespace-pre-line">
                  {pricing.paymentInstructions}
                </p>
              </div>

              {!user || !user.emailVerified ? (
                <div className="text-center space-y-3 py-2">
                  <p className="text-xs uc-text-muted">
                    Please sign in with a verified account to submit your payment confirmation and link the subscription to your profile.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onSignIn();
                    }}
                    className="px-5 py-2.5 rounded-xl uc-btn-primary text-xs font-semibold cursor-pointer"
                  >
                    Go to Sign In
                  </button>
                </div>
              ) : (
                <form onSubmit={submitPaymentRequest} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                        <option value="card_manual">Direct Deposit / Other</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold uc-text-muted mb-1">
                        Transaction / Receipt Reference
                      </label>
                      <input
                        required
                        minLength={2}
                        maxLength={120}
                        value={paymentReference}
                        onChange={(e) => setPaymentReference(e.target.value)}
                        placeholder="e.g., TRF-20261221-8842"
                        className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
                      />
                    </div>
                  </div>

                  <p className="text-[11px] uc-text-muted">
                    No automatic card charge occurs in-app. Enter your transfer reference after paying{' '}
                    <strong>
                      {pricing.currency} {chosen.price.toLocaleString()}
                    </strong>{' '}
                    so an Administrator can verify and activate your{' '}
                    <strong>{chosen.label}</strong>.
                  </p>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 rounded-xl uc-btn-primary text-sm font-semibold cursor-pointer disabled:opacity-50"
                  >
                    {submitting
                      ? 'Submitting...'
                      : `Submit ${chosen.label} Payment (${pricing.currency} ${chosen.price.toLocaleString()})`}
                  </button>
                </form>
              )}

              {requests.length > 0 && (
                <div className="pt-3 border-t uc-border space-y-2">
                  <div className="text-xs font-bold">Your Recent Payment Requests</div>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {requests.map((r) => (
                      <div
                        key={r.id}
                        className="p-2.5 rounded-xl uc-surface-alt text-[11px] flex items-center justify-between gap-2"
                      >
                        <div>
                          <strong className="uppercase">{r.plan}</strong> · {r.currency}{' '}
                          {r.amount.toLocaleString()} · Ref: {r.paymentReference}
                          {r.reviewNote && (
                            <span className="block uc-text-muted">Note: {r.reviewNote}</span>
                          )}
                        </div>
                        <span className="uppercase font-bold uc-gold-text shrink-0">{r.status}</span>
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
