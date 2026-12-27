import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Calendar,
  CalendarPlus,
  Camera,
  CheckCircle2,
  Clock,
  Globe,
  Headphones,
  Mic,
  MicOff,
  Radio,
  RefreshCw,
  ShieldCheck,
  SwitchCamera,
  UserCheck,
  Users,
  Video,
  VideoOff,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { useApp } from '../context/AppContext';
import { SURAHS } from '../data/quranMeta';
import { TEACHER_DIRECTORY, TeacherSlot } from '../data/expansionContent';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  ActiveSubscriptionInfo,
  StudentSubscriptionPanel,
  TeacherPricingConfig,
} from './StudentSubscriptionPanel';
import { TeacherWalletPanel } from './TeacherWalletPanel';
import {
  AppointmentRow,
  BookAppointmentModal,
  formatCurrency,
  StudentWalletCard,
  StudentWalletState,
} from './StudentBookingAndWallet';
import { TeacherAppointmentsPanel } from './TeacherAppointmentsPanel';
import { LiveSyncedQuranPanel } from './LiveSyncedQuranPanel';

const DEFAULT_PRICING: TeacherPricingConfig = {
  currency: 'NGN',
  dailyPrice: 500,
  weeklyPrice: 2500,
  monthlyPrice: 8000,
  hourlyTeacherRate: 2000,
  perMinuteRate: 20,
  teacherApprovalSlaHours: 24,
  paymentInstructions:
    'Contact the UMMAH CONNECT administrator for official account details, transfer your plan fee, and submit your payment reference here for activation.',
  requireSubscription: true,
};

type PortalRole = 'student' | 'teacher';

interface TeacherBookingRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  surahNumber: number;
  topic: string;
  preferredSlot: string;
  language: 'en' | 'ha' | 'ar';
  status: 'requested' | 'confirmed' | 'completed' | 'cancelled';
  notes?: string;
}

interface TeacherApplicationRecord {
  uid: string;
  fullName: string;
  email: string;
  specialty: string;
  languages: string[];
  qualifications: string;
  stateCity: string;
  status: 'pending' | 'approved' | 'rejected';
  reviewNote?: string;
}

interface LiveSessionRecord {
  id: string;
  hostUid: string;
  hostName: string;
  title: string;
  surahNumber: number;
  ayahNumber?: number;
  activeWordIndex?: number;
  mode: 'video' | 'audio';
  status: 'live' | 'ended';
  language: 'en' | 'ha' | 'ar';
}

const LOCAL_KEY = 'uc_teacher_bookings_v1';
const ROLE_KEY = 'uc_teacher_portal_role_v1';

const RTC_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

