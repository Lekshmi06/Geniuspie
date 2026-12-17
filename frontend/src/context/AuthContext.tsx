import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type {
  AuthUserDTO,
  OnboardingProfileInput,
  RegisterInput,
  StudentProfileDTO
} from '@geniuspie/shared';
import {
  fetchAuthMe,
  getStoredAuthToken,
  loginUser,
  registerUser,
  requestOtpCode,
  saveOnboarding,
  setStoredAuthToken,
  setUnauthorizedHandler,
  verifyOtpCode
} from '../api/unified-os.api';

export type AuthScreen = 'login' | 'register' | 'otp' | 'onboarding' | 'app';

interface AuthContextValue {
  user: AuthUserDTO | null;
  profile: StudentProfileDTO | null;
  isBootstrapping: boolean;
  authScreen: AuthScreen;
  pendingIdentifier: string;
  pendingMobile: string;
  devOtpPreview: string | null;
  setAuthScreen: (screen: AuthScreen) => void;
  login: (identifier: string, password: string, rememberMe?: boolean) => Promise<void>;
  register: (payload: RegisterInput) => Promise<void>;
  verifyOtp: (otp: string, parentalConsentConfirmed?: boolean) => Promise<void>;
  resendOtp: () => Promise<void>;
  completeOnboarding: (payload: OnboardingProfileInput) => Promise<void>;
  refreshMe: () => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUserDTO | null>(null);
  const [profile, setProfile] = useState<StudentProfileDTO | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState<boolean>(true);
  const [authScreen, setAuthScreen] = useState<AuthScreen>('login');
  const [pendingIdentifier, setPendingIdentifier] = useState<string>('');
  const [pendingMobile, setPendingMobile] = useState<string>('');
  const [devOtpPreview, setDevOtpPreview] = useState<string | null>(null);

  const logout = useCallback(() => {
    setStoredAuthToken(null);
    setUser(null);
    setProfile(null);
    setPendingIdentifier('');
    setPendingMobile('');
    setDevOtpPreview(null);
    setAuthScreen('login');
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      logout();
    });
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const resolveScreenForUser = useCallback((u: AuthUserDTO): AuthScreen => {
    if (!u.isVerified) return 'otp';
    if (!u.onboardingCompleted) return 'onboarding';
    return 'app';
  }, []);

  const refreshMe = useCallback(async () => {
    const token = getStoredAuthToken();
    if (!token) {
      setIsBootstrapping(false);
      setAuthScreen('login');
      return;
    }

    try {
      const me = await fetchAuthMe();
      setUser(me.user);
      setProfile(me.profile);
      setPendingIdentifier(me.user.email);
      setPendingMobile(me.user.mobileNumber);
      setAuthScreen(resolveScreenForUser(me.user));
    } catch {
      setStoredAuthToken(null);
      setUser(null);
      setProfile(null);
      setAuthScreen('login');
    } finally {
      setIsBootstrapping(false);
    }
  }, [resolveScreenForUser]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = useCallback(
    async (identifier: string, password: string, rememberMe = true) => {
      const session = await loginUser({ identifier, password, rememberMe });
      setStoredAuthToken(session.token);
      setUser(session.user);
      setPendingIdentifier(session.user.email);
      setPendingMobile(session.user.mobileNumber);
      setDevOtpPreview(session.devOtpPreview ?? null);

      if (session.requiresOtpVerification) {
        const otpRes = await requestOtpCode({ identifier: session.user.email, channel: 'email' });
        setDevOtpPreview(otpRes.devOtpPreview ?? null);
        setAuthScreen('otp');
        return;
      }

      if (!session.user.onboardingCompleted) {
        setAuthScreen('onboarding');
        return;
      }

      try {
        const me = await fetchAuthMe();
        setProfile(me.profile);
      } catch {
        // Profile will load in AppShell
      }
      setAuthScreen('app');
    },
    []
  );

  const register = useCallback(async (payload: RegisterInput) => {
    const session = await registerUser(payload);
    setStoredAuthToken(session.token);
    setUser(session.user);
    setPendingIdentifier(session.user.email);
    setPendingMobile(session.user.mobileNumber);
    setDevOtpPreview(session.devOtpPreview ?? null);
    setAuthScreen('otp');
  }, []);

  const resendOtp = useCallback(async () => {
    const target = pendingIdentifier || user?.email;
    if (!target) return;
    const res = await requestOtpCode({ identifier: target, channel: 'email' });
    setDevOtpPreview(res.devOtpPreview ?? null);
  }, [pendingIdentifier, user?.email]);

  const verifyOtp = useCallback(
    async (otp: string, parentalConsentConfirmed = false) => {
      const target = pendingIdentifier || user?.email;
      if (!target) {
        throw new Error('Missing account identifier for OTP verification.');
      }
      const session = await verifyOtpCode({
        identifier: target,
        otp,
        parentalConsentConfirmed
      });
      setStoredAuthToken(session.token);
      setUser(session.user);
      setDevOtpPreview(null);
      setAuthScreen(session.user.onboardingCompleted ? 'app' : 'onboarding');
    },
    [pendingIdentifier, user?.email]
  );

  const completeOnboarding = useCallback(async (payload: OnboardingProfileInput) => {
    const res = await saveOnboarding(payload);
    setUser(res.user);
    setProfile(res.profile);
    setAuthScreen('app');
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        isBootstrapping,
        authScreen,
        pendingIdentifier,
        pendingMobile,
        devOtpPreview,
        setAuthScreen,
        login,
        register,
        verifyOtp,
        resendOtp,
        completeOnboarding,
        refreshMe,
        logout
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
