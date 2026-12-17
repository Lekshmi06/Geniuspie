import React, { useMemo, useState } from 'react';
import type { OnboardingPersona } from '@geniuspie/shared';
import {
  ArrowLeft,
  Briefcase,
  Check,
  GraduationCap,
  School,
  Sparkles,
  Users,
  Zap
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { GeniusPieLogo } from '../../components/auth/GeniusPieLogo';

interface PersonaOption {
  id: OnboardingPersona;
  title: string;
  description: string;
  tags: string[];
  recommended?: boolean;
  icon: React.ReactNode;
  institutionLabel: string;
  institutionPlaceholder: string;
  focusLabel: string;
  focusPlaceholder: string;
}

const PERSONA_OPTIONS: PersonaOption[] = [
  {
    id: 'school_student',
    title: 'School Student',
    description: 'Grades 6–12, Olympiads, Board Exams, Aptitude discovery.',
    tags: ['Grades 6–12', 'Foundations'],
    icon: <School className="w-5 h-5" />,
    institutionLabel: 'Current School Name',
    institutionPlaceholder: 'e.g. Delhi Public School / Kendriya Vidyalaya',
    focusLabel: 'Class & Stream',
    focusPlaceholder: 'e.g. Class 12 Science (PCM)'
  },
  {
    id: 'college_student',
    title: 'College Student',
    description: 'Undergraduate / Masters, Internships, Campus placements, Skill building.',
    tags: ['Degree Tracks', 'Internships'],
    recommended: true,
    icon: <GraduationCap className="w-5 h-5" />,
    institutionLabel: 'Current College / University Name',
    institutionPlaceholder: 'e.g. Indian Institute of Technology (IIT)',
    focusLabel: 'Degree & Major',
    focusPlaceholder: 'e.g. B.Tech Computer Science & AI'
  },
  {
    id: 'recent_graduate',
    title: 'Recent Graduate / Pro',
    description: 'Career pivot, Upskilling, PG Fellowships, Executive mentoring.',
    tags: ['Upskilling', 'PG & Grants'],
    icon: <Briefcase className="w-5 h-5" />,
    institutionLabel: 'Alma Mater or Organization',
    institutionPlaceholder: 'e.g. NIT Calicut / Tech Corp',
    focusLabel: 'Target Specialization / Role',
    focusPlaceholder: 'e.g. M.Sc. Data Science & ML'
  },
  {
    id: 'parent_guardian',
    title: 'Parent / Guardian',
    description: 'Child learning tracking, Education planning, College admissions.',
    tags: ['Progress Radar', 'College Prep'],
    icon: <Users className="w-5 h-5" />,
    institutionLabel: "Ward's School / Institution",
    institutionPlaceholder: 'e.g. St. Xavier Higher Secondary School',
    focusLabel: "Ward's Grade & Target",
    focusPlaceholder: 'e.g. Class 10 • Engineering / Medical Prep'
  }
];

const LEARNING_GOALS = [
  'Aptitude Test Prep',
  'AI & Tech Skills',
  'Career Guidance',
  'Study Abroad',
  'Scholarships'
];

const LANGUAGES = [
  'English (US)',
  'English (UK)',
  'Hindi (हिन्दी)',
  'Spanish (Español)',
  'French (Français)',
  'German (Deutsch)'
];

export const OnboardingView: React.FC = () => {
  const { completeOnboarding, logout } = useAuth();
  const [persona, setPersona] = useState<OnboardingPersona>('college_student');
  const [institutionName, setInstitutionName] = useState('');
  const [degreeOrFocus, setDegreeOrFocus] = useState('');
  const [expectedYear, setExpectedYear] = useState('2026 (Pre-final Year)');
  const [learningGoals, setLearningGoals] = useState<string[]>([
    'Aptitude Test Prep',
    'AI & Tech Skills',
    'Scholarships'
  ]);
  const [preferredLanguage, setPreferredLanguage] = useState('English (US)');
  const [academicPercentage, setAcademicPercentage] = useState<string>('85');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const selectedPersona = useMemo(
    () => PERSONA_OPTIONS.find((p) => p.id === persona) ?? PERSONA_OPTIONS[1]!,
    [persona]
  );

  const profileFit = useMemo(() => {
    let score = 35;
    if (institutionName.trim().length >= 2) score += 20;
    if (degreeOrFocus.trim().length >= 2) score += 20;
    if (expectedYear.trim().length >= 2) score += 10;
    if (learningGoals.length >= 2) score += 15;
    return Math.min(100, score);
  }, [institutionName, degreeOrFocus, expectedYear, learningGoals.length]);

  const toggleGoal = (goal: string) => {
    setLearningGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (institutionName.trim().length < 2 || degreeOrFocus.trim().length < 2) {
      setError('Please enter your institution name and degree/focus area.');
      return;
    }

    setLoading(true);
    try {
      const parsedPct = Number(academicPercentage);
      await completeOnboarding({
        persona,
        institutionName: institutionName.trim(),
        degreeOrFocus: degreeOrFocus.trim(),
        expectedYear: expectedYear.trim(),
        learningGoals,
        preferredLanguage,
        academicPercentage: Number.isFinite(parsedPct) ? parsedPct : undefined
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save onboarding profile.');
    } finally {
      setLoading(false);
    }
  };

  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (profileFit / 100) * ringCircumference;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-violet-50/40 to-indigo-50/50 flex flex-col font-sans text-slate-800">
      {/* Header */}
      <header className="w-full max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
        <GeniusPieLogo showDomain={false} size="md" />
        <div className="flex items-center gap-5 text-xs font-medium text-slate-500">
          <span className="hidden sm:inline">Help Center</span>
          <span className="hidden sm:inline">Language</span>
          <button
            type="button"
            onClick={logout}
            className="text-xs font-semibold text-slate-600 hover:text-violet-700"
          >
            Sign Out
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 py-4 space-y-6">
        {/* Progress Pill */}
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm px-5 py-3.5">
          <div className="flex items-center justify-between text-xs font-semibold mb-2">
            <div className="flex items-center gap-2 text-slate-800">
              <span className="w-5 h-5 rounded-full bg-violet-600 text-white text-[11px] font-bold flex items-center justify-center">
                2
              </span>
              <span>Step 2 of 3: Personalized Profile Setup</span>
            </div>
            <span className="text-violet-600 font-bold inline-flex items-center gap-1">
              {profileFit}% completed <Zap className="w-3.5 h-3.5" />
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-slate-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-600 to-cyan-500 transition-all duration-300"
              style={{ width: `${profileFit}%` }}
            />
          </div>
        </div>

        {/* Heading */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-violet-50 border border-violet-100 text-[10px] font-bold uppercase tracking-wider text-violet-700 mb-2">
              <Sparkles className="w-3 h-3" />
              Adaptive AI Engine Personalization
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              Tell us a bit about yourself
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-slate-500 max-w-xl">
              We customize your AI aptitude engine, assessment pathways, and real-time opportunity alerts based on where you are today.
            </p>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3 flex items-center gap-3 shadow-sm shrink-0">
            <div className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Neural Calibration
              </div>
              <div className="text-xs font-bold text-slate-800">Active profile fine-tuning</div>
            </div>
          </div>
        </div>

        {/* Section 01: Persona Selector */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-violet-600">
                Section 01
              </div>
              <h2 className="text-base font-bold text-slate-900">Choose Your Primary Journey</h2>
            </div>
            <span className="text-[11px] text-slate-400">Tap to configure your canvas</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PERSONA_OPTIONS.map((opt) => {
              const active = persona === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setPersona(opt.id)}
                  className={`text-left rounded-2xl p-5 border transition-all relative ${
                    active
                      ? 'bg-white border-violet-500 ring-2 ring-violet-200 shadow-lg shadow-violet-100'
                      : 'bg-white border-slate-200 hover:border-violet-300 shadow-sm'
                  }`}
                >
                  {active && (
                    <span className="w-5 h-5 rounded-full bg-violet-600 text-white flex items-center justify-center absolute top-4 right-4">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center mb-3 ${
                      active
                        ? 'bg-violet-600 text-white'
                        : 'bg-violet-50 text-violet-600'
                    }`}
                  >
                    {opt.icon}
                  </div>
                  {opt.recommended && (
                    <span className="inline-block mb-1.5 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-[10px] font-bold text-amber-700">
                      Recommended
                    </span>
                  )}
                  <div className="text-sm font-bold text-slate-900">{opt.title}</div>
                  <p className="mt-1 text-[11px] text-slate-500 leading-relaxed">
                    {opt.description}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {opt.tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 rounded-md bg-slate-100 text-[10px] font-semibold text-slate-600"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 02: Academic & Focus Details + Diagnostics */}
        <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6 space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-violet-600">
                  Section 02
                </div>
                <h2 className="text-base font-bold text-slate-900">Academic &amp; Focus Details</h2>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-cyan-50 text-cyan-700 text-[11px] font-semibold">
                Personalized for {selectedPersona.title}
              </span>
            </div>

            {error && (
              <div className="px-3.5 py-2.5 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-700">
                {error}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                {selectedPersona.institutionLabel} *
              </label>
              <input
                type="text"
                required
                value={institutionName}
                onChange={(e) => setInstitutionName(e.target.value)}
                placeholder={selectedPersona.institutionPlaceholder}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-200 outline-none text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-1">
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  {selectedPersona.focusLabel} *
                </label>
                <input
                  type="text"
                  required
                  value={degreeOrFocus}
                  onChange={(e) => setDegreeOrFocus(e.target.value)}
                  placeholder={selectedPersona.focusPlaceholder}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-200 outline-none text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Expected Year *
                </label>
                <select
                  value={expectedYear}
                  onChange={(e) => setExpectedYear(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-200 outline-none text-sm"
                >
                  <option value="2025 (Final Year)">2025 (Final Year)</option>
                  <option value="2026 (Pre-final Year)">2026 (Pre-final Year)</option>
                  <option value="2027 (Sophomore)">2027 (Sophomore)</option>
                  <option value="2028+ (Early Track)">2028+ (Early Track)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Academic Score (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={academicPercentage}
                  onChange={(e) => setAcademicPercentage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-violet-500 focus:ring-2 focus:ring-violet-200 outline-none text-sm"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-xs font-semibold text-slate-700">
                  Primary Learning Goals
                </label>
                <span className="text-[11px] text-slate-400">Select 2 or more</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {LEARNING_GOALS.map((goal) => {
                  const selected = learningGoals.includes(goal);
                  return (
                    <button
                      key={goal}
                      type="button"
                      onClick={() => toggleGoal(goal)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                        selected
                          ? 'bg-violet-600 text-white border-violet-600 shadow-sm'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-violet-300'
                      }`}
                    >
                      {selected ? '✓ ' : '+ '}
                      {goal}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl bg-slate-50 border border-slate-200/70 p-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-semibold text-slate-700">
                  Preferred Platform &amp; Assessment Language
                </span>
                <span className="text-[11px] text-slate-400">Instant localization</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {LANGUAGES.map((lang) => {
                  const selected = preferredLanguage === lang;
                  return (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setPreferredLanguage(lang)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-all ${
                        selected
                          ? 'bg-violet-600 text-white border-violet-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-violet-300'
                      }`}
                    >
                      {lang}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Engine Diagnostics */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm p-6">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Engine Diagnostics
              </div>
              <h3 className="text-base font-bold text-slate-900 mt-0.5">Tailoring Your Engine</h3>
              <p className="text-xs text-slate-500 mt-1">
                Real-time calibration of scholarship &amp; assessment modules tailored to your setup.
              </p>

              <div className="my-5 flex justify-center">
                <div className="relative w-28 h-28 flex items-center justify-center">
                  <svg className="w-28 h-28 -rotate-90" viewBox="0 0 112 112">
                    <circle
                      cx="56"
                      cy="56"
                      r={ringRadius}
                      stroke="#E2E8F0"
                      strokeWidth="10"
                      fill="none"
                    />
                    <circle
                      cx="56"
                      cy="56"
                      r={ringRadius}
                      stroke="#6D28D9"
                      strokeWidth="10"
                      strokeLinecap="round"
                      fill="none"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                      className="transition-all duration-300"
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-2xl font-extrabold text-slate-900">{profileFit}%</span>
                    <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                      Profile Fit
                    </span>
                  </div>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50">
                  <span className="text-slate-600 font-medium">Cognitive Blueprint</span>
                  <span className="px-2 py-0.5 rounded-md bg-violet-100 text-violet-700 font-bold text-[11px]">
                    {persona === 'school_student' ? 'Junior / 13-Plus' : 'Standard 13-Plus'}
                  </span>
                </div>
                <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50">
                  <span className="text-slate-600 font-medium">Opportunity Matching</span>
                  <span className="px-2 py-0.5 rounded-md bg-cyan-100 text-cyan-700 font-bold text-[11px]">
                    Profile-Synced
                  </span>
                </div>
              </div>
            </div>

            <div className="rounded-3xl bg-gradient-to-br from-violet-600 to-indigo-600 p-5 text-white shadow-lg shadow-violet-200">
              <div className="text-[10px] font-bold uppercase tracking-wider text-violet-200">
                Genius Pie AI Guarantee
              </div>
              <div className="text-lg font-extrabold mt-1">10× Targeted Practice</div>
              <p className="text-xs text-violet-100 mt-1 leading-relaxed">
                Your dashboard automatically surfaces scholarships, university programs, and prep tracks matched to your profile.
              </p>
            </div>
          </div>

          {/* Bottom Action Bar */}
          <div className="lg:col-span-12 bg-white rounded-2xl border border-slate-200/80 px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-sm">
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Sign In
            </button>

            <div className="flex items-center gap-4">
              <span className="text-[11px] text-slate-400 hidden sm:inline">
                Takes under 30 seconds to initialize
              </span>
              <button
                type="submit"
                disabled={loading}
                className="px-6 py-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-700 hover:to-indigo-700 text-white font-semibold text-sm shadow-lg shadow-violet-200 inline-flex items-center gap-2 disabled:opacity-60 transition-all"
              >
                {loading ? 'Saving Profile...' : 'Save & Launch Genius Pie Dashboard'}
                <Sparkles className="w-4 h-4" />
              </button>
            </div>
          </div>
        </form>
      </main>
    </div>
  );
};