export function LiveTeacherView() {
  const { user, isAdmin, prefs, activeQuranSurah, setRoute, showToast } = useApp();

  // Role Selection Gate — strictly locked per user once chosen (Admins can still switch)
  const [role, setRole] = useState<PortalRole | null>(() => {
    try {
      const saved = localStorage.getItem(ROLE_KEY);
      return saved === 'student' || saved === 'teacher' ? saved : null;
    } catch {
      return null;
    }
  });
  const [roleCheckedCloud, setRoleCheckedCloud] = useState(false);

  // Sync locked role from Firestore portalRoles/{uid}
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setRoleCheckedCloud(true);
      return;
    }
    let cancelled = false;
    getDoc(doc(db, 'portalRoles', user.uid))
      .then((snap) => {
        if (cancelled) return;
        if (snap.exists()) {
          const r = snap.data().role;
          if (r === 'student' || r === 'teacher') {
            setRole(r);
            try {
              localStorage.setItem(ROLE_KEY, r);
            } catch {
              // ignore
            }
          }
        }
        setRoleCheckedCloud(true);
      })
      .catch(() => {
        if (!cancelled) setRoleCheckedCloud(true);
      });
    return () => {
      cancelled = true;
    };
  }, [user]);

  const chooseRole = async (nextRole: PortalRole) => {
    setRole(nextRole);
    try {
      localStorage.setItem(ROLE_KEY, nextRole);
    } catch {
      // ignore
    }
    if (user && user.emailVerified && !isAdmin) {
      try {
        const ref = doc(db, 'portalRoles', user.uid);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          await setDoc(ref, {
            uid: user.uid,
            role: nextRole,
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // ignore if already locked
      }
    }
  };

  // Teacher application state
  const [teacherApp, setTeacherApp] = useState<TeacherApplicationRecord | null>(null);
  const [appLoading, setAppLoading] = useState(false);
  const [appFormOpen, setAppFormOpen] = useState(false);
  const [appFullName, setAppFullName] = useState(user?.displayName || '');
  const [appSpecialty, setAppSpecialty] = useState("Hafs an Asim · Tajweed & Makharij");
  const [appStateCity, setAppStateCity] = useState(prefs.selectedTown ? `${prefs.selectedTown}, ${prefs.selectedState}` : 'Kano, Nigeria');
  const [appLanguages, setAppLanguages] = useState<string[]>(['ha', 'en', 'ar']);
  const [appQualifications, setAppQualifications] = useState('');
  const [appSubmitting, setAppSubmitting] = useState(false);

  // Live Sessions directory (real-time Firestore listener)
  const [liveSessions, setLiveSessions] = useState<LiveSessionRecord[]>([]);

  // Broadcaster (Approved Teacher / Admin) state
  const [broadcastMode, setBroadcastMode] = useState<'video' | 'audio'>('video');
  const [broadcastTitle, setBroadcastTitle] = useState("Live Tajweed & Surah Al-Fatihah Class");
  const [broadcastSurah, setBroadcastSurah] = useState<number>(activeQuranSurah || 1);
  const [broadcastAyah, setBroadcastAyah] = useState<number>(1);
  const [broadcastWordIdx, setBroadcastWordIdx] = useState<number>(-1);
  const [viewerRequests, setViewerRequests] = useState<
    Array<{ uid: string; name: string; requestedSurah?: number; requestedAyah?: number }>
  >([]);
  const [broadcastLang, setBroadcastLang] = useState<'en' | 'ha' | 'ar'>(prefs.language);
  const [isLive, setIsLive] = useState(false);
  const [activeHostSessionId, setActiveHostSessionId] = useState<string | null>(null);
  const [micMuted, setMicMuted] = useState(false);
  const [camOff, setCamOff] = useState(false);
  const [previewActive, setPreviewActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [liveViewerCount, setLiveViewerCount] = useState<number>(0);

  // Admin-controlled pricing, student subscription & auto-wallet state
  const [pricing, setPricing] = useState<TeacherPricingConfig>(DEFAULT_PRICING);
  const [activeSub, setActiveSub] = useState<ActiveSubscriptionInfo | null>(null);
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [studentWallet, setStudentWallet] = useState<StudentWalletState | null>(null);
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [depositModalOpen, setDepositModalOpen] = useState(false);
  const [studentAppointments, setStudentAppointments] = useState<AppointmentRow[]>([]);
  const [sessionMinutesOnline, setSessionMinutesOnline] = useState(0);
  const [sessionAmountDeducted, setSessionAmountDeducted] = useState(0);

  // Live broadcast duration tracking for Teacher Wallet claim autofill
  const broadcastStartRef = useRef<number | null>(null);
  const studioTopRef = useRef<HTMLDivElement | null>(null);
  const [lastSessionHours, setLastSessionHours] = useState<number | undefined>(undefined);
  const [lastSessionTitle, setLastSessionTitle] = useState<string | undefined>(undefined);

  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const hostPeerMapRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const hostCandidateSentRef = useRef<Map<string, number>>(new Map());
  const hostViewerIceAppliedRef = useRef<Map<string, Set<string>>>(new Map());
  const hostUnsubsRef = useRef<Array<() => void>>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const meterRafRef = useRef<number | null>(null);

  // Student Viewer WebRTC & live Qur'an sync state
  const [watchingSession, setWatchingSession] = useState<LiveSessionRecord | null>(null);
  const [joinPickerSession, setJoinPickerSession] = useState<LiveSessionRecord | null>(null);
  const [pickerSurah, setPickerSurah] = useState<number>(activeQuranSurah || 1);
  const [pickerAyah, setPickerAyah] = useState<number>(1);
  const [syncedSurah, setSyncedSurah] = useState<number>(activeQuranSurah || 1);
  const [syncedAyah, setSyncedAyah] = useState<number>(1);
  const [syncedWordIdx, setSyncedWordIdx] = useState<number>(-1);
  const [followTeacher, setFollowTeacher] = useState<boolean>(true);
  const followTeacherRef = useRef<boolean>(true);
  const lastTeacherPosRef = useRef<{ surah: number; ayah: number; wordIdx: number; key: string } | null>(null);
  const sessionSyncUnsubRef = useRef<(() => void) | null>(null);
  const [viewerStatus, setViewerStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
  const [viewerError, setViewerError] = useState<string | null>(null);
  const [viewerMuted, setViewerMuted] = useState(false);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const viewerPcRef = useRef<RTCPeerConnection | null>(null);
  const viewerUnsubRef = useRef<(() => void) | null>(null);
  const viewerIceAppliedRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    followTeacherRef.current = followTeacher;
  }, [followTeacher]);

  // Assessment directory bookings state
  const [selectedTeacher, setSelectedTeacher] = useState<TeacherSlot | null>(TEACHER_DIRECTORY[0]);
  const [surahNumber, setSurahNumber] = useState<number>(activeQuranSurah || 1);
  const [topic, setTopic] = useState('Recitation & Tajweed Assessment');
  const [preferredSlot, setPreferredSlot] = useState(TEACHER_DIRECTORY[0].availableSlots[0]);
  const [language, setLanguage] = useState<'en' | 'ha' | 'ar'>(prefs.language);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookings, setBookings] = useState<TeacherBookingRecord[]>(() => {
    try {
      const saved = localStorage.getItem(LOCAL_KEY);
      return saved ? (JSON.parse(saved) as TeacherBookingRecord[]) : [];
    } catch {
      return [];
    }
  });

  // Load user's Teacher Application status in real time
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setTeacherApp(null);
      return;
    }
    if (user.displayName && !appFullName) {
      setAppFullName(user.displayName);
    }
    setAppLoading(true);
    const unsub = onSnapshot(
      doc(db, 'teacherApplications', user.uid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setTeacherApp({
            uid: snap.id,
            fullName: String(d.fullName ?? ''),
            email: String(d.email ?? ''),
            specialty: String(d.specialty ?? ''),
            languages: Array.isArray(d.languages) ? d.languages.map((x) => String(x)) : [],
            qualifications: String(d.qualifications ?? ''),
            stateCity: String(d.stateCity ?? ''),
            status: (d.status as TeacherApplicationRecord['status']) || 'pending',
            reviewNote: d.reviewNote ? String(d.reviewNote) : undefined,
          });
        } else {
          setTeacherApp(null);
        }
        setAppLoading(false);
      },
      () => {
        setAppLoading(false);
      }
    );
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // Real-time list of active live sessions
  useEffect(() => {
    const q = query(
      collection(db, 'liveSessions'),
      where('status', '==', 'live'),
      limit(20)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: LiveSessionRecord[] = snap.docs.map((dc) => {
          const d = dc.data();
          return {
            id: dc.id,
            hostUid: String(d.hostUid ?? ''),
            hostName: String(d.hostName ?? 'Approved Teacher'),
            title: String(d.title ?? 'Live Qur\'an Class'),
            surahNumber: Number(d.surahNumber ?? 1),
            ayahNumber: Number(d.ayahNumber ?? 1),
            activeWordIndex: typeof d.activeWordIndex === 'number' ? d.activeWordIndex : -1,
            mode: d.mode === 'audio' ? 'audio' : 'video',
            status: d.status === 'ended' ? 'ended' : 'live',
            language: (d.language as 'en' | 'ha' | 'ar') || 'en',
          };
        });
        setLiveSessions(list);
      },
      () => {
        // ignore transient offline error
      }
    );
    return () => unsub();
  }, []);

  // Load admin-configured pricing & teacher hourly rate
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'appConfig', 'teacherPricing'),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setPricing({
            currency: String(d.currency ?? 'NGN'),
            dailyPrice: Number(d.dailyPrice ?? 500),
            weeklyPrice: Number(d.weeklyPrice ?? 2500),
            monthlyPrice: Number(d.monthlyPrice ?? 8000),
            hourlyTeacherRate: Number(d.hourlyTeacherRate ?? 2000),
            perMinuteRate: Number(d.perMinuteRate ?? 20),
            teacherApprovalSlaHours: Number(d.teacherApprovalSlaHours ?? 24),
            paymentInstructions: String(d.paymentInstructions ?? DEFAULT_PRICING.paymentInstructions),
            requireSubscription: Boolean(d.requireSubscription ?? true),
          });
        }
      },
      () => null
    );
    return () => unsub();
  }, []);

  // Load current student's active subscription
  useEffect(() => {
    if (!user || !user.emailVerified) {
      setActiveSub(null);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'studentSubscriptions', user.uid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          const exp = d.expiresAt?.toMillis ? d.expiresAt.toMillis() : 0;
          setActiveSub({
            plan: (d.plan as ActiveSubscriptionInfo['plan']) || 'monthly',
            status: (d.status as ActiveSubscriptionInfo['status']) || 'expired',
            expiresAtMs: exp,
            amountPaid: Number(d.amountPaid ?? 0),
            currency: String(d.currency ?? 'NGN'),
          });
        } else {
          setActiveSub(null);
        }
      },
      () => null
    );
    return () => unsub();
  }, [user]);

  // Listen to student's auto-created wallet in real time
  useEffect(() => {
    if (!user || !user.emailVerified || role !== 'student') {
      setStudentWallet(null);
      return;
    }
    const unsub = onSnapshot(
      doc(db, 'studentWallets', user.uid),
      (snap) => {
        if (snap.exists()) {
          const d = snap.data();
          setStudentWallet({
            uid: snap.id,
            fullName: String(d.fullName ?? ''),
            balance: Number(d.balance ?? 0),
            currency: String(d.currency ?? pricing.currency),
            totalDeposited: Number(d.totalDeposited ?? 0),
            totalSpent: Number(d.totalSpent ?? 0),
          });
        } else {
          setStudentWallet(null);
        }
      },
      () => null
    );
    return () => unsub();
  }, [user, role, pricing.currency]);

  // Listen to student's requested appointments
  useEffect(() => {
    if (!user || !user.emailVerified || role !== 'student') {
      setStudentAppointments([]);
      return;
    }
    const q = query(
      collection(db, 'appointments'),
      where('studentUid', '==', user.uid),
      limit(25)
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: AppointmentRow[] = snap.docs.map((dc) => {
          const d = dc.data();
          return {
            id: dc.id,
            studentUid: String(d.studentUid ?? ''),
            studentName: String(d.studentName ?? ''),
            scheduledLabel: String(d.scheduledLabel ?? ''),
            durationMinutes: Number(d.durationMinutes) === 60 ? 60 : 30,
            plan: (d.plan as AppointmentRow['plan']) || 'wallet_per_minute',
            topic: String(d.topic ?? ''),
            surahNumber: Number(d.surahNumber ?? 1),
            status: (d.status as AppointmentRow['status']) || 'open',
            assignedTeacherUid: d.assignedTeacherUid ? String(d.assignedTeacherUid) : undefined,
            assignedTeacherName: d.assignedTeacherName ? String(d.assignedTeacherName) : undefined,
            totalMinutesOnline: Number(d.totalMinutesOnline ?? 0),
            amountDeducted: Number(d.amountDeducted ?? 0),
            currency: String(d.currency ?? pricing.currency),
            createdAtMs: d.createdAt?.toMillis ? d.createdAt.toMillis() : Date.now(),
          };
        });
        list.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setStudentAppointments(list);
      },
      () => null
    );
    return () => unsub();
  }, [user, role, pricing.currency]);

  // Load saved assessment bookings
  useEffect(() => {
    if (!user || !user.emailVerified) return;
    getDocs(query(collection(db, 'users', user.uid, 'teacherBookings'), orderBy('createdAt', 'desc'), limit(25)))
      .then((snap) => {
        const list: TeacherBookingRecord[] = snap.docs.map((dc) => {
          const d = dc.data();
          return {
            id: dc.id,
            teacherId: String(d.teacherId ?? ''),
            teacherName: String(d.teacherName ?? ''),
            surahNumber: Number(d.surahNumber ?? 1),
            topic: String(d.topic ?? ''),
            preferredSlot: String(d.preferredSlot ?? ''),
            language: (d.language as 'en' | 'ha' | 'ar') || 'en',
            status: (d.status as TeacherBookingRecord['status']) || 'requested',
            notes: d.notes ? String(d.notes) : undefined,
          };
        });
        setBookings(list);
        try {
          localStorage.setItem(LOCAL_KEY, JSON.stringify(list));
        } catch {
          // ignore
        }
      })
      .catch(() => null);
  }, [user]);

  // Attach local stream to preview video element whenever ready (live OR camera test preview)
  useEffect(() => {
    if (localVideoRef.current && localStreamRef.current && broadcastMode === 'video') {
      localVideoRef.current.srcObject = localStreamRef.current;
      localVideoRef.current.play().catch(() => null);
    }
  }, [isLive, previewActive, broadcastMode]);

  const stopAudioMeter = useCallback(() => {
    if (meterRafRef.current !== null) {
      cancelAnimationFrame(meterRafRef.current);
      meterRafRef.current = null;
    }
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => null);
      audioCtxRef.current = null;
    }
    setAudioLevel(0);
  }, []);

  const startAudioMeter = useCallback(
    (stream: MediaStream) => {
      stopAudioMeter();
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const source = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 256;
        source.connect(analyser);
        audioCtxRef.current = ctx;

        const buffer = new Uint8Array(analyser.frequencyBinCount);
        const tick = () => {
          analyser.getByteFrequencyData(buffer);
          let sum = 0;
          for (let i = 0; i < buffer.length; i++) sum += buffer[i];
          const avg = sum / buffer.length;
          setAudioLevel(Math.min(100, Math.round((avg / 140) * 100)));
          meterRafRef.current = requestAnimationFrame(tick);
        };
        tick();
      } catch {
        // ignore audio meter issues
      }
    },
    [stopAudioMeter]
  );

  // Stop host broadcast cleanly
  const stopBroadcast = useCallback(async () => {
    hostUnsubsRef.current.forEach((fn) => fn());
    hostUnsubsRef.current = [];
    hostPeerMapRef.current.forEach((pc) => pc.close());
    hostPeerMapRef.current.clear();
    hostCandidateSentRef.current.clear();
    hostViewerIceAppliedRef.current.clear();

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current) {
      localVideoRef.current.srcObject = null;
    }
    stopAudioMeter();

    const sessId = activeHostSessionId;
    if (broadcastStartRef.current) {
      const elapsedHrs = Math.max(0.1, (Date.now() - broadcastStartRef.current) / 3600000);
      setLastSessionHours(Math.round(elapsedHrs * 100) / 100);
      setLastSessionTitle(broadcastTitle);
      broadcastStartRef.current = null;
    }
    setIsLive(false);
    setPreviewActive(false);
    setActiveHostSessionId(null);
    setLiveViewerCount(0);
    setViewerRequests([]);
    setBroadcastWordIdx(-1);

    if (sessId && user) {
      try {
        await updateDoc(doc(db, 'liveSessions', sessId), {
          status: 'ended',
          updatedAt: serverTimestamp(),
        });
      } catch {
        // ignore if already ended
      }
      showToast('Live broadcast ended — session hours ready in your Teacher Wallet below');
    }
  }, [activeHostSessionId, broadcastTitle, showToast, stopAudioMeter, user]);

  // Leave student stream cleanly
  const leaveLiveStream = useCallback(async () => {
    if (viewerUnsubRef.current) {
      viewerUnsubRef.current();
      viewerUnsubRef.current = null;
    }
    if (sessionSyncUnsubRef.current) {
      sessionSyncUnsubRef.current();
      sessionSyncUnsubRef.current = null;
    }
    lastTeacherPosRef.current = null;
    if (viewerPcRef.current) {
      viewerPcRef.current.close();
      viewerPcRef.current = null;
    }
    viewerIceAppliedRef.current.clear();
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    if (remoteAudioRef.current) remoteAudioRef.current.srcObject = null;

    if (watchingSession && user && user.emailVerified) {
      try {
        await deleteDoc(doc(db, 'liveSessions', watchingSession.id, 'viewers', user.uid));
      } catch {
        // ignore
      }
    }
    setWatchingSession(null);
    setViewerStatus('idle');
    setViewerError(null);
    setSyncedWordIdx(-1);
    setSessionMinutesOnline(0);
    setSessionAmountDeducted(0);
  }, [user, watchingSession]);

  // Automatic per-minute deduction from student's wallet while actively connected to a live class
  useEffect(() => {
    if (
      !watchingSession ||
      viewerStatus !== 'connected' ||
      !user ||
      !user.emailVerified ||
      isAdmin ||
      role !== 'student'
    ) {
      return;
    }
    const perMinRate = pricing.perMinuteRate ?? 0;
    const hasActiveSubPlan = Boolean(
      activeSub && activeSub.status === 'active' && activeSub.expiresAtMs > Date.now()
    );
    if (perMinRate <= 0 || hasActiveSubPlan) return;

    const timer = window.setInterval(async () => {
      const wRef = doc(db, 'studentWallets', user.uid);
      try {
        let exhausted = false;
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(wRef);
          if (!snap.exists()) {
            exhausted = true;
            return;
          }
          const wd = snap.data();
          const currentBal = Number(wd.balance ?? 0);
          if (currentBal < perMinRate) {
            exhausted = true;
            return;
          }
          tx.update(wRef, {
            balance: Math.round((currentBal - perMinRate) * 100) / 100,
            totalSpent: Math.round((Number(wd.totalSpent ?? 0) + perMinRate) * 100) / 100,
            updatedAt: serverTimestamp(),
          });
        });

        if (exhausted) {
          showToast('Wallet balance finished — please deposit funds to continue your live class.');
          setDepositModalOpen(true);
          leaveLiveStream();
          return;
        }
        setSessionMinutesOnline((m) => m + 1);
        setSessionAmountDeducted((amt) => Math.round((amt + perMinRate) * 100) / 100);
      } catch {
        // ignore transient network error
      }
    }, 60000);

    return () => window.clearInterval(timer);
  }, [watchingSession, viewerStatus, user, isAdmin, role, pricing.perMinuteRate, activeSub, showToast, leaveLiveStream]);

  // Clean up on unmount
  useEffect(() => {
    return () => {
      hostUnsubsRef.current.forEach((fn) => fn());
      hostPeerMapRef.current.forEach((pc) => pc.close());
      if (localStreamRef.current) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      stopAudioMeter();
      if (viewerUnsubRef.current) viewerUnsubRef.current();
      if (sessionSyncUnsubRef.current) sessionSyncUnsubRef.current();
      if (viewerPcRef.current) viewerPcRef.current.close();
    };
  }, [stopAudioMeter]);

  // Submit / Resubmit Teacher Application
  const submitTeacherApplication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !user.emailVerified) {
      showToast('Sign in with a verified email to apply as a teacher.');
      return;
    }
    setAppSubmitting(true);
    const ref = doc(db, 'teacherApplications', user.uid);
    const baseData = {
      fullName: appFullName.trim().slice(0, 100) || user.displayName || 'Teacher Applicant',
      email: (user.email || '').slice(0, 200),
      specialty: appSpecialty.trim().slice(0, 120) || 'Qur\'an & Tajweed',
      languages: (appLanguages.length > 0 ? appLanguages : ['en']).slice(0, 5),
      qualifications: appQualifications.trim().slice(0, 1000),
      stateCity: appStateCity.trim().slice(0, 100) || 'Nigeria',
      status: 'pending',
      updatedAt: serverTimestamp(),
    };
    try {
      if (teacherApp) {
        await updateDoc(ref, baseData);
      } else {
        await setDoc(ref, {
          uid: user.uid,
          ...baseData,
          createdAt: serverTimestamp(),
        });
      }
      setAppFormOpen(false);
      showToast('Application submitted for Administrator approval');
    } catch (err) {
      handleFirestoreError(
        err,
        teacherApp ? OperationType.UPDATE : OperationType.CREATE,
        `teacherApplications/${user.uid}`
      );
    } finally {
      setAppSubmitting(false);
    }
  };

  const enableCameraPreview = useCallback(
    async (modeOverride?: 'user' | 'environment') => {
      const targetFacing = modeOverride ?? facingMode;
      setMediaError(null);
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setMediaError('Camera API is not available in this browser context. Use HTTPS or a modern browser.');
        return;
      }
      try {
        if (localStreamRef.current) {
          localStreamRef.current.getTracks().forEach((t) => t.stop());
        }
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true },
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: targetFacing },
        });
        localStreamRef.current = stream;
        setFacingMode(targetFacing);
        setMicMuted(false);
        setCamOff(false);
        setPreviewActive(true);
        startAudioMeter(stream);
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
          localVideoRef.current.play().catch(() => null);
        }
        showToast('Camera preview enabled — you are ready to go live!');
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unable to access camera.';
        setMediaError(
          msg.includes('NotAllowedError') || msg.includes('denied') || msg.includes('Permission')
            ? 'Camera permission denied. Click the lock/camera icon in your browser address bar, set Camera & Microphone to Allow, then tap Allow Camera again.'
            : msg
        );
      }
    },
    [facingMode, showToast, startAudioMeter]
  );

  const stopCameraPreview = useCallback(() => {
    if (localStreamRef.current && !isLive) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    if (localVideoRef.current && !isLive) {
      localVideoRef.current.srcObject = null;
    }
    if (!isLive) {
      stopAudioMeter();
      setPreviewActive(false);
    }
  }, [isLive, stopAudioMeter]);

  const switchCameraFacing = async () => {
    const nextFacing: 'user' | 'environment' = facingMode === 'user' ? 'environment' : 'user';
    if (broadcastMode !== 'video') return;
    if (!isLive) {
      await enableCameraPreview(nextFacing);
      return;
    }
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: nextFacing },
        audio: false,
      });
      const newTrack = newStream.getVideoTracks()[0];
      if (!newTrack) return;
      const oldTrack = localStreamRef.current?.getVideoTracks()[0];
      if (oldTrack && localStreamRef.current) {
        localStreamRef.current.removeTrack(oldTrack);
        oldTrack.stop();
      }
      localStreamRef.current?.addTrack(newTrack);
      hostPeerMapRef.current.forEach((pc) => {
        const sender = pc.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) sender.replaceTrack(newTrack).catch(() => null);
      });
      if (localVideoRef.current && localStreamRef.current) {
        localVideoRef.current.srcObject = localStreamRef.current;
      }
      setFacingMode(nextFacing);
      setCamOff(false);
      showToast(`Switched to ${nextFacing === 'user' ? 'front' : 'rear'} camera`);
    } catch {
      showToast('Could not switch camera on this device.');
    }
  };

  // Start Live Broadcast (Approved Teacher / Admin)
  const startBroadcast = async () => {
    if (!user || !user.emailVerified || (!isAdmin && teacherApp?.status !== 'approved')) {
      showToast('Only admin-approved teachers can start a live broadcast.');
      return;
    }
    setMediaError(null);
    try {
      let stream = localStreamRef.current;
      const needsVideo = broadcastMode === 'video';
      const hasVideoTrack = Boolean(stream && stream.getVideoTracks().length > 0 && stream.getVideoTracks()[0].readyState === 'live');
      const hasAudioTrack = Boolean(stream && stream.getAudioTracks().length > 0 && stream.getAudioTracks()[0].readyState === 'live');

      if (!stream || !hasAudioTrack || (needsVideo && !hasVideoTrack)) {
        if (stream) stream.getTracks().forEach((t) => t.stop());
        const constraints: MediaStreamConstraints = {
          audio: { echoCancellation: true, noiseSuppression: true },
          video: needsVideo ? { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode } : false,
        };
        stream = await navigator.mediaDevices.getUserMedia(constraints);
        localStreamRef.current = stream;
      }

      setMicMuted(false);
      setCamOff(false);
      setPreviewActive(false);
      startAudioMeter(stream);
      if (localVideoRef.current && needsVideo) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.play().catch(() => null);
      }

      const sessionId = `live_${Date.now()}`;
      await setDoc(doc(db, 'liveSessions', sessionId), {
        hostUid: user.uid,
        hostName: (teacherApp?.fullName || user.displayName || 'Approved Teacher').slice(0, 100),
        title: broadcastTitle.trim().slice(0, 140) || 'Live Qur\'an Session',
        surahNumber: broadcastSurah,
        ayahNumber: broadcastAyah,
        activeWordIndex: broadcastWordIdx,
        mode: broadcastMode,
        status: 'live',
        language: broadcastLang,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      broadcastStartRef.current = Date.now();
      setActiveHostSessionId(sessionId);
      setIsLive(true);
      showToast(`Live ${broadcastMode} broadcast started!`);

      // Listen for joining students & run real WebRTC offer/answer signaling
      const viewersCol = collection(db, 'liveSessions', sessionId, 'viewers');
      const unsub = onSnapshot(viewersCol, (snap) => {
        const activeDocs = snap.docs.filter((d) => d.data().status !== 'left');
        setLiveViewerCount(activeDocs.length);
        setViewerRequests(
          activeDocs.map((d) => {
            const vd = d.data();
            return {
              uid: d.id,
              name: String(vd.viewerName ?? 'Student'),
              requestedSurah:
                typeof vd.requestedSurah === 'number' ? vd.requestedSurah : undefined,
              requestedAyah:
                typeof vd.requestedAyah === 'number' ? vd.requestedAyah : undefined,
            };
          })
        );

        snap.docs.forEach(async (vDoc) => {
          const vid = vDoc.id;
          const vData = vDoc.data();
          const status = String(vData.status ?? 'joining');

          if (status === 'left') {
            const oldPc = hostPeerMapRef.current.get(vid);
            if (oldPc) {
              oldPc.close();
              hostPeerMapRef.current.delete(vid);
            }
            return;
          }

          let pc = hostPeerMapRef.current.get(vid);
          if (!pc && !vData.offer && localStreamRef.current) {
            pc = new RTCPeerConnection(RTC_CONFIG);
            hostPeerMapRef.current.set(vid, pc);
            hostCandidateSentRef.current.set(vid, 0);
            hostViewerIceAppliedRef.current.set(vid, new Set());

            localStreamRef.current.getTracks().forEach((track) => {
              pc!.addTrack(track, localStreamRef.current!);
            });

            pc.onicecandidate = async (ev) => {
              if (!ev.candidate) return;
              const sent = hostCandidateSentRef.current.get(vid) ?? 0;
              if (sent >= 55) return;
              hostCandidateSentRef.current.set(vid, sent + 1);
              try {
                await updateDoc(doc(db, 'liveSessions', sessionId, 'viewers', vid), {
                  hostCandidates: arrayUnion(JSON.stringify(ev.candidate.toJSON())),
                  updatedAt: serverTimestamp(),
                });
              } catch {
                // ignore if viewer left
              }
            };

            try {
              const offer = await pc.createOffer();
              await pc.setLocalDescription(offer);
              await updateDoc(doc(db, 'liveSessions', sessionId, 'viewers', vid), {
                offer: JSON.stringify(offer),
                updatedAt: serverTimestamp(),
              });
            } catch (err) {
              console.warn('WebRTC offer error:', err);
            }
          }

          // Apply student answer once received
          if (pc && vData.answer && !pc.remoteDescription) {
            try {
              const parsed = JSON.parse(String(vData.answer)) as RTCSessionDescriptionInit;
              await pc.setRemoteDescription(new RTCSessionDescription(parsed));
            } catch (err) {
              console.warn('Error setting answer:', err);
            }
          }

          // Apply student ICE candidates
          if (pc && pc.remoteDescription && Array.isArray(vData.viewerCandidates)) {
            const applied = hostViewerIceAppliedRef.current.get(vid) ?? new Set<string>();
            for (const raw of vData.viewerCandidates as string[]) {
              if (applied.has(raw)) continue;
              applied.add(raw);
              try {
                const cand = JSON.parse(raw) as RTCIceCandidateInit;
                await pc.addIceCandidate(new RTCIceCandidate(cand));
              } catch {
                // ignore stale candidate
              }
            }
            hostViewerIceAppliedRef.current.set(vid, applied);
          }
        });
      });

      hostUnsubsRef.current.push(unsub);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to access camera/microphone.';
      setMediaError(
        msg.includes('NotAllowedError') || msg.includes('denied')
          ? 'Camera/microphone permission was denied. Please allow access in your browser settings and try again.'
          : msg
      );
    }
  };

  const toggleMic = () => {
    const stream = localStreamRef.current;
    if (!stream) return;
    const next = !micMuted;
    stream.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setMicMuted(next);
  };

  const toggleCam = () => {
    const stream = localStreamRef.current;
    if (!stream || broadcastMode !== 'video') return;
    const next = !camOff;
    stream.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    setCamOff(next);
  };

  const hasActiveSubscription = Boolean(
    activeSub && activeSub.status === 'active' && activeSub.expiresAtMs > Date.now()
  );
  const perMinuteFee = pricing.perMinuteRate ?? 20;
  const hasWalletBalanceForMinute = Boolean(studentWallet && studentWallet.balance >= perMinuteFee);
  const hasStudentAccess =
    isAdmin || !pricing.requireSubscription || hasActiveSubscription || hasWalletBalanceForMinute;

  const handleTeacherQuranSync = useCallback(
    async (nextSurah: number, nextAyah: number, nextWordIdx: number) => {
      setBroadcastSurah(nextSurah);
      setBroadcastAyah(nextAyah);
      setBroadcastWordIdx(nextWordIdx);
      if (isLive && activeHostSessionId) {
        try {
          await updateDoc(doc(db, 'liveSessions', activeHostSessionId), {
            surahNumber: nextSurah,
            ayahNumber: nextAyah,
            activeWordIndex: nextWordIdx,
            updatedAt: serverTimestamp(),
          });
        } catch {
          // ignore transient offline error
        }
      }
    },
    [isLive, activeHostSessionId]
  );

  // Open Chapter & Verse picker modal when a student selects Start Class
  const openJoinPicker = (session: LiveSessionRecord) => {
    if (!user || !user.emailVerified) {
      showToast('Please sign in with a verified email to join live WebRTC streams.');
      return;
    }
    if (!hasStudentAccess) {
      setDepositModalOpen(true);
      showToast('Deposit to your Student Wallet or activate a subscription plan to join live classes.');
      return;
    }
    setPickerSurah(session.surahNumber || activeQuranSurah || 1);
    setPickerAyah(session.ayahNumber || 1);
    setJoinPickerSession(session);
  };

  // Join a live broadcast as Student viewer with chosen starting chapter & verse
  const joinLiveStream = async (
    session: LiveSessionRecord,
    requestedSurah?: number,
    requestedAyah?: number
  ) => {
    if (!user || !user.emailVerified) {
      showToast('Please sign in with a verified email to join live WebRTC streams.');
      return;
    }
    if (!hasStudentAccess) {
      setDepositModalOpen(true);
      showToast('Deposit to your Student Wallet or activate a subscription plan to join live classes.');
      return;
    }
    const initSurah = requestedSurah ?? session.surahNumber ?? 1;
    const initAyah = requestedAyah ?? session.ayahNumber ?? 1;

    await leaveLiveStream();
    setWatchingSession(session);
    setSyncedSurah(initSurah);
    setSyncedAyah(initAyah);
    setSyncedWordIdx(session.activeWordIndex ?? -1);
    setFollowTeacher(true);
    followTeacherRef.current = true;
    setViewerStatus('connecting');
    setViewerError(null);

    const viewerDocRef = doc(db, 'liveSessions', session.id, 'viewers', user.uid);
    const pc = new RTCPeerConnection(RTC_CONFIG);
    viewerPcRef.current = pc;
    viewerIceAppliedRef.current = new Set();

    let sentCandidates = 0;

    pc.ontrack = (ev) => {
      const remoteStream = ev.streams[0];
      if (!remoteStream) return;
      if (session.mode === 'video' && remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = remoteStream;
      } else if (remoteAudioRef.current) {
        remoteAudioRef.current.srcObject = remoteStream;
      }
      setViewerStatus('connected');
    };

    pc.oniceconnectionstatechange = () => {
      if (pc.iceConnectionState === 'connected' || pc.iceConnectionState === 'completed') {
        setViewerStatus('connected');
      } else if (pc.iceConnectionState === 'failed') {
        setViewerStatus('error');
        setViewerError(
          'Direct peer-to-peer connection failed across your network firewall/NAT. Try another Wi-Fi/mobile network or retry.'
        );
      }
    };

    pc.onicecandidate = async (ev) => {
      if (!ev.candidate || sentCandidates >= 55) return;
      sentCandidates += 1;
      try {
        await updateDoc(viewerDocRef, {
          viewerCandidates: arrayUnion(JSON.stringify(ev.candidate.toJSON())),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // ignore
      }
    };

    try {
      await setDoc(viewerDocRef, {
        viewerUid: user.uid,
        viewerName: (user.displayName || user.email?.split('@')[0] || 'Student').slice(0, 100),
        requestedSurah: initSurah,
        requestedAyah: initAyah,
        status: 'joining',
        hostCandidates: [],
        viewerCandidates: [],
        updatedAt: serverTimestamp(),
      });

      // Real-time exact Surah, Ayah & highlighted word sync from the live teacher
      let seenFirstSnap = false;
      const syncUnsub = onSnapshot(
        doc(db, 'liveSessions', session.id),
        (sessSnap) => {
          if (!sessSnap.exists()) return;
          const sd = sessSnap.data();
          const rSurah = Number(sd.surahNumber ?? 1);
          const rAyah = Number(sd.ayahNumber ?? 1);
          const rWord = typeof sd.activeWordIndex === 'number' ? sd.activeWordIndex : -1;
          const key = `${rSurah}:${rAyah}:${rWord}`;
          const prevKey = lastTeacherPosRef.current?.key;
          lastTeacherPosRef.current = { surah: rSurah, ayah: rAyah, wordIdx: rWord, key };

          // Keep the student's chosen starting verse on screen initially until the teacher moves
          // (or immediately sync if they picked the teacher's exact verse).
          if (!seenFirstSnap) {
            seenFirstSnap = true;
            if (rSurah === initSurah && rAyah === initAyah) {
              setSyncedWordIdx(rWord);
            }
            return;
          }
          if (key !== prevKey && followTeacherRef.current) {
            setSyncedSurah(rSurah);
            setSyncedAyah(rAyah);
            setSyncedWordIdx(rWord);
          }
        },
        () => null
      );
      sessionSyncUnsubRef.current = syncUnsub;

      const unsub = onSnapshot(viewerDocRef, async (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();

        if (d.offer && !pc.remoteDescription) {
          try {
            const offer = JSON.parse(String(d.offer)) as RTCSessionDescriptionInit;
            await pc.setRemoteDescription(new RTCSessionDescription(offer));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            await updateDoc(viewerDocRef, {
              answer: JSON.stringify(answer),
              status: 'connected',
              updatedAt: serverTimestamp(),
            });
          } catch (err) {
            setViewerStatus('error');
            setViewerError(err instanceof Error ? err.message : 'Unable to establish stream answer.');
          }
        }

        if (pc.remoteDescription && Array.isArray(d.hostCandidates)) {
          for (const raw of d.hostCandidates as string[]) {
            if (viewerIceAppliedRef.current.has(raw)) continue;
            viewerIceAppliedRef.current.add(raw);
            try {
              const cand = JSON.parse(raw) as RTCIceCandidateInit;
              await pc.addIceCandidate(new RTCIceCandidate(cand));
            } catch {
              // ignore stale
            }
          }
        }
      });
      viewerUnsubRef.current = unsub;
    } catch (err) {
      setViewerStatus('error');
      setViewerError(err instanceof Error ? err.message : 'Could not join broadcast.');
    }
  };

  // Assessment Booking handlers
  const handleBook = async () => {
    if (!selectedTeacher) return;
    if (!hasStudentAccess) {
      setSubModalOpen(true);
      showToast('Subscribe to a Daily, Weekly, or Monthly plan to request live teacher assessments.');
      return;
    }
    setSubmitting(true);
    const id = `tb_${Date.now()}`;
    const record: TeacherBookingRecord = {
      id,
      teacherId: selectedTeacher.id,
      teacherName: selectedTeacher.name,
      surahNumber,
      topic: topic.trim().slice(0, 120) || 'Recitation Assessment',
      preferredSlot: preferredSlot.slice(0, 80),
      language,
      status: 'requested',
      notes: notes.trim().slice(0, 500),
    };

    try {
      if (user && user.emailVerified) {
        await setDoc(doc(db, 'users', user.uid, 'teacherBookings', id), {
          teacherId: record.teacherId,
          teacherName: record.teacherName.slice(0, 120),
          surahNumber: record.surahNumber,
          topic: record.topic,
          preferredSlot: record.preferredSlot,
          language: record.language,
          status: 'requested',
          notes: record.notes ?? '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setBookings((prev) => {
        const next = [record, ...prev];
        try {
          localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      setNotes('');
      showToast(user?.emailVerified ? 'Assessment request saved to your account' : 'Request saved locally (verify email to sync)');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, user ? `users/${user.uid}/teacherBookings/${id}` : null);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (b: TeacherBookingRecord) => {
    if (b.status === 'completed' || b.status === 'cancelled') return;
    try {
      if (user && user.emailVerified) {
        await updateDoc(doc(db, 'users', user.uid, 'teacherBookings', b.id), {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
      }
      setBookings((prev) => {
        const next = prev.map((x) => (x.id === b.id ? { ...x, status: 'cancelled' as const } : x));
        try {
          localStorage.setItem(LOCAL_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      showToast('Assessment request cancelled');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, user ? `users/${user.uid}/teacherBookings/${b.id}` : null);
    }
  };

  const cancelStudentAppointment = async (aptId: string) => {
    try {
      await updateDoc(doc(db, 'appointments', aptId), {
        status: 'cancelled',
        updatedAt: serverTimestamp(),
      });
      showToast('Appointment cancelled');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `appointments/${aptId}`);
    }
  };

  const canBroadcast = isAdmin || teacherApp?.status === 'approved';

  // ---- ROLE SELECTION GATE ----
  if (!roleCheckedCloud) {
    return (
      <div className="uc-surface rounded-2xl p-10 text-center text-sm uc-text-muted max-w-xl mx-auto">
        Loading your Live Qur'an Teacher portal...
      </div>
    );
  }
  if (!role) {
    return (
      <div className="space-y-6 pb-10 max-w-4xl mx-auto">
        <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-10 text-center relative overflow-hidden">
          <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
          <div className="relative z-10 space-y-2 max-w-2xl mx-auto">
            <div className="text-xs text-amber-200 font-semibold uppercase tracking-wider">
              Live Qur'an Teacher · Video & Audio Streaming
            </div>
            <h1 className="text-2xl md:text-3xl font-bold">Choose Your Role to Continue</h1>
            <p className="text-sm text-emerald-50/90">
              Select whether you are joining as a Student to watch live Qur'an classes and book assessments, or applying as a Teacher to broadcast live video & audio sessions (requires Administrator approval).
            </p>
          </div>
        </section>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <button
            type="button"
            onClick={() => chooseRole('student')}
            className="uc-surface rounded-3xl p-7 text-left border-2 border-transparent hover:border-[#0B5D3B] transition-all space-y-4 cursor-pointer"
          >
            <div className="w-12 h-12 rounded-2xl bg-[#0B5D3B]/15 text-[#0B5D3B] dark:text-emerald-400 flex items-center justify-center">
              <Headphones className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Join as Student</h2>
              <p className="text-sm uc-text-muted mt-1 leading-relaxed">
                Watch live video broadcasts, listen to live Qur'an audio streams from approved teachers, and request one-on-one Tajweed assessments.
              </p>
            </div>
            <div className="text-xs font-bold uc-gold-text">Enter Student Portal →</div>
          </button>

          <button
            type="button"
            onClick={() => chooseRole('teacher')}
            className="uc-surface rounded-3xl p-7 text-left border-2 border-transparent hover:border-[#C99E38] transition-all space-y-4 cursor-pointer"
          >
            <div className="w-12 h-12 rounded-2xl bg-amber-500/15 text-amber-700 dark:text-amber-300 flex items-center justify-center">
              <Radio className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold">Continue as Teacher</h2>
              <p className="text-sm uc-text-muted mt-1 leading-relaxed">
                Submit your qualifications for Administrator approval. Once approved, go live with Video Broadcast or Audio Live Streaming.
              </p>
            </div>
            <div className="text-xs font-bold uc-gold-text inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Admin Approval Required →
            </div>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* Header Banner */}
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="max-w-2xl">
            <div className="text-xs text-amber-200 font-semibold mb-1 inline-flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" />
              Live Qur'an Teacher · {role === 'teacher' ? 'Teacher Studio' : 'Student Portal'}
            </div>
            <h1 className="text-2xl md:text-3xl font-bold">
              {role === 'teacher'
                ? 'Live Video & Audio Broadcast Studio'
                : 'Live Qur\'an Streams & Assessment Directory'}
            </h1>
            <p className="text-sm text-emerald-50/90 mt-1">
              {role === 'teacher'
                ? 'Approved teachers and administrators can stream live video or audio classes directly from their browser.'
                : 'Join live video broadcasts or audio-only Qur\'an circles from admin-approved teachers, or book an assessment slot.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0 self-start">
            {role === 'student' && (
              <button
                type="button"
                onClick={() => setBookingModalOpen(true)}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <CalendarPlus className="w-4 h-4" /> Book Appointment
              </button>
            )}
            {/* Strictly hide the other role option for non-admin users */}
            {isAdmin && (
              <button
                type="button"
                onClick={() => chooseRole(role === 'teacher' ? 'student' : 'teacher')}
                className="px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Admin Switch: {role === 'teacher' ? 'Student' : 'Teacher'}
              </button>
            )}
            <button
              type="button"
              onClick={() => setRoute('recitation')}
              className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Mic className="w-3.5 h-3.5" /> AI Recitation Coach
            </button>
          </div>
        </div>
      </section>

      {/* ================= TEACHER MODE ================= */}
      {role === 'teacher' && (
        <section className="space-y-5">
          {!user || !user.emailVerified ? (
            <div className="uc-surface rounded-2xl p-8 text-center space-y-3">
              <ShieldCheck className="w-10 h-10 mx-auto uc-gold-text" />
              <h2 className="text-lg font-bold">Verified Account Required</h2>
              <p className="text-sm uc-text-muted max-w-md mx-auto">
                Sign in with a verified email account to submit your Teacher application or broadcast live Qur'an classes.
              </p>
              <button
                type="button"
                onClick={() => setRoute('profile')}
                className="px-5 py-2.5 rounded-xl uc-btn-primary text-xs font-semibold cursor-pointer"
              >
                Go to Sign In / Profile
              </button>
            </div>
          ) : appLoading ? (
            <div className="uc-surface rounded-2xl p-8 text-center text-sm uc-text-muted">
              Checking teacher approval status...
            </div>
          ) : !canBroadcast && (!teacherApp || appFormOpen) ? (
            /* Teacher Application Form */
            <form
              onSubmit={submitTeacherApplication}
              className="uc-surface rounded-2xl p-6 space-y-4 max-w-2xl mx-auto"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold">
                    {teacherApp?.status === 'rejected'
                      ? 'Revise & Resubmit Teacher Application'
                      : 'Apply to Become a Live Qur\'an Teacher'}
                  </h2>
                  <p className="text-xs uc-text-muted mt-0.5">
                    An Administrator will review and approve your profile before live broadcasting is unlocked.
                  </p>
                </div>
                {teacherApp && (
                  <button
                    type="button"
                    onClick={() => setAppFormOpen(false)}
                    className="text-xs uc-text-muted hover:underline cursor-pointer"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uc-text-muted mb-1">Full Name</label>
                  <input
                    required
                    value={appFullName}
                    onChange={(e) => setAppFullName(e.target.value)}
                    maxLength={100}
                    placeholder="Ustadh / Ustadha Full Name"
                    className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold uc-text-muted mb-1">City & State</label>
                  <input
                    required
                    value={appStateCity}
                    onChange={(e) => setAppStateCity(e.target.value)}
                    maxLength={100}
                    placeholder="e.g., Kano, Nigeria"
                    className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uc-text-muted mb-1">Teaching Specialty</label>
                <input
                  required
                  value={appSpecialty}
                  onChange={(e) => setAppSpecialty(e.target.value)}
                  maxLength={120}
                  placeholder="e.g., Hafs an Asim, Warsh, Tajweed, Hifz"
                  className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uc-text-muted mb-1">Teaching Languages</label>
                <div className="flex flex-wrap gap-2">
                  {[
                    ['en', 'English'],
                    ['ha', 'Hausa'],
                    ['ar', 'Arabic'],
                  ].map(([code, lbl]) => {
                    const checked = appLanguages.includes(code);
                    return (
                      <button
                        key={code}
                        type="button"
                        onClick={() =>
                          setAppLanguages((prev) =>
                            prev.includes(code)
                              ? prev.filter((x) => x !== code)
                              : [...prev, code]
                          )
                        }
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                          checked
                            ? 'bg-[#0B5D3B] text-white border-[#0B5D3B]'
                            : 'uc-surface-alt uc-border uc-text-muted'
                        }`}
                      >
                        {lbl}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uc-text-muted mb-1">
                  Qualifications, Ijazah & Experience
                </label>
                <textarea
                  required
                  value={appQualifications}
                  onChange={(e) => setAppQualifications(e.target.value)}
                  maxLength={1000}
                  rows={4}
                  placeholder="Share your Qur'an memorisation background, Ijazah chain, madrasah/university credentials, and teaching experience..."
                  className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
                />
              </div>

              <button
                type="submit"
                disabled={appSubmitting}
                className="w-full py-2.5 rounded-xl uc-btn-primary text-sm font-semibold cursor-pointer disabled:opacity-50"
              >
                {appSubmitting ? 'Submitting Application...' : 'Submit for Admin Approval'}
              </button>
            </form>
          ) : !canBroadcast && teacherApp?.status === 'pending' ? (
            /* Pending Approval Card */
            <div className="uc-surface rounded-2xl p-8 max-w-2xl mx-auto text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center">
                <Clock className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-bold">Awaiting Administrator Approval</h2>
              <p className="text-sm uc-text-muted leading-relaxed">
                Your teacher application for <strong>{teacherApp.fullName}</strong> ({teacherApp.specialty}) is currently under review. Live video & audio broadcasting will unlock automatically once an administrator approves your account.
              </p>
              <div className="p-4 rounded-xl uc-surface-alt text-left text-xs space-y-1">
                <div><strong>Location:</strong> {teacherApp.stateCity}</div>
                <div><strong>Languages:</strong> {teacherApp.languages.map((l) => l.toUpperCase()).join(' / ')}</div>
                <div><strong>Qualifications:</strong> {teacherApp.qualifications}</div>
              </div>
              <p className="text-[11px] uc-text-muted">
                You will be notified here once an Administrator approves your Teacher Studio.
              </p>
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => chooseRole('student')}
                  className="px-4 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold cursor-pointer"
                >
                  Admin View: Student Portal
                </button>
              )}
            </div>
          ) : !canBroadcast && teacherApp?.status === 'rejected' ? (
            /* Rejected Card */
            <div className="uc-surface rounded-2xl p-8 max-w-2xl mx-auto text-center space-y-4 border border-red-500/30">
              <div className="w-14 h-14 mx-auto rounded-2xl bg-red-500/15 text-red-600 flex items-center justify-center">
                <XCircle className="w-7 h-7" />
              </div>
              <h2 className="text-xl font-bold">Application Needs Revision</h2>
              <p className="text-sm uc-text-muted">
                An administrator was unable to approve your previous teacher application.
              </p>
              {teacherApp.reviewNote && (
                <div className="p-4 rounded-xl bg-red-500/10 text-sm text-left">
                  <strong>Admin Note:</strong> {teacherApp.reviewNote}
                </div>
              )}
              <div className="flex justify-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setAppFullName(teacherApp.fullName);
                    setAppSpecialty(teacherApp.specialty);
                    setAppStateCity(teacherApp.stateCity);
                    setAppLanguages(teacherApp.languages);
                    setAppQualifications(teacherApp.qualifications);
                    setAppFormOpen(true);
                  }}
                  className="px-5 py-2.5 rounded-xl uc-btn-primary text-xs font-semibold cursor-pointer"
                >
                  Edit & Resubmit Application
                </button>
              </div>
            </div>
          ) : (
            /* APPROVED TEACHER / ADMIN LIVE BROADCAST STUDIO */
            <div ref={studioTopRef} className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <div className="lg:col-span-7 uc-surface rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-2">
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        isLive ? 'bg-red-500 animate-pulse' : 'bg-neutral-400'
                      }`}
                    />
                    <h2 className="text-base font-bold">
                      {isLive ? 'ON AIR — Broadcasting Live' : 'Live Broadcast Preview'}
                    </h2>
                  </div>
                  {isLive && (
                    <span className="text-xs font-semibold uc-gold-text inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" /> {liveViewerCount} viewer(s)
                    </span>
                  )}
                </div>

                {/* Broadcast Stage */}
                <div className="relative aspect-video rounded-2xl overflow-hidden bg-gradient-to-br from-[#073E27] to-[#042417] flex items-center justify-center border uc-border">
                  {broadcastMode === 'video' ? (
                    <video
                      ref={localVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className={`w-full h-full object-cover ${
                        (isLive || previewActive) && !camOff ? 'opacity-100' : 'opacity-0'
                      } ${facingMode === 'user' ? 'scale-x-[-1]' : ''}`}
                    />
                  ) : null}

                  {((!isLive && !previewActive) || broadcastMode === 'audio' || camOff) && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center text-white text-center p-6 space-y-3">
                      <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center">
                        {broadcastMode === 'audio' ? (
                          <Headphones className="w-8 h-8 text-amber-300" />
                        ) : (
                          <Video className="w-8 h-8 text-amber-300" />
                        )}
                      </div>
                      <div className="text-sm font-semibold">
                        {isLive
                          ? broadcastMode === 'audio'
                            ? 'Live Audio Stream Active'
                            : 'Camera Paused (Audio Still Live)'
                          : broadcastMode === 'audio'
                          ? 'Audio-Only Live Stream Ready'
                          : 'Video & Audio Live Broadcast Ready'}
                      </div>
                      <div className="text-xs text-emerald-100/80 max-w-sm">
                        {isLive
                          ? 'Students joining from the Student Portal can now connect directly via WebRTC.'
                          : 'Tap "Allow & Preview Camera" below to test your camera before going live.'}
                      </div>
                    </div>
                  )}

                  {isLive && (
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-red-600 text-white text-[11px] font-bold tracking-wider">
                      LIVE · {broadcastMode.toUpperCase()}
                    </div>
                  )}
                  {!isLive && previewActive && broadcastMode === 'video' && (
                    <div className="absolute top-3 left-3 px-2.5 py-1 rounded-lg bg-emerald-700/90 text-white text-[11px] font-bold tracking-wider inline-flex items-center gap-1.5">
                      <Camera className="w-3.5 h-3.5" /> CAMERA PREVIEW ON
                    </div>
                  )}
                </div>

                {/* Live Mic Level Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] uc-text-muted">
                    <span>Microphone Input Level</span>
                    <span className="font-mono-num">{micMuted ? 'MUTED' : `${audioLevel}%`}</span>
                  </div>
                  <div className="h-2 rounded-full bg-black/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-[#0B5D3B] transition-all duration-75"
                      style={{ width: `${micMuted ? 0 : audioLevel}%` }}
                    />
                  </div>
                </div>

                {mediaError && (
                  <div className="p-3 rounded-xl bg-red-500/10 text-red-700 dark:text-red-300 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{mediaError}</span>
                  </div>
                )}

                {/* Controls */}
                <div className="flex flex-wrap items-center gap-2.5">
                  {!isLive ? (
                    <>
                      {broadcastMode === 'video' && (
                        <>
                          {!previewActive ? (
                            <button
                              type="button"
                              onClick={() => enableCameraPreview()}
                              className="px-4 py-2.5 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <Camera className="w-4 h-4" /> Allow & Preview Camera
                            </button>
                          ) : (
                            <>
                              <button
                                type="button"
                                onClick={switchCameraFacing}
                                className="px-3.5 py-2.5 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                              >
                                <SwitchCamera className="w-4 h-4" /> Flip Camera
                              </button>
                              <button
                                type="button"
                                onClick={stopCameraPreview}
                                className="px-3.5 py-2.5 rounded-xl uc-surface-alt border uc-border text-xs font-semibold cursor-pointer"
                              >
                                Stop Preview
                              </button>
                            </>
                          )}
                        </>
                      )}
                      <button
                        type="button"
                        onClick={startBroadcast}
                        className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                      >
                        <Radio className="w-4 h-4" />
                        Start {broadcastMode === 'video' ? 'Video' : 'Audio'} Broadcast
                      </button>
                    </>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={toggleMic}
                        className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border ${
                          micMuted
                            ? 'bg-red-600 text-white border-red-600'
                            : 'uc-surface-alt uc-border'
                        }`}
                      >
                        {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                        {micMuted ? 'Unmute Mic' : 'Mute Mic'}
                      </button>
                      {broadcastMode === 'video' && (
                        <>
                          <button
                            type="button"
                            onClick={toggleCam}
                            className={`px-4 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer border ${
                              camOff
                                ? 'bg-amber-500 text-emerald-950 border-amber-500'
                                : 'uc-surface-alt uc-border'
                            }`}
                          >
                            {camOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
                            {camOff ? 'Turn Camera On' : 'Pause Camera'}
                          </button>
                          <button
                            type="button"
                            onClick={switchCameraFacing}
                            className="px-3.5 py-2.5 rounded-xl uc-surface-alt border uc-border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <SwitchCamera className="w-4 h-4" /> Flip
                          </button>
                        </>
                      )}
                      <button
                        type="button"
                        onClick={stopBroadcast}
                        className="ml-auto px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                      >
                        End Broadcast
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Session Settings Sidebar */}
              <div className="lg:col-span-5 uc-surface rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold">Broadcast Settings</h3>
                  <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/15 px-2.5 py-1 rounded-lg">
                    {isAdmin ? 'Admin Host' : 'Approved Teacher'}
                  </span>
                </div>

                <div>
                  <label className="block text-xs font-semibold uc-text-muted mb-1.5">
                    Streaming Mode
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isLive}
                      onClick={() => setBroadcastMode('video')}
                      className={`px-3 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border cursor-pointer disabled:opacity-60 ${
                        broadcastMode === 'video'
                          ? 'bg-[#0B5D3B] text-white border-[#0B5D3B]'
                          : 'uc-surface-alt uc-border'
                      }`}
                    >
                      <Video className="w-4 h-4" /> Video Live
                    </button>
                    <button
                      type="button"
                      disabled={isLive}
                      onClick={() => setBroadcastMode('audio')}
                      className={`px-3 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 border cursor-pointer disabled:opacity-60 ${
                        broadcastMode === 'audio'
                          ? 'bg-[#0B5D3B] text-white border-[#0B5D3B]'
                          : 'uc-surface-alt uc-border'
                      }`}
                    >
                      <Headphones className="w-4 h-4" /> Audio Live
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold uc-text-muted mb-1">
                    Session Title
                  </label>
                  <input
                    disabled={isLive}
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    maxLength={140}
                    className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border disabled:opacity-60"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uc-text-muted mb-1">Surah</label>
                    <select
                      disabled={isLive}
                      value={broadcastSurah}
                      onChange={(e) => {
                        setBroadcastSurah(Number(e.target.value));
                        setBroadcastAyah(1);
                        setBroadcastWordIdx(-1);
                      }}
                      className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border disabled:opacity-60"
                    >
                      {SURAHS.map((s) => (
                        <option key={s.number} value={s.number}>
                          {s.number}. {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uc-text-muted mb-1">Language</label>
                    <select
                      disabled={isLive}
                      value={broadcastLang}
                      onChange={(e) => setBroadcastLang(e.target.value as 'en' | 'ha' | 'ar')}
                      className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border disabled:opacity-60"
                    >
                      <option value="en">English</option>
                      <option value="ha">Hausa</option>
                      <option value="ar">Arabic</option>
                    </select>
                  </div>
                </div>

                <div className="p-3.5 rounded-xl uc-surface-alt text-[11px] uc-text-muted leading-relaxed">
                  <strong>Connectivity note:</strong> Live classes use peer-to-peer WebRTC signaled through Firestore with public STUN servers. Most home Wi-Fi and mobile connections connect directly; very strict corporate firewalls may require a dedicated TURN relay.
                </div>
              </div>

              {/* Teacher Live Synced Qur'an Panel (syncs exact Surah, verse & word to all students) */}
              <div className="lg:col-span-12">
                <LiveSyncedQuranPanel
                  role="teacher"
                  surahNumber={broadcastSurah}
                  ayahNumber={broadcastAyah}
                  activeWordIndex={broadcastWordIdx}
                  onChangePosition={handleTeacherQuranSync}
                  studentRequests={viewerRequests}
                  language={broadcastLang}
                />
              </div>

              {/* Teacher Availability Slots, Open Student Pool (Beep Alerts) & Claimed Sessions */}
              {user && (
                <div className="lg:col-span-12 pt-2">
                  <TeacherAppointmentsPanel
                    user={user}
                    teacherName={teacherApp?.fullName || user.displayName || 'Approved Teacher'}
                    pricing={pricing}
                    defaultLang={prefs.language}
                    onStartLiveForAppointment={(title, sNum) => {
                      setBroadcastTitle(title.slice(0, 140));
                      setBroadcastSurah(sNum);
                      setBroadcastAyah(1);
                      setBroadcastWordIdx(-1);
                      studioTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      showToast('Lesson details loaded into Broadcast Studio — click Start Broadcast!');
                    }}
                    showToast={showToast}
                  />
                </div>
              )}

              {/* Teacher Wallet & Hourly Service Earnings (24h Admin Approval) */}
              {user && (
                <div className="lg:col-span-12 pt-2">
                  <TeacherWalletPanel
                    user={user}
                    teacherName={teacherApp?.fullName || user.displayName || 'Approved Teacher'}
                    pricing={pricing}
                    suggestedHours={lastSessionHours}
                    suggestedTitle={lastSessionTitle}
                    showToast={showToast}
                  />
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* ================= STUDENT LIVE STREAMS & DIRECTORY ================= */}
      {role === 'student' && (
        <>
          {/* Auto-Created Student Wallet + Prominent Book Appointment Button */}
          <StudentWalletCard
            user={user}
            pricing={pricing}
            wallet={studentWallet}
            depositModalOpen={depositModalOpen}
            onOpenDeposit={() => setDepositModalOpen(true)}
            onCloseDeposit={() => setDepositModalOpen(false)}
            onSignIn={() => setRoute('profile')}
            onOpenBooking={() => setBookingModalOpen(true)}
            showToast={showToast}
          />

          {/* Book Appointment Modal */}
          <BookAppointmentModal
            isOpen={bookingModalOpen}
            onClose={() => setBookingModalOpen(false)}
            user={user}
            pricing={pricing}
            walletBalance={studentWallet?.balance ?? 0}
            defaultSurah={activeQuranSurah || 1}
            onOpenDeposit={() => setDepositModalOpen(true)}
            onSignIn={() => setRoute('profile')}
            showToast={showToast}
          />

          {/* Student's Booked Appointments Status List */}
          {studentAppointments.length > 0 && (
            <section className="uc-surface rounded-2xl p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-bold inline-flex items-center gap-2">
                  <CalendarPlus className="w-4 h-4 uc-gold-text" />
                  My Live Appointments ({studentAppointments.length})
                </h2>
                <button
                  type="button"
                  onClick={() => setBookingModalOpen(true)}
                  className="text-xs font-bold uc-gold-text hover:underline cursor-pointer"
                >
                  + Book Another
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {studentAppointments.map((apt) => {
                  const s = SURAHS.find((x) => x.number === apt.surahNumber);
                  return (
                    <div
                      key={apt.id}
                      className="p-3.5 rounded-2xl uc-surface-alt border uc-border space-y-1.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="font-bold">{apt.topic}</div>
                        <span
                          className={`uppercase text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                            apt.status === 'accepted' || apt.status === 'in_progress'
                              ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-300'
                              : apt.status === 'completed'
                              ? 'bg-blue-500/15 text-blue-700 dark:text-blue-300'
                              : apt.status === 'cancelled'
                              ? 'bg-neutral-500/20 uc-text-muted'
                              : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                          }`}
                        >
                          {apt.status === 'open' ? 'Alerting Teachers' : apt.status}
                        </span>
                      </div>
                      <div className="uc-text-muted">
                        Surah {s?.name ?? apt.surahNumber} · {apt.scheduledLabel} ·{' '}
                        {apt.durationMinutes} min
                      </div>
                      {apt.assignedTeacherName && (
                        <div className="font-semibold text-[#0B5D3B] dark:text-emerald-400">
                          Assigned Teacher: {apt.assignedTeacherName}
                        </div>
                      )}
                      {apt.status === 'open' && (
                        <button
                          type="button"
                          onClick={() => cancelStudentAppointment(apt.id)}
                          className="text-[11px] text-red-600 hover:underline inline-flex items-center gap-1 cursor-pointer pt-0.5"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Cancel Request
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Admin-Controlled Daily / Weekly / Monthly Subscription Gate */}
          <StudentSubscriptionPanel
            user={user}
            pricing={pricing}
            activeSub={activeSub}
            hasAccess={hasStudentAccess}
            isOpen={subModalOpen}
            onOpen={() => setSubModalOpen(true)}
            onClose={() => setSubModalOpen(false)}
            onSignIn={() => setRoute('profile')}
            showToast={showToast}
          />

          {/* Live Video / Audio Streams Now */}
          <section className="uc-surface rounded-2xl p-5 md:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-bold inline-flex items-center gap-2">
                <Radio className="w-5 h-5 text-red-500" />
                Live Video & Audio Classes Now ({liveSessions.length})
              </h2>
              {!user?.emailVerified && (
                <button
                  type="button"
                  onClick={() => setRoute('profile')}
                  className="text-xs font-semibold uc-gold-text hover:underline cursor-pointer"
                >
                  Sign in with verified email to join →
                </button>
              )}
            </div>

            {watchingSession && (
              <div className="space-y-4">
                <div className="rounded-2xl overflow-hidden border-2 border-[#0B5D3B] bg-[#052618] text-white">
                  <div className="p-3 flex flex-wrap items-center justify-between gap-2 bg-black/30">
                    <div className="text-xs font-semibold flex flex-wrap items-center gap-2">
                      <span>
                        <span className="inline-block px-2 py-0.5 rounded bg-red-600 mr-2 text-[10px] font-bold">
                          LIVE · {watchingSession.mode.toUpperCase()}
                        </span>
                        {watchingSession.title} — {watchingSession.hostName}
                      </span>
                      {!isAdmin && !hasActiveSubscription && perMinuteFee > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-amber-400 text-emerald-950 font-mono-num text-[10px] font-bold inline-flex items-center gap-1">
                          <Wallet className="w-3 h-3" />
                          Online: {sessionMinutesOnline}m · Deducted:{' '}
                          {formatCurrency(pricing.currency, sessionAmountDeducted)} · Balance:{' '}
                          {formatCurrency(pricing.currency, studentWallet?.balance ?? 0)}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const next = !viewerMuted;
                          setViewerMuted(next);
                          if (remoteVideoRef.current) remoteVideoRef.current.muted = next;
                          if (remoteAudioRef.current) remoteAudioRef.current.muted = next;
                        }}
                        className="px-3 py-1 rounded-lg bg-white/15 text-xs font-semibold cursor-pointer"
                      >
                        {viewerMuted ? 'Unmute' : 'Mute'}
                      </button>
                      <button
                        type="button"
                        onClick={leaveLiveStream}
                        className="px-3 py-1 rounded-lg bg-red-600 text-xs font-semibold cursor-pointer"
                      >
                        Leave
                      </button>
                    </div>
                  </div>

                  {watchingSession.mode === 'video' ? (
                    <div className="relative aspect-video bg-black flex items-center justify-center">
                      <video
                        ref={remoteVideoRef}
                        autoPlay
                        playsInline
                        muted={viewerMuted}
                        className="w-full h-full object-contain"
                      />
                      {viewerStatus === 'connecting' && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/60 text-xs">
                          Connecting directly to teacher's video stream...
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-8 text-center space-y-3">
                      <audio ref={remoteAudioRef} autoPlay muted={viewerMuted} />
                      <Headphones className="w-10 h-10 mx-auto text-amber-300" />
                      <div className="text-sm font-semibold">
                        {viewerStatus === 'connected'
                          ? 'Listening to live audio class'
                          : 'Connecting to live audio stream...'}
                      </div>
                    </div>
                  )}

                  {viewerError && (
                    <div className="p-3 bg-red-900/70 text-xs text-red-100">{viewerError}</div>
                  )}
                </div>

                {/* Live Synced Qur'an opened right at the student's chosen chapter & verse, synced with teacher */}
                <LiveSyncedQuranPanel
                  role="student"
                  surahNumber={syncedSurah}
                  ayahNumber={syncedAyah}
                  activeWordIndex={syncedWordIdx}
                  followTeacher={followTeacher}
                  onToggleFollow={() => {
                    const next = !followTeacher;
                    setFollowTeacher(next);
                    followTeacherRef.current = next;
                    if (next && lastTeacherPosRef.current) {
                      setSyncedSurah(lastTeacherPosRef.current.surah);
                      setSyncedAyah(lastTeacherPosRef.current.ayah);
                      setSyncedWordIdx(lastTeacherPosRef.current.wordIdx);
                    }
                  }}
                  onChangePosition={(sNum, aNum, wIdx) => {
                    setSyncedSurah(sNum);
                    setSyncedAyah(aNum);
                    setSyncedWordIdx(wIdx);
                  }}
                  language={prefs.language}
                />
              </div>
            )}

            {liveSessions.length === 0 ? (
              <div className="p-6 rounded-2xl uc-surface-alt text-center space-y-1.5">
                <p className="text-sm font-semibold">No live broadcasts on air right now</p>
                <p className="text-xs uc-text-muted">
                  When an admin-approved Qur'an teacher starts a video or audio broadcast, it appears here automatically. You can also book a one-on-one assessment slot below.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {liveSessions.map((sess) => {
                  const s = SURAHS.find((x) => x.number === sess.surahNumber);
                  return (
                    <article
                      key={sess.id}
                      className="p-4 rounded-2xl uc-surface-alt border uc-border flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="font-bold text-red-600 inline-flex items-center gap-1">
                            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                            LIVE · {sess.mode === 'video' ? 'VIDEO' : 'AUDIO'}
                          </span>
                          <span className="uc-text-muted font-semibold">
                            {sess.language.toUpperCase()}
                          </span>
                        </div>
                        <h3 className="text-sm font-bold">{sess.title}</h3>
                        <div className="text-xs uc-text-muted">
                          {sess.hostName} · Surah {s?.name ?? sess.surahNumber}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openJoinPicker(sess)}
                        className="w-full py-2 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {sess.mode === 'video' ? (
                          <Video className="w-3.5 h-3.5" />
                        ) : (
                          <Headphones className="w-3.5 h-3.5" />
                        )}
                        Start Class ({sess.mode === 'video' ? 'Live Video' : 'Live Audio'})
                      </button>
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Existing Assessment Intake Directory & Request Form */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <section className="lg:col-span-7 space-y-4">
              <h2 className="text-lg font-bold">Available Assessment Intake Slots</h2>
              {TEACHER_DIRECTORY.map((t) => {
                const active = selectedTeacher?.id === t.id;
                return (
                  <article
                    key={t.id}
                    onClick={() => {
                      setSelectedTeacher(t);
                      setPreferredSlot(t.availableSlots[0]);
                    }}
                    className={`uc-surface rounded-2xl p-5 space-y-2.5 border-2 transition-colors cursor-pointer ${
                      active ? 'border-[#0B5D3B]' : 'border-transparent'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold uc-gold-text">{t.specialty}</div>
                        <h3 className="text-base font-bold mt-0.5">{t.name}</h3>
                        <div className="font-arabic text-base uc-text-muted">{t.arabicName}</div>
                      </div>
                      <span className="text-[11px] px-2.5 py-1 rounded-lg uc-surface-alt font-semibold shrink-0">
                        {t.status === 'intake_open' ? 'Intake Open' : 'By Appointment'}
                      </span>
                    </div>
                    <p className="text-sm uc-text-muted leading-relaxed">{t.bio}</p>
                    <div className="flex flex-wrap items-center gap-3 text-xs uc-text-muted pt-1">
                      <span className="inline-flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5" />{' '}
                        {t.languages.map((l) => l.toUpperCase()).join(' / ')}
                      </span>
                      <span>{t.location}</span>
                    </div>
                    <p className="text-[11px] uc-text-muted italic">{t.certification}</p>
                  </article>
                );
              })}
            </section>

            <section className="lg:col-span-5 space-y-5">
              <div className="uc-surface rounded-2xl p-5 space-y-4">
                <h2 className="text-base font-bold inline-flex items-center gap-2">
                  <UserCheck className="w-4 h-4 uc-gold-text" /> Submit Assessment Request
                </h2>
                <div className="text-xs uc-text-muted">
                  Selected slot: <strong className="text-inherit">{selectedTeacher?.name}</strong>
                </div>
                <div>
                  <label className="block text-xs font-semibold uc-text-muted mb-1">
                    Surah for Assessment
                  </label>
                  <select
                    value={surahNumber}
                    onChange={(e) => setSurahNumber(Number(e.target.value))}
                    className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
                  >
                    {SURAHS.map((s) => (
                      <option key={s.number} value={s.number}>
                        {s.number}. {s.name} ({s.arabic})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uc-text-muted mb-1">
                    Focus Topic
                  </label>
                  <input
                    value={topic}
                    onChange={(e) => setTopic(e.target.value)}
                    maxLength={120}
                    className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold uc-text-muted mb-1">
                      Preferred Slot
                    </label>
                    <select
                      value={preferredSlot}
                      onChange={(e) => setPreferredSlot(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
                    >
                      {(selectedTeacher?.availableSlots ?? []).map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold uc-text-muted mb-1">
                      Language
                    </label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value as 'en' | 'ha' | 'ar')}
                      className="w-full px-3 py-2 text-xs rounded-xl uc-surface-alt border uc-border"
                    >
                      <option value="en">English</option>
                      <option value="ha">Hausa</option>
                      <option value="ar">Arabic</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold uc-text-muted mb-1">
                    Notes (optional)
                  </label>
                  <textarea
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    maxLength={500}
                    rows={3}
                    placeholder="Specific ayahs, Tajweed rules, or revision goals..."
                    className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
                  />
                </div>
                <button
                  type="button"
                  onClick={handleBook}
                  disabled={submitting || !selectedTeacher}
                  className="w-full py-2.5 rounded-xl uc-btn-primary text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Request Assessment'}
                </button>
              </div>

              <div className="uc-surface rounded-2xl p-5 space-y-3">
                <h3 className="text-base font-bold inline-flex items-center gap-2">
                  <Calendar className="w-4 h-4 uc-gold-text" /> Your Requests ({bookings.length})
                </h3>
                {bookings.length === 0 ? (
                  <p className="text-xs uc-text-muted">No assessment requests submitted yet.</p>
                ) : (
                  <div className="space-y-2.5">
                    {bookings.map((b) => {
                      const s = SURAHS.find((x) => x.number === b.surahNumber);
                      return (
                        <div key={b.id} className="p-3 rounded-xl uc-surface-alt space-y-1.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="text-xs font-semibold">{b.teacherName}</div>
                            <span className="text-[11px] capitalize font-semibold uc-gold-text">
                              {b.status}
                            </span>
                          </div>
                          <div className="text-xs uc-text-muted">
                            Surah {s?.name ?? b.surahNumber} · {b.preferredSlot} ·{' '}
                            {b.language.toUpperCase()}
                          </div>
                          <div className="text-xs">{b.topic}</div>
                          {b.status === 'requested' && (
                            <button
                              type="button"
                              onClick={() => handleCancel(b)}
                              className="text-[11px] text-red-600 inline-flex items-center gap-1 hover:underline cursor-pointer pt-1"
                            >
                              <XCircle className="w-3.5 h-3.5" /> Cancel Request
                            </button>
                          )}
                          {b.status === 'completed' && (
                            <div className="text-[11px] text-emerald-700 inline-flex items-center gap-1">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Completed
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </section>
          </div>
        </>
      )}

      {/* Student Start-Class Chapter (Surah) & Verse (Ayah) Picker Modal */}
      {joinPickerSession && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setJoinPickerSession(null)}
        >
          <div
            className="uc-surface rounded-3xl p-6 max-w-md w-full space-y-5 shadow-2xl border uc-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-[#0B5D3B]/15 text-[#0B5D3B] dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold">Select Chapter &amp; Starting Verse</h3>
                  <p className="text-xs uc-text-muted">
                    {joinPickerSession.title} · {joinPickerSession.hostName}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setJoinPickerSession(null)}
                className="p-1.5 rounded-xl uc-surface-alt hover:opacity-80 cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs uc-text-muted leading-relaxed">
              Choose the Surah and Ayah where you want to start. The Qur&apos;an will open immediately at your exact verse and stay synchronized word-for-word with your teacher.
            </p>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uc-text-muted mb-1">
                  Chapter (Surah)
                </label>
                <select
                  value={pickerSurah}
                  onChange={(e) => {
                    setPickerSurah(Number(e.target.value));
                    setPickerAyah(1);
                  }}
                  className="w-full px-3 py-2.5 text-sm rounded-xl uc-surface-alt border uc-border font-semibold"
                >
                  {SURAHS.map((s) => (
                    <option key={s.number} value={s.number}>
                      {s.number}. {s.name} ({s.arabic}) — {s.ayahs} verses
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold uc-text-muted mb-1">
                  Starting Verse (Ayah)
                </label>
                <select
                  value={pickerAyah}
                  onChange={(e) => setPickerAyah(Number(e.target.value))}
                  className="w-full px-3 py-2.5 text-sm font-mono-num rounded-xl uc-surface-alt border uc-border font-semibold"
                >
                  {Array.from(
                    {
                      length: SURAHS.find((s) => s.number === pickerSurah)?.ayahs ?? 7,
                    },
                    (_, i) => i + 1
                  ).map((n) => (
                    <option key={n} value={n}>
                      Ayah {n}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setJoinPickerSession(null)}
                className="flex-1 py-2.5 rounded-xl uc-surface-alt border uc-border text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = joinPickerSession;
                  const sNum = pickerSurah;
                  const aNum = pickerAyah;
                  setJoinPickerSession(null);
                  joinLiveStream(target, sNum, aNum);
                }}
                className="flex-[1.5] py-2.5 rounded-xl uc-btn-primary text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BookOpen className="w-4 h-4" /> Start Class &amp; Open Qur&apos;an
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
