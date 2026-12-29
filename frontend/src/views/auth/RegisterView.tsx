import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  ShieldCheck,
  Sparkles,
  User,
  Award,
  Compass,
  Brain
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ApiClientError } from '../../api/unified-os.api';
import { GeniusPieLogo } from '../../components/auth/GeniusPieLogo';

export const RegisterView: React.FC = () => {
  const { register, setAuthScreen } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobileNumber, setMobileNumber] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [googleNotice, setGoogleNotice] = useState(false);

  const passwordChecks = [
    { id: 'len', label: '8+ chars', met: password.length >= 8 },
    { id: 'upper', label: 'Uppercase (A–Z)', met: /[A-Z]/.test(password) },
    { id: 'lower', label: 'Lowercase (a–z)', met: /[a-z]/.test(password) },
    { id: 'num', label: 'Number (0–9)', met: /\d/.test(password) },
    { id: 'sym', label: 'Symbol (!@#$...)', met: /[^A-Za-z0-9]/.test(password) }
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setFieldErrors({});

    const missingPwRules = passwordChecks.filter((c) => !c.met).map((c) => c.label);
    if (missingPwRules.length > 0) {
      setFieldErrors({
        password: `Password requires: ${missingPwRules.join(', ')}.`
      });
      return;
    }
    if (password !== confirmPassword) {
      setFieldErrors({ confirmPassword: 'Passwords do not match.' });
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the Terms of Service and Privacy Policy.');
      return;
    }

    setLoading(true);
    try {
      const formattedMobile = mobileNumber.trim().startsWith('+')
        ? mobileNumber.trim()
        : `+91${mobileNumber.trim()}`;
      await register({
        fullName: fullName.trim(),
        email: email.trim().toLowerCase(),
        mobileNumber: formattedMobile,
        password,
        acceptedTerms
      });
    } catch (err) {
      if (err instanceof ApiClientError && Array.isArray(err.details) && err.details.length > 0) {
        const mapped: Record<string, string> = {};
        for (const item of err.details as Array<{ field?: string; message?: string }>) {
          if (item?.field && item?.message) {
            mapped[item.field] = mapped[item.field]
              ? `${mapped[item.field]} • ${item.message}`
              : item.message;
          }
        }
        if (Object.keys(mapped).length > 0) {
          setFieldErrors(mapped);
          return;
        }
      }
      setError(err instanceof Error ? err.message : 'Registration failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-violet-50/40 to-indigo-50/50 flex flex-col justify-between font-sans text-slate-800">
      <header className="w-full max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
        <GeniusPieLogo showDomain={false} size="md" />
        <div className="flex items-center gap-5 text-xs font-medium text-slate-500">
          <span className="hidden sm:inline">Help Center</span>
          <span className="hidden sm:inline">Language</span>
          <div className="w-7 h-7 rounded-full bg-violet-600 text-white flex items-center justify-center text-[11px] font-bold">
            GP
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-6">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Left Registration Card */}
          <div className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-200/50 p-7 sm:p-8">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-50 border border-violet-100 text-[10px] font-bold tracking-wider uppercase text-violet-700 mb-3">
              <Sparkles className="w-3 h-3" />
              AI-Powered Journey
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Join Genius Pie
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-500">
              Unlock personalized assessments, career discovery, and educational opportunities tailored to your ambitions.
            </p>

            <button
              type="button"
              onClick={() => setGoogleNotice(true)}
              className="mt-4 w-full flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 text-xs sm:text-sm font-semibold text-slate-700 transition-colors"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5c-.3 1.5-1.1 2.8-2.4 3.6v3h3.8c2.2-2.1 3.6-5.1 3.6-8.8z" />
                <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.8-3c-1.1.7-2.5 1.2-4.2 1.2-3.2 0-5.9-2.2-6.9-5.1H1.2v3.1C3.2 21.3 7.3 24 12 24z" />
                <path fill="#FBBC05" d="M5.1 14.2c-.2-.7-.4-1.4-.4-2.2s.1-1.5.4-2.2V6.7H1.2C.4 8.3 0 10.1 0 12s.4 3.7 1.2 5.3l3.9-3.1z" />
                <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.5-3.5C18 1.1 15.2 0 12 0 7.3 0 3.2 2.7 1.2 6.7l3.9 3.1c1-2.9 3.7-5 6.9-5z" />
              </svg>
              Sign up with Google
            </button>

            {googleNotice && (
              <div className="mt-2.5 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800">
                Google OAuth is not configured in this environment. Please create your account below.
              </div>
            )}

            <div className="my-4 flex items-center gap-3">
              <div className="flex-1 h-px bg-slate-200" />
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                or continue with email
              </span>
              <div className="flex-1 h-px bg-slate-200" />
            </div>

            {error && (
              <div className="mb-4 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">Full Name</label>
                  <span className="text-[10px] text-slate-400">First and last name</span>
                </div>
                <div className="relative">
                  <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Alex Morgan"
                    className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border bg-slate-50/60 focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-200 outline-none text-sm ${
                      fieldErrors.fullName ? 'border-red-300' : 'border-slate-200'
                    }`}
                  />
                </div>
                {fieldErrors.fullName && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{fieldErrors.fullName}</p>
                )}
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-slate-700">Email Address</label>
                  <span className="text-[10px] text-slate-400">Work, academic, or personal</span>
                </div>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@university.edu"
                    className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border bg-slate-50/60 focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-200 outline-none text-sm ${
                      fieldErrors.email ? 'border-red-300' : 'border-slate-200'
                    }`}
                  />
                </div>
                {fieldErrors.email && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Mobile Number
                </label>
                <div className="flex gap-2">
                  <div className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 flex items-center">
                    +91
                  </div>
                  <div className="relative flex-1">
                    <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="tel"
                      required
                      value={mobileNumber}
                      onChange={(e) => setMobileNumber(e.target.value)}
                      placeholder="98765 43210"
                      className={`w-full pl-10 pr-3.5 py-2.5 rounded-xl border bg-slate-50/60 focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-200 outline-none text-sm ${
                        fieldErrors.mobileNumber ? 'border-red-300' : 'border-slate-200'
                      }`}
                    />
                  </div>
                </div>
                {fieldErrors.mobileNumber && (
                  <p className="mt-1 text-[11px] font-medium text-red-600">
                    {fieldErrors.mobileNumber}
                  </p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-semibold text-slate-700">Password</label>
                    <span className="text-[10px] font-semibold text-violet-600 bg-violet-50 px-1.5 py-0.5 rounded">
                      Min 8 chars
                    </span>
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-9 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-200 outline-none text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Confirm Password
                  </label>
                  <div className="relative">
                    <ShieldCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showConfirm ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-9 pr-9 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-200 outline-none text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400"
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <p className="mt-1 text-[11px] font-medium text-red-600">
                      {fieldErrors.confirmPassword}
                    </p>
                  )}
                </div>
              </div>

              {/* Password Complexity Checklist & Field Error */}
              <div className="space-y-1.5">
                <div className="flex flex-wrap gap-1.5">
                  {passwordChecks.map((rule) => (
                    <span
                      key={rule.id}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors ${
                        rule.met
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-slate-50 border-slate-200 text-slate-500'
                      }`}
                    >
                      <Check
                        className={`w-3 h-3 ${rule.met ? 'text-emerald-600' : 'text-slate-300'}`}
                      />
                      <span>{rule.label}</span>
                    </span>
                  ))}
                </div>
                {fieldErrors.password && (
                  <p className="text-[11px] font-medium text-red-600">{fieldErrors.password}</p>
                )}
              </div>

              <label className="flex items-start gap-2.5 text-[11px] text-slate-600 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={acceptedTerms}
                  onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 rounded border-slate-300 text-violet-600 focus:ring-violet-500"
                />
                <span>
                  I agree to the <span className="text-violet-600 font-semibold">Terms of Service</span> and{' '}
                  <span className="text-violet-600 font-semibold">Privacy Policy</span>, and consent to receiving learning milestones and assessment updates.
                </span>
              </label>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-semibold text-sm shadow-lg shadow-violet-200 flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
              >
                {loading ? 'Creating Account...' : 'Create Account'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <p className="mt-4 text-center text-xs text-slate-500">
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => setAuthScreen('login')}
                className="font-bold text-violet-600 hover:text-violet-700"
              >
                Log in
              </button>
            </p>
          </div>

          {/* Right Cognitive Graph & Benefits */}
          <div className="lg:col-span-5 hidden lg:flex flex-col gap-4">
            <div className="rounded-3xl bg-gradient-to-br from-indigo-950 via-violet-900 to-indigo-900 p-5 text-white shadow-xl">
              <div className="rounded-2xl bg-white/10 border border-white/15 p-5 min-h-[160px] flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold tracking-wider uppercase text-cyan-300">
                    Cognitive Skill Graph
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 text-[10px] font-bold">
                    Live Blueprint
                  </span>
                </div>
                <div className="my-3 text-sm text-indigo-100">
                  Adaptive assessments map your cognitive strengths directly to verified scholarships and university admissions.
                </div>
                <div className="flex items-center justify-between text-xs pt-2 border-t border-white/10">
                  <span className="font-semibold">4.9 / 5.0</span>
                  <span className="text-indigo-200">Top-tier learner cohort</span>
                </div>
              </div>
            </div>

            <div className="text-xs font-bold text-slate-700 px-1">Why learn with Genius Pie?</div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-start gap-3 shadow-sm">
              <div className="w-9 h-9 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
                <Brain className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900">Adaptive Assessments</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Structured evaluations map your logical, spatial, and quantitative strengths.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-start gap-3 shadow-sm">
              <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                <Compass className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900">Career & Admissions Guidance</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Direct pathways to global universities, intake timelines, and personalized roadmaps.
                </p>
              </div>
            </div>

            <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-start gap-3 shadow-sm">
              <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                <Award className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-bold text-slate-900">Scholarship Matching</h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Deterministic eligibility matching against verified national and international grants.
                </p>
              </div>
            </div>
          </div>
        </div>
      </main>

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
