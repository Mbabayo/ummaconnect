import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithPopup,
  signOut as fbSignOut,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  extractUsernameFromEmail,
  googleProvider,
  handleFirestoreError,
  isAdminEmail,
  isUsernameAccountEmail,
  isValidUsername,
  normalizeUsername,
  OperationType,
  testFirestoreConnection,
  usernameToAuthEmail,
} from '../lib/firebase';
import { AppLanguage, applyTheme, THEME_PRESETS, ThemePreset } from '../lib/themes';
import { AsrMethod, CalcMethodId } from '../lib/prayerTimes';
import { ALL_NIGERIA_TOWNS_FLAT } from '../data/nigeriaLocations';

export type ActiveRoute =
  | 'home'
  | 'quran'
  | 'audio'
  | 'video-quran'
  | 'recitation'
  | 'inheritance'
  | 'zakat'
  | 'azkar'
  | 'ai'
  | 'library'
  | 'qibla'
  | 'prayers'
  | 'daily'
  | 'calendar'
  | 'hifz'
  | 'teachers'
  | 'courses'
  | 'masjids'
  | 'family'
  | 'live-fm'
  | 'fb-live'
  | 'profile'
  | 'admin';

export interface BookmarkRecord {
  id: string;
  surahNumber: number;
  ayahNumber: number;
  surahName: string;
  arabicText: string;
  englishText?: string;
  hausaText?: string;
  note?: string;
}

export interface SavedCalculationRecord {
  id: string;
  type: 'inheritance' | 'zakat';
  title: string;
  currency: string;
  totalValue: number;
  resultSummary: string;
  createdAt?: string;
}

export interface WalletSummary {
  uid: string;
  fullName: string;
  balance: number;
  currency: string;
  totalDeposited: number;
  totalSpent: number;
}

export interface UserPreferences {
  language: AppLanguage;
  themeId: string;
  calcMethod: CalcMethodId;
  asrMethod: AsrMethod;
  madhhab: 'standard' | 'hanafi' | 'maliki' | 'shafii' | 'hanbali';
  arabicFontSize: number;
  translationFontSize: number;
  selectedState: string;
  selectedLga: string;
  selectedTown: string;
  lat: number;
  lng: number;
  lastSurah: number;
  lastAyah: number;
  favouriteReciters: string[];
  favouriteSurahs: number[];
  adjustMinutes: number;
}

const DEFAULT_PREFS: UserPreferences = {
  language: 'en',
  themeId: 'islamic-green-gold',
  calcMethod: 'MWL',
  asrMethod: 'standard',
  madhhab: 'maliki',
  arabicFontSize: 30,
  translationFontSize: 15,
  selectedState: 'Kano',
  selectedLga: 'Kano Municipal',
  selectedTown: 'Kano City',
  lat: 12.0022,
  lng: 8.592,
  lastSurah: 1,
  lastAyah: 1,
  favouriteReciters: ['alafasy', 'sudais'],
  favouriteSurahs: [1, 18, 36, 67, 112],
  adjustMinutes: 0,
};

interface AppContextValue {
  route: ActiveRoute;
  setRoute: (r: ActiveRoute) => void;
  goBack: () => void;
  canGoBack: boolean;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  prefs: UserPreferences;
  updatePrefs: (patch: Partial<UserPreferences>) => void;
  theme: ThemePreset;
  bookmarks: BookmarkRecord[];
  addBookmark: (b: Omit<BookmarkRecord, 'id'>) => Promise<void>;
  removeBookmark: (id: string) => Promise<void>;
  calculations: SavedCalculationRecord[];
  saveCalculation: (c: {
    type: 'inheritance' | 'zakat';
    title: string;
    currency: string;
    totalValue: number;
    resultSummary: string;
    payload: Record<string, unknown>;
  }) => Promise<void>;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string, language?: AppLanguage) => Promise<void>;
  loginWithUsername: (username: string, password: string) => Promise<void>;
  registerWithUsername: (name: string, username: string, password: string, language?: AppLanguage) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerificationEmail: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  logout: () => Promise<void>;
  authLoading: boolean;
  wallet: WalletSummary | null;
  walletLoading: boolean;
  preferredAuthMode: 'login' | 'signup';
  setPreferredAuthMode: (mode: 'login' | 'signup') => void;
  activeQuranSurah: number;
  setActiveQuranSurah: (n: number) => void;
  authError: string | null;
  clearAuthError: () => void;
  toast: string | null;
  showToast: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);
