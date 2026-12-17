import React, { useState } from 'react';
import { Eye, EyeOff, Lock, Mail, ArrowRight, Sparkles, Star } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { GeniusPieLogo } from '../../components/auth/GeniusPieLogo';

export const LoginView: React.FC = () => {
  const { login, setAuthScreen } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [googleNotice, setGoogleNotice] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await login(identifier.trim(), password, rememberMe);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-violet-50/40 to-indigo-50/50 flex flex-col justify-between font-sans text-slate-800">
      {/* Top Bar */}
      <header className="w-full max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
        <GeniusPieLogo showDomain={false} size="md" />
        <div className="flex items-center gap-5 text-xs font-medium text-slate-500">
          <span className="hidden sm:inline hover:text-slate-800 cursor-pointer">Help Center</span>
          <span className="hidden sm:inline hover:text-slate-800 cursor-pointer">Language</span>
          <div className="w-7 h-7 rounded-full bg-violet-600 text-white flex items-center justify-center text-[11px] font-bold">
            GP
          </div>
        </div>
      </header>

      {/* Main Split Card */}
      <main className="flex-1 flex items-center justify-center px-4 py-6">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Form Card */}
          <div className="lg:col-span-5 bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-200/50 p-7 sm:p-8">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-50 border border-violet-100 text-[10px] font-bold tracking-wider uppercase text-violet-700 mb-4">
              <Sparkles className="w-3 h-3" />
              AI-Powered Aptitude Intelligence
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight leading-tight">
              Welcome back to Genius Pie
            </h1>
            <p className="mt-2 text-xs sm:text-sm text-slate-500">
              Log in to continue your personalized learning and career journey.
            </p>

            {/* Google Button Placeholder */}
            <button
              type="button"
              onClick={() => setGoogleNotice(true)}
              className="mt-5 w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 text-xs sm:text-sm font-semibold text-slate-700 transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6v3h3.8c2.2-2.1 3.6-5.1 3.6-8.8z" />
                <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.8-3c-1.1.7-2.5 1.2-4.2 1.2-3.2 0-5.9-2.2-6.9-5.1H1.2v3.1C3.2 21.3 7.3 24 12 24z" />
                <path fill="#FBBC05" d="M5.1 14.2c-.2-.7-.4-1.4-.4-2.2s.1-1.5.4-2.2V6.7H1.2C.4 8.3 0 10.1 0 12s.4 3.7 1.2 5.3l3.9-3.1z" />
                <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.5-3.5C18 1.1 15.2 0 12 0 7.3 0 3.2 2.7 1.2 6.7l3.9 3.1c1-2.9 3.7-5 6.9-5z" />
              </svg>
              Continue with Google
            </button>

            {googleNotice && (
              <div className="mt-2.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                Google OAuth is not configured in this environment. Please sign in or sign up with your email/mobile and password below.
              </div>
            )}

            <div className="my-5 flex items-center gap-3">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                or continue with email/phone
              </span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email or mobile number
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="e.g. alex@example.com or +91 9876543210"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-200 outline-none text-sm transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your security password"
                    className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-200 outline-none text-sm transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex items-center gap-2 text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                  />
                  Remember me
                </label>
                <span className="font-semibold text-violet-600 hover:text-violet-700 cursor-pointer">
                  Forgot password?
                </span>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-semibold text-sm shadow-lg shadow-violet-200 flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
              >
                {loading ? 'Signing in...' : 'Sign In to Genius Pie'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <p className="mt-5 text-center text-xs text-slate-500">
              Don&apos;t have an account?{' '}
              <button
                type="button"
                onClick={() => setAuthScreen('register')}
                className="font-bold text-violet-600 hover:text-violet-700"
              >
                Sign up for free
              </button>
            </p>
          </div>

          {/* Right Artwork & Stats Panel */}
          <div className="lg:col-span-7 hidden lg:block">
            <div className="rounded-3xl bg-gradient-to-br from-indigo-950 via-violet-900 to-indigo-900 p-6 shadow-2xl shadow-indigo-200/60 text-white relative overflow-hidden">
              <div className="flex items-center justify-between mb-4">
                <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur text-[11px] font-semibold border border-white/15">
                  AI Aptitude Mapping
                </span>
                <span className="px-3 py-1 rounded-full bg-white/10 backdrop-blur text-[11px] font-semibold border border-white/15">
                  Career Roadmaps
                </span>
              </div>

              {/* Stylized Isometric Skill Graph Visual */}
              <div className="my-4 rounded-2xl bg-gradient-to-br from-violet-800/60 to-indigo-950/80 border border-white/10 p-6 relative min-h-[260px] flex flex-col justify-between">
                <div className="grid grid-cols-3 gap-4 items-center">
                  <div className="rounded-2xl bg-white/10 p-4 border border-white/15">
                    <div className="w-8 h-8 rounded-lg bg-cyan-400/20 text-cyan-300 flex items-center justify-center font-bold text-xs mb-2">
                      IQ
                    </div>
                    <p className="text-xs font-semibold text-white">Logical Reasoning</p>
                    <p className="text-[11px] text-indigo-200 mt-0.5">Adaptive Blueprint</p>
                  </div>
                  <div className="rounded-2xl bg-gradient-to-br from-violet-500/40 to-indigo-500/40 p-5 border border-violet-300/30 text-center shadow-lg">
                    <div className="text-2xl font-black text-white">GP</div>
                    <p className="text-[11px] font-semibold text-violet-100 mt-1">
                      Unified Education OS
                    </p>
                  </div>
                  <div className="rounded-2xl bg-white/10 p-4 border border-white/15">
                    <div className="w-8 h-8 rounded-lg bg-amber-400/20 text-amber-300 flex items-center justify-center font-bold text-xs mb-2">
                      KG
                    </div>
                    <p className="text-xs font-semibold text-white">Scholarship Graph</p>
                    <p className="text-[11px] text-indigo-200 mt-0.5">Verified Deadlines</p>
                  </div>
                </div>

                <div className="mt-5 flex items-center justify-between rounded-xl bg-slate-950/60 border border-white/10 px-4 py-3">
                  <div>
                    <p className="text-sm font-bold text-white">250,000+ Active Learners</p>
                    <p className="text-[11px] text-indigo-200">
                      Discovering potential through tailored AI guidance
                    </p>
                  </div>
                  <div className="flex items-center gap-1 text-amber-400 text-xs font-bold">
                    <Star className="w-3.5 h-3.5 fill-amber-400" />
                    <span>4.9/5</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 mt-4">
                <div className="rounded-2xl bg-white text-slate-900 p-4 text-center">
                  <div className="text-xl font-extrabold text-violet-700">98%</div>
                  <div className="text-[11px] font-medium text-slate-500 mt-0.5">Skill Accuracy</div>
                </div>
                <div className="rounded-2xl bg-white text-slate-900 p-4 text-center">
                  <div className="text-xl font-extrabold text-violet-700">3.2x</div>
                  <div className="text-[11px] font-medium text-slate-500 mt-0.5">Faster Mastery</div>
                </div>
                <div className="rounded-2xl bg-white text-slate-900 p-4 text-center">
                  <div className="text-xl font-extrabold text-violet-700">140+</div>
                  <div className="text-[11px] font-medium text-slate-500 mt-0.5">Institutions</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full max-w-6xl mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
        <span>© {new Date().getFullYear()} Genius Pie Inc. All rights reserved.</span>
        <div className="flex items-center gap-4">
          <span>Privacy Policy</span>
          <span>Terms of Service</span>
          <span>Support</span>
        </div>
      </footer>
    </div>
  );
};
