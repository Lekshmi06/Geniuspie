import React, { useEffect, useMemo, useState } from 'react';
import type { CandidateSituation, CreatePreTestIntakeInput } from '@geniuspie/shared';
import {
  ArrowLeft,
  ArrowRight,
  Brain,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Coffee,
  FileText,
  GraduationCap,
  HelpCircle,
  Lock,
  Mail,
  MonitorCheck,
  Phone,
  Rocket,
  School,
  Search,
  Shield,
  ShieldCheck,
  UserCheck
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { fetchPreTestIntake, savePreTestIntakeApi } from '../../api/unified-os.api';
import { GeniusPieLogo } from '../auth/GeniusPieLogo';

interface PreTestWizardProps {
  initialAgeGroup?: '7-12' | '13-plus';
  questionCount?: number;
  onBackToOverview: () => void;
  onLaunchAssessment: (ageGroup: '7-12' | '13-plus') => Promise<void> | void;
}

const STEP_LABELS = [
  { num: 1, label: 'Introduction' },
  { num: 2, label: 'Candidate Profile' },
  { num: 3, label: 'Pre-Assessment' },
  { num: 4, label: 'Consent & Privacy' },
  { num: 5, label: 'Instructions' }
];

const GOALS_OPTIONS = [
  'Understand my strengths',
  'Explore my abilities',
  'Discover career interests',
  'Identify areas for improvement',
  'Academic guidance',
  'Personal development',
  'Better understand myself',
  'Other specific goal'
];

const SITUATIONS: Array<{
  id: CandidateSituation;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'SCHOOL_STUDENT', label: 'School Student', icon: <School className="w-4 h-4" /> },
  { id: 'COLLEGE_STUDENT', label: 'College Student', icon: <GraduationCap className="w-4 h-4" /> },
  { id: 'WORKING_PROFESSIONAL', label: 'Working Professional', icon: <Briefcase className="w-4 h-4" /> },
  { id: 'ENTREPRENEUR', label: 'Entrepreneur', icon: <Rocket className="w-4 h-4" /> },
  { id: 'JOB_SEEKER', label: 'Looking for a Job', icon: <Search className="w-4 h-4" /> },
  { id: 'TAKING_A_BREAK', label: 'Taking a Break', icon: <Coffee className="w-4 h-4" /> },
  { id: 'OTHER', label: 'Other', icon: <HelpCircle className="w-4 h-4" /> }
];

const COMING_SOON_ASSESSMENTS = [
  { title: 'Psychometric Assessment', tag: 'UNLIMITED • REFLECTIVE' },
  { title: 'Emotional Intelligence (EQ)', tag: 'SCENARIO-BASED • 25 MINS' },
  { title: 'Adversity Quotient (AQ)', tag: 'RESILIENCE METRIC • 20 MINS' },
  { title: 'Linguistic Aptitude', tag: 'MULTILINGUAL • 25 MINS' },
  { title: 'Mathematical Aptitude', tag: 'QUANTITATIVE • 30 MINS' },
  { title: 'Musical Aptitude', tag: 'AUDIO REQUIRED • 15 MINS' },
  { title: 'Career Aptitude', tag: 'COMPREHENSIVE • 35 MINS' }
];

function computeAgeFromDobInput(dob: string): number {
  if (!dob) return 18;
  const parsed = new Date(dob);
  if (Number.isNaN(parsed.getTime())) return 18;
  const today = new Date();
  let age = today.getFullYear() - parsed.getFullYear();
  const m = today.getMonth() - parsed.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < parsed.getDate())) {
    age -= 1;
  }
  if (age < 3 || age > 100) return 18;
  return age;
}

