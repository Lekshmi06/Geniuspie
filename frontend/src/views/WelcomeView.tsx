import React from 'react';
import {
  Sparkles,
  Compass,
  Brain,
  GraduationCap,
  ArrowRight,
  CheckCircle2,
  ShieldCheck,
  Award
} from 'lucide-react';
import logoImg from '../assets/geniuspie-logo.png';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardDescription } from '../components/ui/Card';

interface WelcomeViewProps {
  onGetStarted: () => void;
  onExploreDemo: () => void;
}

export const WelcomeView: React.FC<WelcomeViewProps> = ({
  onGetStarted,
  onExploreDemo
}) => {
  const highlights = [
    {
      icon: Brain,
      accent: 'text-purple-400 bg-purple-950/40 border-purple-500/20',
      title: 'Genius Aptitude Diagnostics',
      description:
        'Age-calibrated evaluations analyzing spatial intuition, STEM reasoning, and creative problem solving.'
    },
    {
      icon: Compass,
      accent: 'text-indigo-400 bg-indigo-950/40 border-indigo-500/20',
      title: 'Academic & Career Exploration',
      description:
        'Evidence-grounded degree paths, emerging industry streams, and curriculum roadmaps.'
    },
    {
      icon: GraduationCap,
      accent: 'text-cyan-400 bg-cyan-950/40 border-cyan-500/20',
      title: 'Global Scholarships & Admissions',
      description:
        'Curated international grants, fellowship directories, and standardized college application trackers.'
    },
    {
      icon: Award,
      accent: 'text-emerald-400 bg-emerald-950/40 border-emerald-500/20',
      title: 'Expert 1-on-1 Consultations',
      description:
        'Personalized advisory sessions with accredited admissions specialists and senior mentors.'
    }
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col antialiased selection:bg-purple-600 selection:text-white">
      {/* Top Brand Bar */}
      <header className="h-20 border-b border-slate-800/80 bg-slate-950/70 backdrop-blur-md sticky top-0 z-20 px-6 sm:px-12 flex items-center justify-between">
        <div className="flex items-center space-x-3.5">
          <div className="w-11 h-11 rounded-2xl bg-white p-1.5 flex items-center justify-center shrink-0 shadow-lg shadow-purple-950/50 border border-purple-500/30">
            <img src={logoImg} alt="GeniusPie Logo" className="w-full h-full object-contain" />
          </div>
          <div>
            <span className="font-extrabold text-lg sm:text-xl tracking-tight bg-gradient-to-r from-white via-slate-200 to-purple-300 bg-clip-text text-transparent block leading-tight">
              GeniusPie
            </span>
            <span className="text-[10px] sm:text-[11px] text-purple-400 font-semibold tracking-wider uppercase">
              Aptitude & Career Intelligence
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <Badge variant="outline" size="sm" className="hidden sm:inline-flex">
            Prototype Preview v0.2.0
          </Badge>
          <Button
            variant="ghost"
            size="sm"
            onClick={onExploreDemo}
            className="text-slate-300 hover:text-white"
          >
            Skip to Dashboard
          </Button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 space-y-12">
        {/* Hero Section */}
        <div className="relative overflow-hidden rounded-3xl border border-purple-500/30 bg-gradient-to-b from-slate-900/90 via-purple-950/30 to-slate-900/90 p-8 sm:p-12 shadow-2xl">
          <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 -mb-12 -ml-12 w-80 h-80 bg-indigo-600/10 rounded-full blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-3xl space-y-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary" size="md">
                <Sparkles className="w-3.5 h-3.5 mr-1.5" />
                Next-Gen Aptitude Platform
              </Badge>
              <span className="text-xs text-slate-400">Personalized Educational Diagnostics</span>
            </div>

            <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight leading-tight">
              Discover Your Innate Talent.{' '}
              <span className="bg-gradient-to-r from-violet-400 via-purple-300 to-indigo-300 bg-clip-text text-transparent">
                Shape Your Ideal Future.
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              GeniusPie bridges cognitive science, academic potential, and lifelong career fulfillment.
              Experience interactive diagnostic evaluations, explore vetted university pathways, and
              unlock global opportunities tailored to your natural strengths.
            </p>

            {/* CTA Buttons */}
            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center gap-4">
              <Button
                variant="primary"
                size="lg"
                rightIcon={<ArrowRight className="w-4 h-4" />}
                onClick={onGetStarted}
                className="shadow-lg shadow-purple-900/40"
              >
                Begin Learner Setup
              </Button>
              <Button
                variant="secondary"
                size="lg"
                onClick={onExploreDemo}
              >
                Explore Live Dashboard
              </Button>
            </div>

            {/* Trust Points */}
            <div className="pt-6 border-t border-slate-800/80 flex flex-wrap items-center gap-6 text-xs text-slate-400">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Multi-modal Cognitive Evaluations</span>
              </div>
              <div className="flex items-center space-x-2">
                <ShieldCheck className="w-4 h-4 text-purple-400 shrink-0" />
                <span>COPPA & GDPR-K Conscious Design</span>
              </div>
              <div className="flex items-center space-x-2">
                <Award className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>Deterministic Scoring Engine</span>
              </div>
            </div>
          </div>
        </div>

        {/* Feature Cards Grid */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight">Platform Core Pillars</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Integrated modules supporting your complete academic and professional lifecycle
              </p>
            </div>
            <span className="text-xs text-purple-400 font-medium hidden sm:inline">
              Interactive Demo Experience
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {highlights.map((item, idx) => {
              const Icon = item.icon;
              return (
                <Card key={idx} variant="default" className="border-slate-800/80 hover:border-purple-500/30 transition-all">
                  <CardHeader>
                    <div className="flex items-center space-x-3 mb-2">
                      <div className={`p-2.5 rounded-xl border ${item.accent}`}>
                        <Icon className="w-5 h-5" />
                      </div>
                      <CardTitle className="text-base text-white">{item.title}</CardTitle>
                    </div>
                    <CardDescription className="text-xs text-slate-300 leading-relaxed">
                      {item.description}
                    </CardDescription>
                  </CardHeader>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Prototype Clarification Banner */}
        <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/60 border border-slate-800 flex items-start space-x-3.5 text-xs text-slate-400">
          <div className="p-1 rounded-md bg-purple-500/20 text-purple-300 shrink-0 mt-0.5">
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="space-y-1">
            <span className="font-semibold text-slate-200 block">
              Frontend Journey Demonstration Notice
            </span>
            <p className="text-slate-400 leading-relaxed">
              This milestone showcases the end-to-end interactive user flow from onboarding to dashboard
              exploration and a 5-question provisional diagnostic preview. No permanent account creation,
              email verification, or psychological diagnosis is conducted in this demonstration.
            </p>
          </div>
        </div>
      </main>

      {/* Global Footer */}
      <footer className="border-t border-slate-800/80 px-6 py-6 text-center text-xs text-slate-400 bg-slate-950/80">
        <p>GeniusPie &copy; {new Date().getFullYear()} &mdash; Career & Aptitude Intelligence Platform</p>
      </footer>
    </div>
  );
};
