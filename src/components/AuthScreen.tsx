import React, { useState } from 'react';
import { BarChart3, ShieldCheck, Lock, UserPlus, LogIn } from 'lucide-react';
import { signInWithPopup } from 'firebase/auth';
import { auth, googleProvider } from '../services/firebase';
import { loginLocalUser, LocalSession, registerLocalUser } from '../services/cryptoAuth';

interface AuthScreenProps {
  onLocalLoginSuccess: (session: LocalSession) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onLocalLoginSuccess }) => {
  const [localTab, setLocalTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState('');
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [loadingLocal, setLoadingLocal] = useState(false);

  const handleGoogleSignIn = async () => {
    setError('');
    setLoadingGoogle(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google Sign-In could not be completed.';
      setError(msg);
    } finally {
      setLoadingGoogle(false);
    }
  };

  const handleLocalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoadingLocal(true);
    try {
      const session =
        localTab === 'register'
          ? await registerLocalUser(email, password, displayName)
          : await loginLocalUser(email, password);
      onLocalLoginSuccess(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoadingLocal(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F4F5FA] flex flex-col justify-center items-center p-4 sm:p-8">
      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 bg-white border border-[#E2E5F0] rounded-2xl overflow-hidden shadow-sm">
        {/* Left brand & value summary */}
        <div className="bg-[#1F1B3A] text-white p-8 sm:p-10 flex flex-col justify-between gap-8">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#FF6B4A] flex items-center justify-center">
                <BarChart3 className="w-5 h-5 text-white" />
              </div>
              <span className="text-xl font-bold font-display tracking-tight">MarketMate AI</span>
            </div>

            <div className="space-y-3">
              <h1 className="text-2xl sm:text-3xl font-bold font-display leading-tight text-balance">
                Clear digital marketing analytics for IT teams and agencies.
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Organize client workspaces, track real KPIs with honest formulas, control campaign budgets, and export printable multi-page company analysis reports.
              </p>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-white/15 text-xs text-slate-300">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="w-4 h-4 text-[#2EC4B6] shrink-0" />
              <span>Private per-account workspaces synced to Cloud Firestore</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Lock className="w-4 h-4 text-[#2EC4B6] shrink-0" />
              <span>Optional local device accounts protected with Web Crypto hashing</span>
            </div>
          </div>
        </div>

        {/* Right authentication controls */}
        <div className="p-8 sm:p-10 flex flex-col justify-center space-y-6">
          <div className="space-y-1">
            <h2 className="text-xl font-bold font-display text-[#1F1B3A]">Sign in to MarketMate AI</h2>
            <p className="text-sm text-[#5A5D76]">
              Use Google Sign-In to sync across devices, or create a local device account.
            </p>
          </div>

          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-[#FF6B4A]/10 border border-[#FF6B4A]/30 text-sm text-[#1F1B3A]"
            >
              {error}
            </div>
          )}

          <button
            type="button"
            onClick={handleGoogleSignIn}
            disabled={loadingGoogle}
            className="w-full flex items-center justify-center gap-3 px-4 py-3 rounded-lg bg-[#1F1B3A] text-white text-sm font-semibold hover:bg-[#2d2852] disabled:opacity-60 transition-colors cursor-pointer"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#FFFFFF"
                d="M21.35 11.1H12v3.2h5.35c-.25 1.45-1.5 4.25-5.35 4.25-3.22 0-5.85-2.66-5.85-5.95s2.63-5.95 5.85-5.95c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.69 4.1 14.56 3.2 12 3.2 7.03 3.2 3 7.23 3 12.2s4.03 9 9 9c5.2 0 8.64-3.65 8.64-8.8 0-.59-.07-1.04-.15-1.3z"
              />
            </svg>
            {loadingGoogle ? 'Connecting with Google...' : 'Continue with Google'}
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-[#E2E5F0]" />
            <span className="flex-shrink mx-3 text-xs text-[#5A5D76]">Or local device account</span>
            <div className="flex-grow border-t border-[#E2E5F0]" />
          </div>

          <div className="flex p-1 bg-[#F4F5FA] rounded-lg border border-[#E2E5F0]">
            <button
              type="button"
              onClick={() => {
                setLocalTab('login');
                setError('');
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                localTab === 'login' ? 'bg-white text-[#1F1B3A] shadow-sm' : 'text-[#5A5D76]'
              }`}
            >
              Local Login
            </button>
            <button
              type="button"
              onClick={() => {
                setLocalTab('register');
                setError('');
              }}
              className={`flex-1 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                localTab === 'register' ? 'bg-white text-[#1F1B3A] shadow-sm' : 'text-[#5A5D76]'
              }`}
            >
              Create Local Account
            </button>
          </div>

          <form onSubmit={handleLocalSubmit} className="space-y-3.5">
            {localTab === 'register' && (
              <div>
                <label className="block text-xs font-medium text-[#1F1B3A] mb-1">
                  Your name or team
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Priya Sharma"
                  className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1F1B3A]"
                  required
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.com"
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1F1B3A]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#1F1B3A] mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="At least 6 characters"
                className="w-full px-3 py-2 rounded-lg border border-[#E2E5F0] text-sm focus:outline-none focus:ring-2 focus:ring-[#1F1B3A]"
                required
                minLength={6}
              />
            </div>

            <button
              type="submit"
              disabled={loadingLocal}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border border-[#1F1B3A] text-[#1F1B3A] text-sm font-semibold hover:bg-[#1F1B3A] hover:text-white transition-colors disabled:opacity-60 cursor-pointer"
            >
              {localTab === 'register' ? (
                <>
                  <UserPlus className="w-4 h-4" />
                  {loadingLocal ? 'Creating account...' : 'Create local account'}
                </>
              ) : (
                <>
                  <LogIn className="w-4 h-4" />
                  {loadingLocal ? 'Signing in...' : 'Sign in locally'}
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
