import { useEffect, useState } from 'react';
import {
  Bookmark,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  MailCheck,
  Palette,
  RefreshCw,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  UserPlus,
  Wallet,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  extractUsernameFromEmail,
  isUsernameAccountEmail,
  isValidUsername,
  normalizeUsername,
} from '../lib/firebase';
import { useApp } from '../context/AppContext';
import { AppLanguage, THEME_PRESETS } from '../lib/themes';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function ProfileView() {
  const {
    user,
    isAdmin,
    prefs,
    updatePrefs,
    bookmarks,
    removeBookmark,
    calculations,
    loginWithGoogle,
    loginWithUsername,
    registerWithUsername,
    resendVerificationEmail,
    refreshAuthUser,
    logout,
    authLoading,
    wallet,
    walletLoading,
    preferredAuthMode,
    setPreferredAuthMode,
    authError,
    clearAuthError,
    setRoute,
    setActiveQuranSurah,
  } = useApp();

  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [authMode, setAuthMode] = useState<'login' | 'signup'>(preferredAuthMode);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [signupLanguage, setSignupLanguage] = useState<AppLanguage>(prefs.language);
  const [showPassword, setShowPassword] = useState(false);
  const [localFormError, setLocalFormError] = useState<string | null>(null);

  const isUsernameUser = isUsernameAccountEmail(user?.email);
  const displayUsername = extractUsernameFromEmail(user?.email);
  const hasActiveAccount = Boolean(user && (user.emailVerified || isUsernameUser));

  useEffect(() => {
    setAuthMode(preferredAuthMode);
  }, [preferredAuthMode]);

  const switchMode = (mode: 'login' | 'signup') => {
    clearAuthError();
    setLocalFormError(null);
    setAuthMode(mode);
    setPreferredAuthMode(mode);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalFormError(null);
    const clean = normalizeUsername(username);
    if (!isValidUsername(clean)) {
      setLocalFormError('Username must be 3–24 characters using letters, numbers, ., _, or -.');
      return;
    }
    if (authMode === 'login') {
      await loginWithUsername(clean, password);
    } else {
      if (password.length < 8) {
        setLocalFormError('Password must be at least 8 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setLocalFormError('Passwords do not match. Please re-enter them.');
        return;
      }
      await registerWithUsername(name, clean, password, signupLanguage);
    }
  };

  return (
    <div className="space-y-6 pb-10">
      <section className="uc-hero-grad text-white rounded-3xl p-6 md:p-8 relative overflow-hidden">
        <div className="absolute inset-0 islamic-tile-pattern pointer-events-none" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-4">
            {user?.photoURL ? (
              <img src={user.photoURL} alt={user.displayName ?? 'Profile'} referrerPolicy="no-referrer" className="w-14 h-14 rounded-2xl object-cover border-2 border-amber-300" />
            ) : (
              <div className="w-14 h-14 rounded-2xl bg-white/15 border border-white/25 flex items-center justify-center">
                <UserIcon className="w-7 h-7 text-amber-200" />
              </div>
            )}
            <div>
              <h1 className="text-xl md:text-2xl font-bold">
                {user ? user.displayName || 'Muslim User' : 'Guest Mode'}
              </h1>
              <p className="text-xs text-emerald-100 mt-0.5">
                {user
                  ? `${displayUsername ? `@${displayUsername}` : user.email}${isAdmin ? ' · Administrator' : ''}`
                  : 'Basic Qur\'an and prayer times work without an account. Sign up with a username or Google to sync and open your wallet.'}
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {isAdmin && (
              <button
                onClick={() => setRoute('admin')}
                className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-emerald-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" /> Admin Dashboard
              </button>
            )}
            {user && (
              <button
                onClick={logout}
                className="px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Account & Language / Madhhab Settings */}
        <div className="lg:col-span-6 space-y-5">
          {hasActiveAccount && user && (
            <section className="uc-surface rounded-2xl p-5 border border-[#0B5D3B]/30 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#0B5D3B] text-amber-300 flex items-center justify-center shrink-0">
                    <Wallet className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-bold">My Digital Wallet</h2>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[10px] font-bold">
                        Active
                      </span>
                    </div>
                    <p className="text-[11px] uc-text-muted font-mono truncate">
                      ID: {user.uid.slice(0, 12)}…
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setRoute('teachers')}
                  className="px-3.5 py-2 rounded-xl uc-btn-primary text-xs font-semibold cursor-pointer shrink-0"
                >
                  Open Wallet &amp; Fund
                </button>
              </div>

              {walletLoading ? (
                <div className="text-xs uc-text-muted inline-flex items-center gap-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" /> Preparing your wallet…
                </div>
              ) : (
                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl uc-surface-alt border uc-border p-3">
                    <div className="text-[10px] uc-text-muted font-semibold">Balance</div>
                    <div className="text-sm sm:text-base font-extrabold tabular-nums mt-0.5">
                      {new Intl.NumberFormat('en-NG', {
                        style: 'currency',
                        currency: wallet?.currency || 'NGN',
                      }).format(wallet?.balance ?? 0)}
                    </div>
                  </div>
                  <div className="rounded-xl uc-surface-alt border uc-border p-3">
                    <div className="text-[10px] uc-text-muted font-semibold">Total Funded</div>
                    <div className="text-xs sm:text-sm font-bold tabular-nums mt-0.5">
                      {new Intl.NumberFormat('en-NG', {
                        style: 'currency',
                        currency: wallet?.currency || 'NGN',
                      }).format(wallet?.totalDeposited ?? 0)}
                    </div>
                  </div>
                  <div className="rounded-xl uc-surface-alt border uc-border p-3">
                    <div className="text-[10px] uc-text-muted font-semibold">Total Spent</div>
                    <div className="text-xs sm:text-sm font-bold tabular-nums mt-0.5">
                      {new Intl.NumberFormat('en-NG', {
                        style: 'currency',
                        currency: wallet?.currency || 'NGN',
                      }).format(wallet?.totalSpent ?? 0)}
                    </div>
                  </div>
                </div>
              )}
            </section>
          )}

          {user && !user.emailVerified && !isUsernameUser && (
            <section className="uc-surface rounded-2xl p-5 border border-amber-400/50 space-y-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                  <MailCheck className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-sm font-bold">Verify Your Email to Open Your Wallet</h2>
                  <p className="text-xs uc-text-muted mt-0.5">
                    We sent a verification link to <strong>{user.email}</strong>. Click the link in your inbox, then tap refresh below to activate your profile and automatically open your digital wallet (₦0.00).
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void refreshAuthUser()}
                  className="px-4 py-2 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {authLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                  I&apos;ve Verified — Refresh
                </button>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={() => void resendVerificationEmail()}
                  className="px-4 py-2 rounded-xl uc-surface-alt border uc-border text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  Resend Verification Email
                </button>
              </div>
              {authError && (
                <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 text-xs">
                  {authError}
                </div>
              )}
            </section>
          )}

          {!user && (
            <section className="uc-surface rounded-2xl p-6 space-y-4">
              {/* Clear Self Sign-Up / Sign In Tab Switcher */}
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl uc-surface-alt border uc-border">
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    authMode === 'signup' ? 'uc-btn-primary shadow-xs' : 'uc-text-muted hover:opacity-85'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" /> Create Account
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                    authMode === 'login' ? 'uc-btn-primary shadow-xs' : 'uc-text-muted hover:opacity-85'
                  }`}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Sign In
                </button>
              </div>

              <div>
                <h2 className="text-lg font-bold">
                  {authMode === 'signup' ? 'Join UMMAH CONNECT' : 'Welcome Back'}
                </h2>
                <p className="text-xs uc-text-muted mt-0.5">
                  {authMode === 'signup'
                    ? 'Create your free account with a username — your digital wallet (₦0.00 NGN) opens automatically.'
                    : 'Sign in with Google or your username and password.'}
                </p>
              </div>

              <button
                type="button"
                disabled={authLoading}
                onClick={() => void loginWithGoogle()}
                className="w-full py-2.5 px-4 rounded-xl uc-btn-primary text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {authLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                Continue with Google
              </button>

              <div className="relative text-center text-xs uc-text-muted flex items-center gap-3">
                <span className="h-px flex-1 bg-current opacity-15" />
                <span>{authMode === 'signup' ? 'or sign up with username' : 'or with username'}</span>
                <span className="h-px flex-1 bg-current opacity-15" />
              </div>

              <form onSubmit={handleAuthSubmit} className="space-y-3">
                {authMode === 'signup' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold uc-text-muted mb-1">Full Name</label>
                      <input
                        required
                        maxLength={80}
                        autoComplete="name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Ahmad Musa"
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl uc-surface-alt border uc-border"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uc-text-muted mb-1">Preferred Language</label>
                      <select
                        value={signupLanguage}
                        onChange={(e) => setSignupLanguage(e.target.value as AppLanguage)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl uc-surface-alt border uc-border"
                      >
                        <option value="en">English</option>
                        <option value="ha">Hausa</option>
                        <option value="ar">العربية (Arabic)</option>
                      </select>
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-semibold uc-text-muted mb-1">
                    Username (3–24 letters, numbers, ., _, -)
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold uc-text-muted">
                      @
                    </span>
                    <input
                      required
                      type="text"
                      minLength={3}
                      maxLength={24}
                      autoComplete="username"
                      autoCapitalize="none"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                      placeholder="e.g. ahmad_musa"
                      className="w-full pl-8 pr-3.5 py-2.5 text-sm rounded-xl uc-surface-alt border uc-border"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold uc-text-muted mb-1">
                    Password {authMode === 'signup' ? '(minimum 8 characters)' : ''}
                  </label>
                  <div className="relative">
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      minLength={authMode === 'signup' ? 8 : undefined}
                      autoComplete={authMode === 'signup' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={authMode === 'signup' ? 'Create a strong password' : 'Enter your password'}
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm rounded-xl uc-surface-alt border uc-border"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 uc-text-muted hover:opacity-80 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {authMode === 'signup' && (
                  <div>
                    <label className="block text-[11px] font-semibold uc-text-muted mb-1">Confirm Password</label>
                    <input
                      required
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter your password"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl uc-surface-alt border uc-border"
                    />
                  </div>
                )}

                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full py-2.5 rounded-xl uc-btn-primary font-bold text-sm hover:opacity-95 shadow-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-opacity"
                >
                  {authLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {authMode === 'login' ? 'Sign In with Username' : 'Create Free Account'}
                </button>
              </form>

              <div className="flex items-center justify-between text-xs uc-text-muted">
                {authMode === 'login' ? (
                  <>
                    <span className="text-[11px]">No email needed to sign in.</span>
                    <button
                      type="button"
                      onClick={() => switchMode('signup')}
                      className="font-semibold uc-gold-text hover:underline cursor-pointer"
                    >
                      New here? Sign Up
                    </button>
                  </>
                ) : (
                  <span className="text-[11px]">
                    New accounts open a ₦0.00 wallet immediately and keep standard member permissions.
                  </span>
                )}
              </div>

              {(localFormError || authError) && (
                <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/40 text-amber-800 dark:text-amber-200 text-xs space-y-2.5">
                  <div>{localFormError || authError}</div>
                  {authError && authError.includes('Firebase Console') && (
                    <div className="flex flex-wrap gap-2">
                      <a
                        href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Sign-in Providers
                      </a>
                      <a
                        href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-lg bg-amber-200/80 hover:bg-amber-200 text-slate-950 font-bold inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" /> Auth Settings
                      </a>
                      <button
                        type="button"
                        disabled={authLoading}
                        onClick={() => void loginWithGoogle()}
                        className="px-3 py-1.5 rounded-lg uc-btn-primary font-bold cursor-pointer disabled:opacity-60"
                      >
                        Use Google Sign-In Now
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Language, Madhhab & Install */}
          <section className="uc-surface rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold">Preferences</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uc-text-muted mb-1">Language</label>
                <select
                  value={prefs.language}
                  onChange={(e) => updatePrefs({ language: e.target.value as AppLanguage })}
                  className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
                >
                  <option value="en">English</option>
                  <option value="ha">Hausa</option>
                  <option value="ar">العربية (Arabic)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uc-text-muted mb-1">Preferred Madhhab</label>
                <select
                  value={prefs.madhhab}
                  onChange={(e) => updatePrefs({ madhhab: e.target.value as typeof prefs.madhhab })}
                  className="w-full px-3 py-2 text-sm rounded-xl uc-surface-alt border uc-border"
                >
                  <option value="maliki">Maliki (Nigeria Standard)</option>
                  <option value="hanafi">Hanafi</option>
                  <option value="shafii">Shafi'i</option>
                  <option value="hanbali">Hanbali</option>
                  <option value="standard">General Sunni Majority</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uc-text-muted mb-1">Arabic Font Size ({prefs.arabicFontSize}px)</label>
                <input
                  type="range"
                  min={20}
                  max={48}
                  value={prefs.arabicFontSize}
                  onChange={(e) => updatePrefs({ arabicFontSize: Number(e.target.value) })}
                  className="w-full accent-[#0B5D3B]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uc-text-muted mb-1">Translation Size ({prefs.translationFontSize}px)</label>
                <input
                  type="range"
                  min={13}
                  max={24}
                  value={prefs.translationFontSize}
                  onChange={(e) => updatePrefs({ translationFontSize: Number(e.target.value) })}
                  className="w-full accent-[#0B5D3B]"
                />
              </div>
            </div>

            {!isInstalled && (isInstallable || isIOS) && (
              <div className="pt-4 border-t uc-border">
                {isInstallable ? (
                  <button
                    onClick={install}
                    className="px-4 py-2.5 rounded-xl uc-btn-primary text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Download className="w-4 h-4" /> Install UMMAH CONNECT App (PWA)
                  </button>
                ) : (
                  <p className="text-xs uc-text-muted">
                    To install on iPhone/iPad: tap <strong>Share</strong> in Safari, then choose <strong>Add to Home Screen</strong>.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Themes */}
          <section className="uc-surface rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Palette className="w-5 h-5 uc-gold-text" /> Themes (8 Presets)
            </h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {THEME_PRESETS.map((preset) => {
                const active = preset.id === prefs.themeId;
                return (
                  <button
                    key={preset.id}
                    onClick={() => updatePrefs({ themeId: preset.id })}
                    className={`p-3 rounded-xl text-left border transition-all cursor-pointer ${
                      active ? 'ring-2 ring-amber-500 border-transparent uc-surface-alt' : 'uc-border hover:opacity-90'
                    }`}
                  >
                    <div className="flex gap-1 mb-2">
                      {preset.swatch.map((col, idx) => (
                        <span key={idx} className="w-4 h-4 rounded-full border border-black/10" style={{ backgroundColor: col }} />
                      ))}
                    </div>
                    <div className="text-[11px] font-semibold leading-tight">
                      {prefs.language === 'ha' ? preset.nameHa : prefs.language === 'ar' ? preset.nameAr : preset.name}
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Saved Bookmarks & Calculations */}
        <div className="lg:col-span-6 space-y-5">
          <section className="uc-surface rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold flex items-center gap-2">
              <Bookmark className="w-5 h-5 uc-gold-text" /> Saved Qur'an Verses ({bookmarks.length})
            </h2>
            {bookmarks.length === 0 ? (
              <p className="text-sm uc-text-muted">No saved verses yet. Bookmark verses from the Qur'an Reader.</p>
            ) : (
              <div className="divide-y uc-border max-h-80 overflow-y-auto pr-1">
                {bookmarks.map((bm) => (
                  <div key={bm.id} className="py-3 flex items-start justify-between gap-3">
                    <button
                      onClick={() => {
                        setActiveQuranSurah(bm.surahNumber);
                        setRoute('quran');
                      }}
                      className="text-left flex-1 min-w-0 cursor-pointer"
                    >
                      <div className="text-xs font-semibold uc-gold-text">{bm.surahName} {bm.surahNumber}:{bm.ayahNumber}</div>
                      <p className="font-arabic text-lg text-right mt-1 truncate" dir="rtl">{bm.arabicText}</p>
                      {bm.note && <p className="text-xs uc-text-muted mt-0.5 italic">{bm.note}</p>}
                    </button>
                    <button onClick={() => removeBookmark(bm.id)} className="p-1.5 rounded-lg uc-surface-alt uc-text-muted cursor-pointer">
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="uc-surface rounded-2xl p-6 space-y-3">
            <h2 className="text-lg font-bold">Saved Calculations ({calculations.length})</h2>
            {calculations.length === 0 ? (
              <p className="text-sm uc-text-muted">Save Inheritance (Ilm al-Fara'id) or Zakat calculations to revisit them anytime.</p>
            ) : (
              <div className="divide-y uc-border max-h-80 overflow-y-auto pr-1">
                {calculations.map((c) => (
                  <div key={c.id} className="py-3">
                    <div className="flex items-center justify-between text-xs uc-text-muted">
                      <span className="font-semibold capitalize uc-gold-text">{c.type}</span>
                      <span className="font-mono-num">{c.currency} {c.totalValue.toLocaleString()}</span>
                    </div>
                    <div className="text-sm font-semibold mt-0.5">{c.title}</div>
                    <p className="text-xs uc-text-muted mt-0.5">{c.resultSummary}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
