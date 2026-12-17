import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Clock, Edit3, HelpCircle, Lock, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { GeniusPieLogo } from '../../components/auth/GeniusPieLogo';

export const OtpVerificationView: React.FC = () => {
  const {
    user,
    pendingIdentifier,
    pendingMobile,
    devOtpPreview,
    verifyOtp,
    resendOtp,
    logout
  } = useAuth();

  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [secondsLeft, setSecondsLeft] = useState<number>(600);
  const [parentalConsentConfirmed, setParentalConsentConfirmed] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(false);
  const [resending, setResending] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  const isMinor = typeof user?.age === 'number' && user.age < 18;

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const formatTimer = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const rem = secs % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
  };

  const handleDigitChange = (index: number, value: string) => {
    const clean = value.replace(/\D/g, '');
    if (!clean) {
      const next = [...digits];
      next[index] = '';
      setDigits(next);
      return;
    }

    if (clean.length > 1) {
      const split = clean.slice(0, 6).split('');
      const next = ['', '', '', '', '', ''];
      split.forEach((d, i) => {
        next[i] = d;
      });
      setDigits(next);
      const focusIdx = Math.min(split.length, 5);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    const next = [...digits];
    next[index] = clean;
    setDigits(next);
    if (index < 5) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const code = digits.join('');
    if (!/^\d{6}$/.test(code)) {
      setError('Please enter all 6 digits of your verification code.');
      return;
    }
    if (isMinor && !parentalConsentConfirmed) {
      setError('Guardian consent confirmation is required for learners under 18.');
      return;
    }

    setLoading(true);
    try {
      await verifyOtp(code, parentalConsentConfirmed);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed. Please check the code.');
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setInfo(null);
    setResending(true);
    try {
      await resendOtp();
      setSecondsLeft(600);
      setInfo('A new 6-digit verification code has been issued.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend OTP.');
    } finally {
      setResending(false);
    }
  };

  const fillDevOtp = () => {
    if (!devOtpPreview) return;
    setDigits(devOtpPreview.slice(0, 6).split(''));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-violet-50/70 via-white to-sky-50/60 flex flex-col items-center justify-center px-4 py-10 font-sans text-slate-800">
      <div className="mb-6">
        <GeniusPieLogo showDomain={true} size="md" />
      </div>

      <div className="w-full max-w-md bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-200/50 p-7 sm:p-8 text-center">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-violet-50 border border-violet-100 flex items-center justify-center relative mb-4">
          <ShieldCheck className="w-7 h-7 text-violet-600" />
          <span className="w-3.5 h-3.5 rounded-full bg-amber-400 border-2 border-white absolute -top-1 -right-1" />
        </div>

        <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Verify your account
        </h1>
        <p className="mt-2 text-xs text-slate-500 leading-relaxed">
          We sent a 6-digit verification code to{' '}
          <span className="font-semibold text-slate-800">{pendingIdentifier || user?.email}</span>
          {pendingMobile ? (
            <>
              {' '}and <span className="font-semibold text-slate-800">{pendingMobile}</span>
            </>
          ) : null}
        </p>

        {devOtpPreview && (
          <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-indigo-50 border border-indigo-200 text-left flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-indigo-600">
                Dev Verification Preview
              </p>
              <p className="text-xs font-mono font-bold text-indigo-900 tracking-widest mt-0.5">
                {devOtpPreview}
              </p>
            </div>
            <button
              type="button"
              onClick={fillDevOtp}
              className="px-2.5 py-1.5 rounded-lg bg-indigo-600 text-white text-[11px] font-semibold hover:bg-indigo-700"
            >
              Auto-fill
            </button>
          </div>
        )}

        {error && (
          <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700 text-left">
            {error}
          </div>
        )}

        {info && (
          <div className="mt-4 px-3.5 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-700 text-left">
            {info}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6">
          <div className="flex items-center justify-center gap-2.5">
            {digits.map((digit, index) => (
              <input
                key={index}
                ref={(el) => {
                  inputRefs.current[index] = el;
                }}
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={digit}
                onChange={(e) => handleDigitChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                aria-label={`OTP digit ${index + 1}`}
                className="w-11 h-13 sm:w-12 sm:h-14 text-center text-lg font-extrabold text-slate-900 rounded-xl border border-slate-200 bg-violet-50/40 focus:bg-white focus:border-violet-600 focus:ring-2 focus:ring-violet-200 outline-none transition-all"
              />
            ))}
          </div>

          <div className="mt-3 inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
            <Clock className="w-3.5 h-3.5 text-teal-600" />
            <span>
              {secondsLeft > 0
                ? `Code expires in ${formatTimer(secondsLeft)}`
                : 'Code expired — please request a new OTP'}
            </span>
          </div>

          {isMinor && (
            <label className="mt-4 flex items-start gap-2 text-left p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 cursor-pointer">
              <input
                type="checkbox"
                checked={parentalConsentConfirmed}
                onChange={(e) => setParentalConsentConfirmed(e.target.checked)}
                className="mt-0.5 rounded border-amber-400 text-violet-600 focus:ring-violet-500"
              />
              <span>
                Guardian Consent (Under 18): A parent or legal guardian approves this account verification and personalized assessment profile.
              </span>
            </label>
          )}

          <div className="mt-4 text-xs text-slate-500">
            Didn&apos;t receive the code?{' '}
            <button
              type="button"
              disabled={resending}
              onClick={handleResend}
              className="font-bold text-violet-600 hover:text-violet-700 disabled:opacity-50"
            >
              {resending ? 'Sending...' : 'Resend OTP'}
            </button>
          </div>

          <div className="mt-2 text-xs text-slate-500 flex items-center justify-center gap-1">
            <Edit3 className="w-3.5 h-3.5" />
            <span>Incorrect contact details?</span>
            <button
              type="button"
              onClick={logout}
              className="font-semibold text-slate-700 underline hover:text-violet-700"
            >
              Change credentials
            </button>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-6 w-full py-3 px-4 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-semibold text-sm shadow-lg shadow-violet-200 flex items-center justify-center gap-2 disabled:opacity-60 transition-all"
          >
            {loading ? 'Verifying...' : 'Verify & Continue'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-5 rounded-xl bg-slate-50 border border-slate-200/70 px-3.5 py-2.5 flex items-center justify-between text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
            Check spam folder or firewall filters.
          </span>
          <span className="font-semibold text-violet-600">Contact Support</span>
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-400">
        <span className="inline-flex items-center gap-1">
          <Lock className="w-3 h-3" /> End-to-End Encrypted
        </span>
        <span>•</span>
        <span>Verified Onboarding</span>
        <span>•</span>
        <span>Zero-Trust Protocol</span>
      </div>
    </div>
  );
};
