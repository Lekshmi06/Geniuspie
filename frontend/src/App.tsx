import React from 'react';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AppShell } from './components/layout/AppShell';
import { LoginView } from './views/auth/LoginView';
import { RegisterView } from './views/auth/RegisterView';
import { OtpVerificationView } from './views/auth/OtpVerificationView';
import { OnboardingView } from './views/auth/OnboardingView';

const AuthGate: React.FC = () => {
  const { isBootstrapping, authScreen } = useAuth();

  if (isBootstrapping) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <div className="w-8 h-8 rounded-full border-3 border-violet-600 border-t-transparent animate-spin" />
        <p className="text-xs font-semibold tracking-wide text-slate-500">
          Loading Genius Pie...
        </p>
      </div>
    );
  }

  switch (authScreen) {
    case 'login':
      return <LoginView />;
    case 'register':
      return <RegisterView />;
    case 'otp':
      return <OtpVerificationView />;
    case 'onboarding':
      return <OnboardingView />;
    case 'app':
    default:
      return <AppShell />;
  }
};

export default function App() {
  return (
    <AuthProvider>
      <AuthGate />
    </AuthProvider>
  );
}