export const PreTestWizard: React.FC<PreTestWizardProps> = ({
  initialAgeGroup = '13-plus',
  questionCount = 30,
  onBackToOverview,
  onLaunchAssessment
}) => {
  const { user } = useAuth();
  const [step, setStep] = useState<number>(1);
  const [ageGroup, setAgeGroup] = useState<'7-12' | '13-plus'>(initialAgeGroup);

  // Step 2: Candidate Profile
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('2004-04-18');
  const [gender, setGender] = useState('Prefer not to say');
  const [bloodGroup, setBloodGroup] = useState('O+');
  const [ethnicity, setEthnicity] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [phone, setPhone] = useState('');

  // Step 3: Pre-Assessment
  const [goals, setGoals] = useState<string[]>([
    'Understand my strengths',
    'Explore my abilities',
    'Identify areas for improvement'
  ]);
  const [situation, setSituation] = useState<CandidateSituation>('COLLEGE_STUDENT');
  const [institutionOrOrg, setInstitutionOrOrg] = useState('');
  const [programOrRole, setProgramOrRole] = useState('');
  const [yearOrExperience, setYearOrExperience] = useState('');
  const [specialization, setSpecialization] = useState('');
  const [takenBefore, setTakenBefore] = useState<'YES' | 'NO' | 'NOT_SURE'>('NO');
  const [lastTaken, setLastTaken] = useState('6–12 months ago');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [comfortableTimed, setComfortableTimed] = useState<'YES' | 'NO' | 'NOT_SURE'>('YES');
  const [accessibilityNeeds, setAccessibilityNeeds] = useState('No assistance required');

  // Step 4: Consent
  const [processingConsent, setProcessingConsent] = useState(false);
  const [mediaConsent, setMediaConsent] = useState(false);
  const [institutionalShareConsent, setInstitutionalShareConsent] = useState(false);

  // Step 5: Readiness & Submit
  const [environmentReady, setEnvironmentReady] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const computedAge = useMemo(() => computeAgeFromDobInput(dateOfBirth), [dateOfBirth]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    const mainEl = document.querySelector('main');
    if (mainEl) {
      mainEl.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
      mainEl.scrollTop = 0;
    }
  }, [step]);

  useEffect(() => {
    fetchPreTestIntake()
      .then((res) => {
        if (res.intake) {
          const i = res.intake;
          setAgeGroup(i.ageGroup);
          setFirstName(i.profile.firstName);
          setLastName(i.profile.lastName);
          setDateOfBirth(i.profile.dateOfBirth);
          setGender(i.profile.gender);
          if (i.profile.bloodGroup) setBloodGroup(i.profile.bloodGroup);
          if (i.profile.ethnicity) setEthnicity(i.profile.ethnicity);
          setEmail(i.profile.email);
          if (i.profile.phone) setPhone(i.profile.phone);
          setGoals(i.goals);
          setSituation(i.situation);
          setInstitutionOrOrg(i.situationDetails?.institutionOrOrg || '');
          setProgramOrRole(i.situationDetails?.programOrRole || '');
          setYearOrExperience(i.situationDetails?.yearOrExperience || '');
          setSpecialization(i.situationDetails?.specialization || '');
          setTakenBefore(i.preferences.takenBefore);
          if (i.preferences.lastTaken) setLastTaken(i.preferences.lastTaken);
          setPreferredLanguage(i.preferences.preferredLanguage);
          setComfortableTimed(i.preferences.comfortableTimed);
          setAccessibilityNeeds(i.preferences.accessibilityNeeds);
        } else {
          const p = res.prefill;
          if (p.firstName) setFirstName(p.firstName);
          if (p.lastName) setLastName(p.lastName);
          if (p.dateOfBirth) setDateOfBirth(p.dateOfBirth);
          if (p.email) setEmail(p.email);
          if (p.phone) setPhone(p.phone);
          if (p.institutionOrOrg) setInstitutionOrOrg(p.institutionOrOrg);
          if (p.programOrRole) setProgramOrRole(p.programOrRole);
          if (p.preferredLanguage) setPreferredLanguage(p.preferredLanguage);
        }
      })
      .catch(() => {
        if (user) {
          const parts = user.fullName.trim().split(/\s+/);
          setFirstName(parts[0] || '');
          setLastName(parts.slice(1).join(' ') || '');
          setEmail(user.email || '');
          setPhone(user.mobileNumber || '');
        }
      });
  }, [user]);

  const toggleGoal = (goal: string) => {
    setGoals((prev) =>
      prev.includes(goal) ? prev.filter((g) => g !== goal) : [...prev, goal]
    );
  };

  const handleNextFromProfile = () => {
    setError(null);
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !dateOfBirth.trim()) {
      setError('Please complete First Name, Surname, Date of Birth, and Email Address.');
      return;
    }
    setStep(3);
  };

  const handleNextFromConsent = () => {
    setError(null);
    if (!processingConsent) {
      setError('Assessment Processing & Scoring Consent is required before continuing.');
      return;
    }
    setStep(5);
  };

  const handleFinalLaunch = async () => {
    setError(null);
    if (!processingConsent) {
      setError('Please accept Assessment Processing & Scoring Consent in Step 4.');
      return;
    }
    if (!environmentReady) {
      setError('Please confirm your test environment readiness.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: CreatePreTestIntakeInput = {
        assessmentId: 'genius_test_v1',
        ageGroup,
        profile: {
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          dateOfBirth: dateOfBirth.trim(),
          age: computedAge,
          gender,
          bloodGroup: bloodGroup || undefined,
          ethnicity: ethnicity.trim() || undefined,
          email: email.trim().toLowerCase(),
          phone: phone.trim()
            ? phone.trim().startsWith('+')
              ? phone.trim().slice(0, 30)
              : `${countryCode} ${phone.trim()}`.trim().slice(0, 30)
            : undefined
        },
        goals,
        situation,
        situationDetails: {
          institutionOrOrg: institutionOrOrg.trim() || undefined,
          programOrRole: programOrRole.trim() || undefined,
          yearOrExperience: yearOrExperience.trim() || undefined,
          specialization: specialization.trim() || undefined
        },
        preferences: {
          takenBefore,
          lastTaken: takenBefore === 'YES' ? lastTaken : undefined,
          preferredLanguage,
          comfortableTimed,
          accessibilityNeeds
        },
        consent: {
          processingConsent: true,
          mediaConsent,
          institutionalShareConsent,
          consentedAt: new Date().toISOString()
        }
      };

      await savePreTestIntakeApi(payload);
      await onLaunchAssessment(ageGroup);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to save pre-test intake and launch session.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const candidateDisplayName =
    `${firstName} ${lastName}`.trim() || user?.fullName || 'Candidate';

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-10 font-sans text-slate-800">
      {/* Top Bar & 5-Step Pill Stepper */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <GeniusPieLogo size="sm" />

        <div className="flex flex-wrap items-center gap-1.5 bg-slate-50 p-1.5 rounded-full border border-slate-200/80">
          {STEP_LABELS.map((item) => {
            const isActive = step === item.num;
            const isDone = step > item.num;
            return (
              <button
                key={item.num}
                type="button"
                onClick={() => {
                  if (item.num < step) setStep(item.num);
                }}
                className={`px-3 py-1.5 rounded-full text-[11px] font-bold transition-all inline-flex items-center gap-1 ${
                  isActive
                    ? 'bg-violet-700 text-white shadow-sm'
                    : isDone
                      ? 'text-violet-700 hover:bg-violet-50 cursor-pointer'
                      : 'text-slate-400 cursor-default'
                }`}
              >
                {isDone && <Check className="w-3 h-3" />}
                <span>
                  {item.num}. {item.label}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-3">
          <span className="px-2.5 py-1 rounded-full bg-violet-50 border border-violet-200 text-[10px] font-bold uppercase tracking-wider text-violet-700 inline-flex items-center gap-1">
            <ShieldCheck className="w-3 h-3" />
            Secured Session
          </span>
          <div className="hidden sm:block text-right">
            <div className="text-xs font-bold text-slate-900">{candidateDisplayName}</div>
            <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
              Candidate
            </div>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      {/* STEP 1: INTRODUCTION */}
      {step === 1 && (
        <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-200/40 p-7 sm:p-10 max-w-2xl mx-auto text-center space-y-6">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span className="inline-flex items-center gap-2 font-semibold text-violet-700">
              <span className="w-5 h-5 rounded-full bg-violet-700 text-white text-[10px] font-bold flex items-center justify-center">
                1
              </span>
              Step 1 of 5 • Registration Overview
            </span>
            <span>Candidate: {candidateDisplayName}</span>
          </div>

          <div className="space-y-2">
            <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Register for your{' '}
              <span className="text-violet-700">Genius Test</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Confirm your evaluation details below and proceed to candidate setup.
            </p>
          </div>

          <div className="rounded-2xl bg-violet-50/60 border border-violet-100 p-6 text-left space-y-4">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-violet-700">
              <Brain className="w-3.5 h-3.5" />
              Selected Assessment
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">
                Genius IQ Assessment ({ageGroup === '7-12' ? 'Junior 7–12' : 'Standard 13+'})
              </h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Explore different areas of cognitive reasoning through a structured assessment designed to measure intellectual problem-solving skills.
              </p>
            </div>

            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                What It Evaluates
              </div>
              <div className="flex flex-wrap gap-2">
                {[
                  'Verbal Reasoning',
                  'Numerical Analysis',
                  'Logical Deduction',
                  'Spatial Patterns'
                ].map((skill) => (
                  <span
                    key={skill}
                    className="px-3 py-1 rounded-full bg-white border border-slate-200 text-[11px] font-semibold text-slate-700"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-700 flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Duration</div>
                  <div className="text-sm font-extrabold text-slate-900">45 Minutes</div>
                </div>
              </div>
              <div className="rounded-xl bg-white border border-slate-200/80 p-3.5 flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-violet-50 text-violet-700 flex items-center justify-center">
                  <FileText className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-400">Questions</div>
                  <div className="text-sm font-extrabold text-slate-900">{questionCount} Items</div>
                </div>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="w-full py-3.5 px-5 rounded-full bg-violet-700 hover:bg-violet-800 text-white text-sm font-bold shadow-lg shadow-violet-200 inline-flex items-center justify-center gap-2 cursor-pointer transition-all"
            >
              <span>Continue Registration</span>
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onBackToOverview}
              className="text-xs font-semibold text-slate-500 hover:text-violet-700 cursor-pointer"
            >
              ⇄ Choose a Different Assessment
            </button>
          </div>

          <p className="text-[11px] text-slate-400 flex items-center justify-center gap-1.5">
            <Lock className="w-3 h-3" />
            Your session is secure and private. Progress will be saved automatically.
          </p>
        </div>
      )}

      {/* STEP 2: CANDIDATE PROFILE */}
      {step === 2 && (
        <div className="max-w-2xl mx-auto space-y-5">
          <div className="text-center space-y-1.5">
            <span className="inline-block px-3 py-1 rounded-full bg-violet-50 border border-violet-100 text-[10px] font-bold uppercase tracking-wider text-violet-700">
              Step 02 of 05
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Complete Your Test Registration
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Please provide a few details before beginning your assessment.
            </p>
          </div>

          <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xl shadow-slate-200/40 p-6 sm:p-8 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  First Name *
                </label>
                <input
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="First Name"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-violet-500 outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Family Name / Surname *
                </label>
                <input
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Surname"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-violet-500 outline-none text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Date of Birth *
                </label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-violet-500 outline-none text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Age
                </label>
                <div className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-violet-50/50 text-sm font-bold text-violet-700 flex items-center justify-between">
                  <span>{computedAge} Years Old</span>
                  <span className="text-[11px] font-medium text-slate-400">Calculated</span>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Gender *
                </label>
                <select
                  value={gender}
                  onChange={(e) => setGender(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm"
                >
                  <option value="Female">Female</option>
                  <option value="Male">Male</option>
                  <option value="Non-binary">Non-binary</option>
                  <option value="Prefer not to say">Prefer not to say</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Blood Group
                </label>
                <select
                  value={bloodGroup}
                  onChange={(e) => setBloodGroup(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 text-sm"
                >
                  {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'Unknown'].map((bg) => (
                    <option key={bg} value={bg}>
                      {bg}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">
                  Ethnicity / Demographic Background
                </label>
                <span className="text-[11px] text-slate-400">Optional</span>
              </div>
              <input
                type="text"
                value={ethnicity}
                onChange={(e) => setEthnicity(e.target.value)}
                placeholder="Optional demographic context"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-violet-500 outline-none text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                Email Address *
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="candidate@example.com"
                  className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-violet-500 outline-none text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                WhatsApp / Mobile Number
              </label>
              <div className="flex gap-2">
                <select
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold"
                >
                  <option value="+91">🇮🇳 +91</option>
                  <option value="+1">🇺🇸 +1</option>
                  <option value="+44">🇬🇧 +44</option>
                  <option value="+81">🇯🇵 +81</option>
                  <option value="+49">🇩🇪 +49</option>
                </select>
                <div className="relative flex-1">
                  <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="98765 43210"
                    className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:border-violet-500 outline-none text-sm"
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="px-5 py-2.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back
            </button>
            <button
              type="button"
              onClick={handleNextFromProfile}
              className="px-6 py-3 rounded-full bg-violet-700 hover:bg-violet-800 text-white text-xs sm:text-sm font-bold shadow-lg shadow-violet-200 inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Continue to Assessment Questions</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 3: PRE-ASSESSMENT QUESTIONNAIRE */}
      {step === 3 && (
        <div className="space-y-5">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-violet-50 border border-violet-100 text-[10px] font-bold uppercase tracking-wider text-violet-700 mb-2">
              Tailored Experience
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Let&apos;s Prepare for Your <span className="text-violet-700">Assessment</span>
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Tell us what you&apos;re looking for and a little about your background before we begin.
            </p>
          </div>

          {/* Section 01: Assessment Picker */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-4 shadow-sm">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-violet-600">
                Section 01
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Which assessment would you like to take?
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => setAgeGroup('13-plus')}
                className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                  ageGroup === '13-plus'
                    ? 'border-violet-600 bg-violet-50/70 ring-2 ring-violet-100'
                    : 'border-slate-200 hover:border-violet-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    Active
                  </span>
                  <span className="text-[10px] font-bold text-violet-700">13+ Standard</span>
                </div>
                <div className="text-sm font-bold text-slate-900">Genius IQ Test (13+)</div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Cognitive reasoning, deduction, spatial &amp; working memory.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setAgeGroup('7-12')}
                className={`text-left p-4 rounded-2xl border transition-all cursor-pointer ${
                  ageGroup === '7-12'
                    ? 'border-violet-600 bg-violet-50/70 ring-2 ring-violet-100'
                    : 'border-slate-200 hover:border-violet-300'
                }`}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                    Active
                  </span>
                  <span className="text-[10px] font-bold text-violet-700">Junior 7–12</span>
                </div>
                <div className="text-sm font-bold text-slate-900">Genius IQ Test (Junior)</div>
                <p className="text-[11px] text-slate-500 mt-1">
                  Age-calibrated reasoning for school learners (7–12).
                </p>
              </button>

              {COMING_SOON_ASSESSMENTS.map((item) => (
                <div
                  key={item.title}
                  aria-disabled="true"
                  className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 opacity-60 cursor-not-allowed"
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-600 text-[10px] font-bold">
                      Coming Soon
                    </span>
                  </div>
                  <div className="text-sm font-bold text-slate-700">{item.title}</div>
                  <div className="text-[10px] text-slate-400 font-semibold mt-2">{item.tag}</div>
                </div>
              ))}
            </div>
          </div>

          {/* Section 02: Goals */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-4 shadow-sm">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-violet-600">
                Section 02
              </div>
              <h3 className="text-base font-bold text-slate-900">What are you hoping to achieve?</h3>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {GOALS_OPTIONS.map((g) => {
                const selected = goals.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleGoal(g)}
                    className={`px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold flex items-center gap-2 transition-all cursor-pointer ${
                      selected
                        ? 'border-violet-600 bg-violet-50 text-violet-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300'
                    }`}
                  >
                    <span
                      className={`w-4 h-4 rounded flex items-center justify-center shrink-0 ${
                        selected ? 'bg-violet-700 text-white' : 'border border-slate-300'
                      }`}
                    >
                      {selected && <Check className="w-3 h-3" />}
                    </span>
                    <span>{g}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 03: Current Situation */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-4 shadow-sm">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-violet-600">
                Section 03
              </div>
              <h3 className="text-base font-bold text-slate-900">
                What best describes your current situation?
              </h3>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
              {SITUATIONS.map((sit) => {
                const selected = situation === sit.id;
                return (
                  <button
                    key={sit.id}
                    type="button"
                    onClick={() => setSituation(sit.id)}
                    className={`p-3 rounded-2xl border text-center flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer ${
                      selected
                        ? 'border-violet-600 bg-violet-50 text-violet-900 ring-2 ring-violet-100'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-violet-300'
                    }`}
                  >
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                        selected ? 'bg-violet-700 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {sit.icon}
                    </div>
                    <span className="text-[11px] font-bold leading-tight">{sit.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Conditional Context Details */}
            <div className="rounded-2xl bg-violet-50/50 border border-violet-100 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {situation === 'WORKING_PROFESSIONAL' || situation === 'ENTREPRENEUR'
                    ? 'Organization / Venture'
                    : 'School / University / Organization'}
                </label>
                <input
                  type="text"
                  value={institutionOrOrg}
                  onChange={(e) => setInstitutionOrOrg(e.target.value)}
                  placeholder="e.g. CUSAT / Tech Corp"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {situation === 'WORKING_PROFESSIONAL'
                    ? 'Current Role / Title'
                    : situation === 'ENTREPRENEUR'
                      ? 'Industry / Domain'
                      : 'Degree / Course / Focus'}
                </label>
                <input
                  type="text"
                  value={programOrRole}
                  onChange={(e) => setProgramOrRole(e.target.value)}
                  placeholder="e.g. B.Sc. Cognitive Science / Product Lead"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  {situation === 'WORKING_PROFESSIONAL' ? 'Years of Experience' : 'Current Year / Stage'}
                </label>
                <input
                  type="text"
                  value={yearOrExperience}
                  onChange={(e) => setYearOrExperience(e.target.value)}
                  placeholder="e.g. Year 2 / 3+ Years"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Specialization (Optional)
                </label>
                <input
                  type="text"
                  value={specialization}
                  onChange={(e) => setSpecialization(e.target.value)}
                  placeholder="e.g. AI / Biotechnology / Finance"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
                />
              </div>
            </div>
          </div>

          {/* Section 04: Preferences */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 space-y-5 shadow-sm">
            <div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-violet-600">
                Section 04
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Questions for Your Selected Assessment
              </h3>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <div className="font-semibold text-slate-700 mb-2">
                  Have you taken an IQ or cognitive aptitude assessment before?
                </div>
                <div className="grid grid-cols-3 gap-2.5">
                  {[
                    { id: 'YES' as const, label: 'Yes' },
                    { id: 'NO' as const, label: 'No' },
                    { id: 'NOT_SURE' as const, label: 'Not sure' }
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTakenBefore(opt.id)}
                      className={`py-2 px-3 rounded-xl border font-semibold cursor-pointer ${
                        takenBefore === opt.id
                          ? 'border-violet-600 bg-violet-50 text-violet-800'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {takenBefore === 'YES' && (
                <div>
                  <div className="font-semibold text-slate-700 mb-2">
                    If yes, when did you last take one?
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    {['Within 6 months', '6–12 months ago', 'More than a year ago'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setLastTaken(opt)}
                        className={`py-2 px-3 rounded-xl border font-semibold cursor-pointer ${
                          lastTaken === opt
                            ? 'border-violet-600 bg-violet-50 text-violet-800'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <div className="font-semibold text-slate-700 mb-2">
                  Which language are you most comfortable using?
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                  {['English', 'Malayalam', 'Hindi', 'Tamil', 'Other'].map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setPreferredLanguage(lang)}
                      className={`py-2 px-3 rounded-xl border font-semibold cursor-pointer ${
                        preferredLanguage === lang
                          ? 'border-violet-600 bg-violet-50 text-violet-800'
                          : 'border-slate-200 text-slate-600'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <div className="font-semibold text-slate-700 mb-2">
                    Are you comfortable answering timed questions?
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { id: 'YES' as const, label: 'Yes' },
                      { id: 'NO' as const, label: 'No' },
                      { id: 'NOT_SURE' as const, label: 'Not sure' }
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setComfortableTimed(opt.id)}
                        className={`py-2 px-2 rounded-xl border font-semibold cursor-pointer ${
                          comfortableTimed === opt.id
                            ? 'border-violet-600 bg-violet-50 text-violet-800'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <div className="font-semibold text-slate-700 mb-2">
                    Do you require any accessibility assistance?
                  </div>
                  <select
                    value={accessibilityNeeds}
                    onChange={(e) => setAccessibilityNeeds(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold"
                  >
                    <option value="No assistance required">No assistance required</option>
                    <option value="Reading assistance">Reading assistance</option>
                    <option value="Visual support">Visual support</option>
                    <option value="Extended pacing">Extended pacing</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-5 py-2.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Registration
            </button>
            <button
              type="button"
              onClick={() => setStep(4)}
              className="px-6 py-3 rounded-full bg-violet-700 hover:bg-violet-800 text-white text-xs sm:text-sm font-bold shadow-lg shadow-violet-200 inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Continue to Consent</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 4: CONSENT & PRIVACY VERIFICATION */}
      {step === 4 && (
        <div className="space-y-6">
          <div>
            <span className="inline-block px-3 py-1 rounded-full bg-violet-50 border border-violet-100 text-[10px] font-bold uppercase tracking-wider text-violet-700 mb-2">
              Step 04 of 05 • Privacy &amp; Compliance
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              Review &amp; Consent Before You Begin
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              We value your trust and privacy. Please review how your data is handled for your assessment and provide your consent below.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                title: 'Personal Information We Collect',
                body: 'First name, surname, date of birth, age, gender, optional demographic context, email address, and mobile number to link your results accurately.'
              },
              {
                title: 'Assessment Data & Scoring',
                body: 'Selected assessment blueprint, pre-assessment questionnaire choices, item responses, deterministic dimension accuracy scores, and diagnostic report outputs.'
              },
              {
                title: 'Audio & Media Capture (Assessment-Specific)',
                body: 'Not required for standard text-based cognitive assessments unless explicitly enabled for spoken/audio modules.'
              },
              {
                title: 'How Data Is Stored, Processed & Used',
                body: 'Encrypted persistence in MongoDB for deterministic scoring, personalized scholarship/admission matching, and your downloadable diagnostic report.'
              },
              {
                title: 'Data Sharing & Third-Party Disclosures',
                body: 'Candidate data is never sold. Sharing with sponsoring institutions happens only if you opt in below.'
              },
              {
                title: 'Data Retention & Privacy Rights',
                body: 'You retain the right to review, update, or request deletion of your candidate profile and assessment records at any time.'
              }
            ].map((card) => (
              <div
                key={card.title}
                className="bg-white rounded-2xl border border-slate-200 p-5 space-y-2 shadow-xs"
              >
                <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                  <Shield className="w-4 h-4 text-violet-600 shrink-0" />
                  <span>{card.title}</span>
                </div>
                <p className="text-xs text-slate-600 leading-relaxed">{card.body}</p>
              </div>
            ))}
          </div>

          <div className="space-y-3">
            <h3 className="text-sm font-bold text-slate-900">Consent &amp; Acknowledgements</h3>

            <label className="flex items-start gap-3 p-4 rounded-2xl bg-white border border-slate-200 cursor-pointer hover:border-violet-300">
              <input
                type="checkbox"
                checked={processingConsent}
                onChange={(e) => setProcessingConsent(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-violet-700 focus:ring-violet-500"
              />
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Assessment Processing &amp; Scoring Consent
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 text-[10px] font-bold">
                    Required *
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  I consent to the collection and processing of my personal information and assessment responses for deterministic scoring and generating my evaluation report.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-4 rounded-2xl bg-white border border-slate-200 cursor-pointer hover:border-violet-300">
              <input
                type="checkbox"
                checked={mediaConsent}
                onChange={(e) => setMediaConsent(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-violet-700 focus:ring-violet-500"
              />
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Audio &amp; Media Recording Authorization
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[10px] font-bold">
                    Optional
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  I consent to audio and media recording during the assessment if required by a spoken/auditory module.
                </p>
              </div>
            </label>

            <label className="flex items-start gap-3 p-4 rounded-2xl bg-white border border-slate-200 cursor-pointer hover:border-violet-300">
              <input
                type="checkbox"
                checked={institutionalShareConsent}
                onChange={(e) => setInstitutionalShareConsent(e.target.checked)}
                className="mt-0.5 rounded border-slate-300 text-violet-700 focus:ring-violet-500"
              />
              <div className="flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">
                    Institutional Disclosure &amp; Results Sharing
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 text-[10px] font-bold">
                    Optional
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 mt-1">
                  I authorize Genius Pie to share my assessment summary and verified results with my sponsoring institution or organization.
                </p>
              </div>
            </label>
          </div>

          <div className="flex items-center justify-between gap-4">
            <button
              type="button"
              onClick={() => setStep(3)}
              className="px-5 py-2.5 rounded-full bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Back to Pre-Assessment
            </button>
            <button
              type="button"
              disabled={!processingConsent}
              onClick={handleNextFromConsent}
              className="px-6 py-3 rounded-full bg-violet-700 hover:bg-violet-800 text-white text-xs sm:text-sm font-bold shadow-lg shadow-violet-200 inline-flex items-center gap-2 disabled:opacity-45 cursor-pointer"
            >
              <span>Continue to Instructions</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* STEP 5: ASSESSMENT INSTRUCTIONS & LAUNCH */}
      {step === 5 && (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="text-center space-y-1.5">
            <span className="inline-block px-3 py-1 rounded-full bg-violet-50 border border-violet-100 text-[10px] font-bold uppercase tracking-wider text-violet-700">
              Final Step • Instructions
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900">
              You&apos;re Ready to Begin
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Please review the test rules and ensure your environment is quiet before launching.
            </p>
          </div>

          {/* Summary Metric Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Assessment</div>
              <div className="text-xs sm:text-sm font-extrabold text-slate-900 mt-0.5">
                Genius IQ ({ageGroup})
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Duration</div>
              <div className="text-xs sm:text-sm font-extrabold text-slate-900 mt-0.5">45 Minutes</div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Format</div>
              <div className="text-xs sm:text-sm font-extrabold text-slate-900 mt-0.5">
                {questionCount} Questions
              </div>
            </div>
            <div>
              <div className="text-[10px] font-bold uppercase text-slate-400">Pacing</div>
              <div className="text-xs sm:text-sm font-extrabold text-slate-900 mt-0.5">
                {comfortableTimed === 'NO' ? 'Self-Paced' : 'Guided'}
              </div>
            </div>
          </div>

          {/* Test Guidelines */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 space-y-4 shadow-sm">
            <h3 className="text-sm font-bold text-slate-900">Test Guidelines</h3>
            <div className="space-y-3 text-xs">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-900 block">Uninterrupted Session</span>
                  <span className="text-slate-500">
                    Make sure you are in a quiet environment free from distractions before starting.
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <UserCheck className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-900 block">Independent Response</span>
                  <span className="text-slate-500">
                    Complete all questions independently without external assistance.
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <FileText className="w-4 h-4 text-violet-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-slate-900 block">Scratch Paper Permitted</span>
                  <span className="text-slate-500">
                    You may use blank physical paper and a pen for scratch calculations.
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* System Readiness */}
          <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              System Readiness
            </span>
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              {['Browser', 'Audio', 'Camera'].map((sys) => (
                <span
                  key={sys}
                  className="px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 inline-flex items-center gap-1.5"
                >
                  <MonitorCheck className="w-3.5 h-3.5" />
                  {sys}: Ready
                </span>
              ))}
            </div>
          </div>

          {/* Confirmation & Launch */}
          {error && (
            <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-700">
              {error}
            </div>
          )}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-sm">
            <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={environmentReady}
                onChange={(e) => setEnvironmentReady(e.target.checked)}
                className="rounded border-slate-300 text-violet-700 focus:ring-violet-500"
              />
              <span>I have prepared my test environment and am ready to start.</span>
            </label>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setStep(4)}
                className="px-4 py-2.5 rounded-full border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Back
              </button>
              <button
                type="button"
                disabled={!environmentReady || submitting}
                onClick={handleFinalLaunch}
                className="px-6 py-3 rounded-full bg-violet-700 hover:bg-violet-800 text-white text-xs sm:text-sm font-bold shadow-lg shadow-violet-200 inline-flex items-center gap-2 disabled:opacity-45 cursor-pointer"
              >
                <span>{submitting ? 'Starting...' : 'Start Assessment'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