const PREFS_STORAGE_KEY = 'uc_prefs_v1';
const BOOKMARKS_LOCAL_KEY = 'uc_bookmarks_v1';

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [route, setRouteState] = useState<ActiveRoute>(() => {
    if (typeof window !== 'undefined') {
      const param = new URLSearchParams(window.location.search).get('route');
      if (param === 'live-fm' || param === 'fb-live' || param === 'quran' || param === 'audio' || param === 'prayers') {
        return param;
      }
    }
    return 'home';
  });
  const [routeHistory, setRouteHistory] = useState<ActiveRoute[]>([]);
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [, setAuthRefreshTick] = useState(0);
  const [wallet, setWallet] = useState<WalletSummary | null>(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [preferredAuthMode, setPreferredAuthMode] = useState<'login' | 'signup'>('signup');
  const [isAdmin, setIsAdmin] = useState(false);
  const [activeQuranSurah, setActiveQuranSurah] = useState<number>(1);
  const [authError, setAuthError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [bookmarks, setBookmarks] = useState<BookmarkRecord[]>(() => {
    try {
      const saved = localStorage.getItem(BOOKMARKS_LOCAL_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [calculations, setCalculations] = useState<SavedCalculationRecord[]>([]);

  const [prefs, setPrefs] = useState<UserPreferences>(() => {
    try {
      const saved = localStorage.getItem(PREFS_STORAGE_KEY);
      return saved ? { ...DEFAULT_PREFS, ...JSON.parse(saved) } : DEFAULT_PREFS;
    } catch {
      return DEFAULT_PREFS;
    }
  });

  const theme = THEME_PRESETS.find((t) => t.id === prefs.themeId) ?? THEME_PRESETS[0];

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 3200);
  }, []);

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dir = prefs.language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = prefs.language;
  }, [prefs.language]);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // ignore quota error
    }
  }, [prefs]);

  const ensureUserWallet = useCallback(async (targetUser: User): Promise<WalletSummary | null> => {
    setWalletLoading(true);
    try {
      const wRef = doc(db, 'studentWallets', targetUser.uid);
      const wSnap = await getDoc(wRef);
      if (wSnap.exists()) {
        const d = wSnap.data();
        const loaded: WalletSummary = {
          uid: targetUser.uid,
          fullName: String(d.fullName ?? targetUser.displayName ?? 'Member'),
          balance: Number(d.balance ?? 0),
          currency: String(d.currency ?? 'NGN'),
          totalDeposited: Number(d.totalDeposited ?? 0),
          totalSpent: Number(d.totalSpent ?? 0),
        };
        setWallet(loaded);
        return loaded;
      }

      if (!targetUser.emailVerified && !isUsernameAccountEmail(targetUser.email)) {
        return null;
      }

      const fullName = (
        targetUser.displayName ||
        targetUser.email?.split('@')[0] ||
        'Member'
      ).slice(0, 100);

      await setDoc(wRef, {
        uid: targetUser.uid,
        fullName,
        balance: 0,
        currency: 'NGN',
        totalDeposited: 0,
        totalSpent: 0,
        updatedAt: serverTimestamp(),
      });

      const created: WalletSummary = {
        uid: targetUser.uid,
        fullName,
        balance: 0,
        currency: 'NGN',
        totalDeposited: 0,
        totalSpent: 0,
      };
      setWallet(created);
      return created;
    } catch {
      return null;
    } finally {
      setWalletLoading(false);
    }
  }, []);

  useEffect(() => {
    testFirestoreConnection();
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        const adminCheck = Boolean(u.emailVerified && isAdminEmail(u.email));
        setIsAdmin(adminCheck);
        try {
          const ref = doc(db, 'users', u.uid);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            const d = snap.data();
            if (d.role === 'admin' && u.emailVerified) setIsAdmin(true);
            const matchedTown = ALL_NIGERIA_TOWNS_FLAT.find(
              (t) => t.state === d.selectedState && t.name === d.selectedTown
            );
            setPrefs((prev) => ({
              ...prev,
              language: (d.language as AppLanguage) || prev.language,
              themeId: (d.themeId as string) || prev.themeId,
              madhhab: d.madhhab || prev.madhhab,
              arabicFontSize: d.arabicFontSize || prev.arabicFontSize,
              translationFontSize: d.translationFontSize || prev.translationFontSize,
              selectedState: d.selectedState || prev.selectedState,
              selectedLga: d.selectedLga || prev.selectedLga,
              selectedTown: d.selectedTown || prev.selectedTown,
              lat: matchedTown?.lat ?? prev.lat,
              lng: matchedTown?.lng ?? prev.lng,
              favouriteReciters: Array.isArray(d.favouriteReciters)
                ? d.favouriteReciters
                : prev.favouriteReciters,
            }));
          } else if (u.emailVerified || isUsernameAccountEmail(u.email)) {
            await setDoc(ref, {
              uid: u.uid,
              displayName: u.displayName || extractUsernameFromEmail(u.email) || u.email?.split('@')[0] || 'Muslim User',
              email: u.email || '',
              photoURL: u.photoURL || '',
              language: prefs.language,
              themeId: prefs.themeId,
              calculationMethod: prefs.calcMethod,
              madhhab: prefs.madhhab,
              arabicFontSize: prefs.arabicFontSize,
              translationFontSize: prefs.translationFontSize,
              selectedState: prefs.selectedState,
              selectedLga: prefs.selectedLga,
              selectedTown: prefs.selectedTown,
              role: adminCheck ? 'admin' : 'user',
              favouriteReciters: prefs.favouriteReciters.slice(0, 10),
              favouriteModules: [],
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
          // Automatically open & load the user's digital wallet (0.00 NGN initial balance)
          if (u.emailVerified || isUsernameAccountEmail(u.email)) {
            await ensureUserWallet(u);
          } else {
            setWallet(null);
          }
          // Load bookmarks & calculations
          const bmSnap = await getDocs(
            querySafe(collection(db, 'users', u.uid, 'bookmarks'))
          );
          if (bmSnap) {
            setBookmarks(
              bmSnap.docs.map((dc) => {
                const x = dc.data();
                return {
                  id: dc.id,
                  surahNumber: Number(x.surahNumber),
                  ayahNumber: Number(x.ayahNumber),
                  surahName: String(x.surahName ?? ''),
                  arabicText: String(x.arabicText ?? ''),
                  englishText: x.englishText ? String(x.englishText) : undefined,
                  hausaText: x.hausaText ? String(x.hausaText) : undefined,
                  note: x.note ? String(x.note) : undefined,
                };
              })
            );
          }
          const cSnap = await getDocs(
            querySafe(collection(db, 'users', u.uid, 'calculations'))
          );
          if (cSnap) {
            setCalculations(
              cSnap.docs.map((dc) => {
                const x = dc.data();
                return {
                  id: dc.id,
                  type: x.type === 'zakat' ? 'zakat' : 'inheritance',
                  title: String(x.title ?? ''),
                  currency: String(x.currency ?? 'NGN'),
                  totalValue: Number(x.totalValue ?? 0),
                  resultSummary: String(x.resultSummary ?? ''),
                };
              })
            );
          }
        } catch (err) {
          console.warn('Profile sync skipped:', err);
        }
      } else {
        setIsAdmin(false);
        setWallet(null);
        setWalletLoading(false);
        setCalculations([]);
      }
      setAuthReady(true);
    });
    return () => unsub();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setRoute = useCallback((r: ActiveRoute) => {
    setRouteState((prev) => {
      if (prev === r) return prev;
      setRouteHistory((hist) => [...hist.slice(-19), prev]);
      return r;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const goBack = useCallback(() => {
    setRouteHistory((hist) => {
      if (hist.length === 0) {
        setRouteState('home');
        return [];
      }
      const nextHist = hist.slice(0, -1);
      const prevRoute = hist[hist.length - 1];
      setRouteState(prevRoute);
      return nextHist;
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const canGoBack = route !== 'home' || routeHistory.length > 0;

  const updatePrefs = useCallback(
    (patch: Partial<UserPreferences>) => {
      setPrefs((prev) => {
        const next = { ...prev, ...patch };
        if (user && user.emailVerified) {
          const allowed: Record<string, unknown> = { updatedAt: serverTimestamp() };
          if (patch.language) allowed.language = next.language;
          if (patch.themeId) allowed.themeId = next.themeId;
          if (patch.calcMethod) allowed.calculationMethod = next.calcMethod;
          if (patch.madhhab) allowed.madhhab = next.madhhab;
          if (patch.arabicFontSize) allowed.arabicFontSize = next.arabicFontSize;
          if (patch.translationFontSize) allowed.translationFontSize = next.translationFontSize;
          if (patch.selectedState) allowed.selectedState = next.selectedState;
          if (patch.selectedLga) allowed.selectedLga = next.selectedLga;
          if (patch.selectedTown) allowed.selectedTown = next.selectedTown;
          if (patch.favouriteReciters) allowed.favouriteReciters = next.favouriteReciters.slice(0, 20);
          if (Object.keys(allowed).length > 1) {
            updateDoc(doc(db, 'users', user.uid), allowed).catch((e) =>
              console.warn('Prefs sync failed:', e)
            );
          }
        }
        return next;
      });
    },
    [user]
  );

  const addBookmark = useCallback(
    async (b: Omit<BookmarkRecord, 'id'>) => {
      const id = `s${b.surahNumber}_a${b.ayahNumber}`;
      const rec: BookmarkRecord = { id, ...b };
      setBookmarks((prev) => {
        const next = [rec, ...prev.filter((x) => x.id !== id)];
        try {
          localStorage.setItem(BOOKMARKS_LOCAL_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (user && user.emailVerified) {
        try {
          await setDoc(doc(db, 'users', user.uid, 'bookmarks', id), {
            surahNumber: b.surahNumber,
            ayahNumber: b.ayahNumber,
            surahName: b.surahName.slice(0, 100),
            arabicText: b.arabicText.slice(0, 2500),
            englishText: (b.englishText ?? '').slice(0, 2500),
            hausaText: (b.hausaText ?? '').slice(0, 2500),
            note: (b.note ?? '').slice(0, 1000),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}/bookmarks/${id}`);
        }
      }
      showToast('Verse bookmarked');
    },
    [user, showToast]
  );

  const removeBookmark = useCallback(
    async (id: string) => {
      setBookmarks((prev) => {
        const next = prev.filter((x) => x.id !== id);
        try {
          localStorage.setItem(BOOKMARKS_LOCAL_KEY, JSON.stringify(next));
        } catch {
          // ignore
        }
        return next;
      });
      if (user && user.emailVerified) {
        try {
          await deleteDoc(doc(db, 'users', user.uid, 'bookmarks', id));
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, `users/${user.uid}/bookmarks/${id}`);
        }
      }
      showToast('Bookmark removed');
    },
    [user, showToast]
  );

  const saveCalculation = useCallback(
    async (c: {
      type: 'inheritance' | 'zakat';
      title: string;
      currency: string;
      totalValue: number;
      resultSummary: string;
      payload: Record<string, unknown>;
    }) => {
      const id = `${c.type}_${Date.now()}`;
      setCalculations((prev) => [
        { id, type: c.type, title: c.title, currency: c.currency, totalValue: c.totalValue, resultSummary: c.resultSummary },
        ...prev,
      ]);
      if (user && user.emailVerified) {
        try {
          await setDoc(doc(db, 'users', user.uid, 'calculations', id), {
            type: c.type,
            title: c.title.slice(0, 160),
            currency: c.currency.slice(0, 10),
            totalValue: Number(c.totalValue) || 0,
            resultSummary: c.resultSummary.slice(0, 1000),
            payload: c.payload,
            createdAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.CREATE, `users/${user.uid}/calculations/${id}`);
        }
      }
      showToast(user ? 'Saved to your account' : 'Saved for this session (sign in to sync)');
    },
    [user, showToast]
  );

  const mapAuthError = (err: unknown, fallback: string): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';
    const msg = err instanceof Error ? err.message : fallback;
    if (code === 'auth/operation-not-allowed' || msg.includes('operation-not-allowed')) {
      return `Firebase returned "${code || 'auth/operation-not-allowed'}" for project gen-lang-client-0048012702. Check BOTH in Firebase Console: (1) Authentication → Sign-in method → Email/Password is Enabled & Saved, and (2) Authentication → Settings → User actions → "Enable create (sign-up)" is checked.`;
    }
    if (code === 'auth/email-already-in-use') {
      return 'That username is already taken. Try another username or switch to Sign In.';
    }
    if (code === 'auth/invalid-email') {
      return 'Please enter a valid username (3–24 letters, numbers, dot, underscore, or hyphen).';
    }
    if (code === 'auth/weak-password') {
      return 'Please choose a stronger password (at least 8 characters).';
    }
    if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
      return 'Incorrect username or password. Please check your details and try again.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Too many attempts. Please wait a minute before trying again.';
    }
    if (code === 'auth/popup-closed-by-user') {
      return 'Sign-in window was closed before finishing.';
    }
    return msg || fallback;
  };

  const loginWithGoogle = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in successfully');
    } catch (err) {
      setAuthError(mapAuthError(err, 'Unable to sign in with Google.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const loginWithEmail = async (email: string, password: string) => {
    setAuthError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setAuthError('Please enter your email address.');
      return;
    }
    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
      showToast('Signed in successfully');
    } catch (err) {
      setAuthError(mapAuthError(err, 'Email sign-in failed.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const registerWithEmail = async (
    name: string,
    email: string,
    password: string,
    language?: AppLanguage
  ) => {
    setAuthError(null);
    const cleanName = name.trim().slice(0, 80);
    const cleanEmail = email.trim().toLowerCase();
    if (cleanName.length < 2) {
      setAuthError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setAuthError('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setAuthError('Password must be at least 8 characters long.');
      return;
    }
    setAuthLoading(true);
    try {
      if (language && language !== prefs.language) {
        updatePrefs({ language });
      }
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });
      await sendEmailVerification(cred.user);
      showToast('Account created! Please check your email to verify.');
    } catch (err) {
      setAuthError(mapAuthError(err, 'Registration failed.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const loginWithUsername = async (username: string, password: string) => {
    setAuthError(null);
    const clean = normalizeUsername(username);
    if (!isValidUsername(clean)) {
      setAuthError('Enter a valid username (3–24 letters, numbers, ., _, or -).');
      return;
    }
    setAuthLoading(true);
    try {
      await signInWithEmailAndPassword(auth, usernameToAuthEmail(clean), password);
      showToast(`Welcome back, @${clean}!`);
    } catch (err) {
      setAuthError(mapAuthError(err, 'Username sign-in failed.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const registerWithUsername = async (
    name: string,
    username: string,
    password: string,
    language?: AppLanguage
  ) => {
    setAuthError(null);
    const cleanName = name.trim().slice(0, 80);
    const clean = normalizeUsername(username);
    if (cleanName.length < 2) {
      setAuthError('Please enter your full name (at least 2 characters).');
      return;
    }
    if (!isValidUsername(clean)) {
      setAuthError('Username must be 3–24 characters using only letters, numbers, ., _, or -.');
      return;
    }
    if (password.length < 8) {
      setAuthError('Password must be at least 8 characters long.');
      return;
    }
    setAuthLoading(true);
    try {
      if (language && language !== prefs.language) {
        updatePrefs({ language });
      }
      const authEmail = usernameToAuthEmail(clean);
      const cred = await createUserWithEmailAndPassword(auth, authEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });
      await setDoc(doc(db, 'users', cred.user.uid), {
        uid: cred.user.uid,
        displayName: cleanName,
        email: authEmail,
        photoURL: '',
        language: language || prefs.language,
        themeId: prefs.themeId,
        calculationMethod: prefs.calcMethod,
        madhhab: prefs.madhhab,
        arabicFontSize: prefs.arabicFontSize,
        translationFontSize: prefs.translationFontSize,
        selectedState: prefs.selectedState,
        selectedLga: prefs.selectedLga,
        selectedTown: prefs.selectedTown,
        role: 'user',
        favouriteReciters: prefs.favouriteReciters.slice(0, 10),
        favouriteModules: [],
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await ensureUserWallet(cred.user);
      showToast(`Welcome @${clean}! Account & wallet are active.`);
    } catch (err) {
      setAuthError(mapAuthError(err, 'Registration failed.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const resetPassword = async (email: string) => {
    setAuthError(null);
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail) {
      setAuthError('Please enter your email address first.');
      return;
    }
    setAuthLoading(true);
    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      showToast('Password recovery email sent.');
    } catch (err) {
      setAuthError(mapAuthError(err, 'Unable to send recovery email.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const resendVerificationEmail = async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    setAuthLoading(true);
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Verification email sent. Check your inbox or spam folder.');
    } catch (err) {
      setAuthError(mapAuthError(err, 'Unable to resend verification email right now.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const refreshAuthUser = async () => {
    if (!auth.currentUser) return;
    setAuthError(null);
    setAuthLoading(true);
    try {
      await auth.currentUser.reload();
      const reloaded = auth.currentUser;
      setUser(reloaded);
      setAuthRefreshTick((v) => v + 1);
      if (reloaded.emailVerified) {
        await reloaded.getIdToken(true);
        const ref = doc(db, 'users', reloaded.uid);
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          const adminCheck = isAdminEmail(reloaded.email);
          await setDoc(ref, {
            uid: reloaded.uid,
            displayName: reloaded.displayName || reloaded.email?.split('@')[0] || 'Muslim User',
            email: reloaded.email || '',
            photoURL: reloaded.photoURL || '',
            language: prefs.language,
            themeId: prefs.themeId,
            calculationMethod: prefs.calcMethod,
            madhhab: prefs.madhhab,
            arabicFontSize: prefs.arabicFontSize,
            translationFontSize: prefs.translationFontSize,
            selectedState: prefs.selectedState,
            selectedLga: prefs.selectedLga,
            selectedTown: prefs.selectedTown,
            role: adminCheck ? 'admin' : 'user',
            favouriteReciters: prefs.favouriteReciters.slice(0, 10),
            favouriteModules: [],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setIsAdmin(adminCheck);
        }
        await ensureUserWallet(reloaded);
        showToast('Email verified! Your account and wallet are now active.');
      } else {
        showToast('Email not verified yet — click the link in your inbox first.');
      }
    } catch (err) {
      setAuthError(mapAuthError(err, 'Unable to refresh verification status.'));
    } finally {
      setAuthLoading(false);
    }
  };

  const logout = async () => {
    await fbSignOut(auth);
    showToast('Signed out');
  };

  return (
    <AppContext.Provider
      value={{
        route,
        setRoute,
        goBack,
        canGoBack,
        user,
        authReady,
        isAdmin,
        prefs,
        updatePrefs,
        theme,
        bookmarks,
        addBookmark,
        removeBookmark,
        calculations,
        saveCalculation,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        loginWithUsername,
        registerWithUsername,
        resetPassword,
        resendVerificationEmail,
        refreshAuthUser,
        logout,
        authLoading,
        wallet,
        walletLoading,
        preferredAuthMode,
        setPreferredAuthMode,
        activeQuranSurah,
        setActiveQuranSurah,
        authError,
        clearAuthError: () => setAuthError(null),
        toast,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

import { query } from 'firebase/firestore';
function querySafe(colRef: ReturnType<typeof collection>) {
  return query(colRef, orderBy('createdAt', 'desc'), limit(40));
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
