import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, User, Calendar, GraduationCap, CheckCircle2 } from 'lucide-react';
import logoImg from '../assets/geniuspie-logo.png';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { UserProfile, calculateAgeFromDob } from '../types/journey';

interface ProfileSetupViewProps {
  initialProfile: UserProfile;
  onSaveProfile: (profile: Partial<UserProfile>) => void;
  onBackToWelcome: () => void;
}

export const ProfileSetupView: React.FC<ProfileSetupViewProps> = ({
  initialProfile,
  onSaveProfile,
  onBackToWelcome
}) => {
  const [fullName, setFullName] = useState(initialProfile.fullName || '');
  const [dateOfBirth, setDateOfBirth] = useState(initialProfile.dateOfBirth || '2008-04-15');
  const [educationLevel, setEducationLevel] = useState(initialProfile.educationLevel || 'Grade 11 (Junior)');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const calculatedAge = calculateAgeFromDob(dateOfBirth);

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    if (!fullName.trim()) {
      newErrors.fullName = 'Full name is required';
    } else if (fullName.trim().length < 2) {
      newErrors.fullName = 'Full name must be at least 2 characters';
    } else if (fullName.trim().length > 100) {
      newErrors.fullName = 'Full name cannot exceed 100 characters';
    }

    if (!dateOfBirth) {
      newErrors.dateOfBirth = 'Date of birth is required';
    } else if (calculatedAge === null || calculatedAge < 3 || calculatedAge > 100) {
      newErrors.dateOfBirth = 'Please enter a realistic date of birth (ages 3–100)';
    }

    if (!educationLevel) {
      newErrors.educationLevel = 'Please select your current educational level';
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      return;
    }

    onSaveProfile({
      fullName: fullName.trim(),
      dateOfBirth,
      calculatedAge,
      educationLevel,
      isProfileCompleted: true
    });
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between antialiased selection:bg-purple-600 selection:text-white">
      {/* Brand Header */}
      <header className="h-16 border-b border-slate-800/80 bg-slate-950/70 backdrop-blur-md px-6 sm:px-12 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-9 h-9 rounded-xl bg-white p-1 flex items-center justify-center shrink-0 border border-purple-500/30">
            <img src={logoImg} alt="GeniusPie Logo" className="w-full h-full object-contain" />
          </div>
          <span className="font-extrabold text-base tracking-tight text-white">GeniusPie</span>
        </div>
        <Badge variant="outline" size="sm">
          Onboarding Walkthrough
        </Badge>
      </header>

      {/* Main Form Center */}
      <main className="flex-1 flex items-center justify-center p-4 sm:p-6 lg:p-8">
        <div className="w-full max-w-xl space-y-6">
          {/* Progress / Step Indicator */}
          <div className="flex items-center justify-between text-xs text-slate-400">
            <button
              type="button"
              onClick={onBackToWelcome}
              className="inline-flex items-center space-x-1.5 text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Welcome</span>
            </button>
            <span className="font-mono text-purple-400 font-semibold">Step 1 of 2: Learner Calibration</span>
          </div>

          {/* Form Card */}
          <Card variant="elevated" className="border-purple-500/30 bg-slate-900/90 shadow-2xl">
            <form onSubmit={handleSubmit}>
              <CardHeader className="space-y-2 pb-4 border-b border-slate-800/80">
                <div className="flex items-center space-x-2">
                  <Badge variant="primary" size="sm">
                    Profile Calibration
                  </Badge>
                  <span className="text-xs text-slate-400">Prototype Setup</span>
                </div>
                <CardTitle className="text-xl sm:text-2xl font-bold text-white tracking-tight">
                  Set Up Your Learner Profile
                </CardTitle>
                <CardDescription className="text-xs sm:text-sm text-slate-300">
                  Provide your baseline academic details to calibrate appropriate diagnostic assessment levels and personalized stream recommendations.
                </CardDescription>
              </CardHeader>

              <CardContent className="space-y-4 pt-6">
                {/* Full Name */}
                <div className="space-y-1.5">
                  <Input
                    label="Full Name"
                    placeholder="e.g. Alex Rivera"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (errors.fullName) {
                        setErrors((prev) => ({ ...prev, fullName: '' }));
                      }
                    }}
                    error={errors.fullName}
                    required
                  />
                  <span className="text-[11px] text-slate-500 flex items-center space-x-1">
                    <User className="w-3 h-3 text-slate-400" />
                    <span>Used to personalize your dashboard and assessment reports.</span>
                  </span>
                </div>

                {/* Date of Birth & Age Calculation */}
                <div className="space-y-1.5">
                  <Input
                    label="Date of Birth"
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => {
                      setDateOfBirth(e.target.value);
                      if (errors.dateOfBirth) {
                        setErrors((prev) => ({ ...prev, dateOfBirth: '' }));
                      }
                    }}
                    error={errors.dateOfBirth}
                    required
                  />
                  <div className="flex items-center justify-between text-[11px] text-slate-400 bg-slate-950/70 p-2.5 rounded-xl border border-slate-800">
                    <div className="flex items-center space-x-2">
                      <Calendar className="w-3.5 h-3.5 text-purple-400" />
                      <span>Dynamically Calculated Age:</span>
                    </div>
                    <span className="font-bold text-white font-mono bg-purple-950/60 text-purple-300 px-2 py-0.5 rounded border border-purple-500/20">
                      {calculatedAge !== null ? `${calculatedAge} Years Old` : 'Invalid Date'}
                    </span>
                  </div>
                </div>

                {/* Education Level */}
                <div className="space-y-1.5">
                  <Select
                    label="Current Education Level"
                    value={educationLevel}
                    onChange={(e) => {
                      setEducationLevel(e.target.value);
                      if (errors.educationLevel) {
                        setErrors((prev) => ({ ...prev, educationLevel: '' }));
                      }
                    }}
                    error={errors.educationLevel}
                    required
                  >
                    <option value="Grade 8 (Middle School)">Grade 8 (Middle School)</option>
                    <option value="Grade 9 (Freshman)">Grade 9 (Freshman)</option>
                    <option value="Grade 10 (Sophomore)">Grade 10 (Sophomore)</option>
                    <option value="Grade 11 (Junior)">Grade 11 (Junior)</option>
                    <option value="Grade 12 (Senior)">Grade 12 (Senior)</option>
                    <option value="Undergraduate Year 1">Undergraduate Year 1</option>
                    <option value="Undergraduate Year 2-4">Undergraduate Year 2–4</option>
                    <option value="Post-Graduate / Working Adult">Post-Graduate / Working Adult</option>
                    <option value="Other">Other / Elementary</option>
                  </Select>
                  <span className="text-[11px] text-slate-500 flex items-center space-x-1">
                    <GraduationCap className="w-3 h-3 text-slate-400" />
                    <span>Determines academic stream calibration and exam roadmap timelines.</span>
                  </span>
                </div>
              </CardContent>

              <CardFooter className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-6 border-t border-slate-800/80">
                <Button
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={onBackToWelcome}
                  leftIcon={<ArrowLeft className="w-4 h-4" />}
                >
                  Back
                </Button>

                <Button
                  type="submit"
                  variant="primary"
                  size="md"
                  rightIcon={<ArrowRight className="w-4 h-4" />}
                  className="shadow-md shadow-purple-900/40"
                >
                  Save & Launch Dashboard
                </Button>
              </CardFooter>
            </form>
          </Card>

          {/* Reassurance Notice */}
          <div className="flex items-center justify-center space-x-2 text-xs text-slate-500 text-center">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Prototype state is stored locally for this session. No password required.</span>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 px-6 py-4 text-center text-xs text-slate-400 bg-slate-950/80">
        <p>GeniusPie &copy; {new Date().getFullYear()} &mdash; Career & Aptitude Intelligence Platform</p>
      </footer>
    </div>
  );
};
