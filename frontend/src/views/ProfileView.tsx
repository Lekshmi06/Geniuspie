import React, { useState } from 'react';
import { Save, Bell, Shield } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Badge } from '../components/ui/Badge';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { UserProfile } from '../types/journey';

interface ProfileViewProps {
  userProfile?: UserProfile;
  onUpdateProfile?: (profile: Partial<UserProfile>) => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  userProfile,
  onUpdateProfile
}) => {
  const [fullName, setFullName] = useState(userProfile?.fullName || 'Alex Rivera');
  const [email, setEmail] = useState('alex.rivera@example.com');
  const [currentGrade, setCurrentGrade] = useState(userProfile?.educationLevel || 'Grade 11 (Junior)');
  const [targetDegree, setTargetDegree] = useState('Computer Science & Robotics');
  const [preferredCountry, setPreferredCountry] = useState('United States & Canada');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (onUpdateProfile) {
      onUpdateProfile({
        fullName: fullName.trim(),
        educationLevel: currentGrade
      });
    }
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      {/* Header */}
      <div className="space-y-2">
        <div className="flex items-center space-x-2">
          <Badge variant="primary" size="sm">
            Account & Preferences
          </Badge>
          <span className="text-xs text-slate-400">Student Profile</span>
        </div>
        <h2 className="text-2xl font-bold text-white tracking-tight">Academic Profile & Settings</h2>
        <p className="text-xs sm:text-sm text-slate-300">
          Manage your personal details, target academic disciplines, and study destination preferences.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Basic Information */}
        <Card variant="default">
          <CardHeader>
            <CardTitle>Personal Information</CardTitle>
            <CardDescription>Your primary contact details and identity credentials</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="e.g. Alex Rivera"
              required
            />
            <Input
              label="Email Address (Demo Placeholder)"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="e.g. alex@example.com"
              required
            />
          </CardContent>
        </Card>

        {/* Academic Preferences */}
        <Card variant="default">
          <CardHeader>
            <CardTitle>Academic & Career Aspirations</CardTitle>
            <CardDescription>These preferences guide the recommendation engine</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label="Current Education Level"
              value={currentGrade}
              onChange={(e) => setCurrentGrade(e.target.value)}
            >
              <option value="Grade 8 (Middle School)">Grade 8 (Middle School)</option>
              <option value="Grade 9 (Freshman)">Grade 9 (Freshman)</option>
              <option value="Grade 10 (Sophomore)">Grade 10 (Sophomore)</option>
              <option value="Grade 11 (Junior)">Grade 11 (Junior)</option>
              <option value="Grade 12 (Senior)">Grade 12 (Senior)</option>
              <option value="Undergraduate Year 1">Undergraduate Year 1</option>
              <option value="Undergraduate Year 2–4">Undergraduate Year 2–4</option>
              <option value="Post-Graduate / Working Adult">Post-Graduate / Working Adult</option>
              <option value="Other">Other / Elementary</option>
            </Select>

            <Select
              label="Preferred Study Destination"
              value={preferredCountry}
              onChange={(e) => setPreferredCountry(e.target.value)}
            >
              <option value="United States & Canada">United States & Canada</option>
              <option value="United Kingdom & Europe">United Kingdom & Europe</option>
              <option value="Australia & New Zealand">Australia & New Zealand</option>
              <option value="Singapore & Asia Pacific">Singapore & Asia Pacific</option>
              <option value="Domestic / Home Country">Domestic / Home Country</option>
            </Select>

            <div className="sm:col-span-2">
              <Input
                label="Primary Target Degree / Major"
                value={targetDegree}
                onChange={(e) => setTargetDegree(e.target.value)}
                placeholder="e.g. Computer Science, Aerospace Engineering"
                helperText="You can refine this based on your Genius Assessment outcomes"
              />
            </div>
          </CardContent>
        </Card>

        {/* System Settings & Notifications */}
        <Card variant="default">
          <CardHeader>
            <CardTitle>Platform Preferences</CardTitle>
            <CardDescription>Notification channels and privacy flags</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="flex items-center space-x-3">
                <Bell className="w-4 h-4 text-purple-400" />
                <div>
                  <span className="text-xs font-semibold text-slate-200 block">Scholarship Deadline Alerts</span>
                  <span className="text-[11px] text-slate-400">Receive email reminders 14 days before closing dates</span>
                </div>
              </div>
              <input type="checkbox" defaultChecked className="accent-purple-600 w-4 h-4 rounded cursor-pointer" />
            </div>

            <div className="flex items-center justify-between p-3 rounded-xl bg-slate-900/60 border border-slate-800">
              <div className="flex items-center space-x-3">
                <Shield className="w-4 h-4 text-indigo-400" />
                <div>
                  <span className="text-xs font-semibold text-slate-200 block">Anonymized Career Diagnostic Analytics</span>
                  <span className="text-[11px] text-slate-400">Permit aggregate percentile ranking without sharing personal data</span>
                </div>
              </div>
              <input type="checkbox" defaultChecked className="accent-purple-600 w-4 h-4 rounded cursor-pointer" />
            </div>
          </CardContent>
          <CardFooter className="justify-between">
            {savedSuccess ? (
              <Badge variant="success" size="sm">
                Profile updated for current session!
              </Badge>
            ) : (
              <span className="text-[11px] text-slate-500">
                Changes update your active session state in real time.
              </span>
            )}
            <Button
              type="submit"
              variant="primary"
              size="sm"
              leftIcon={<Save className="w-3.5 h-3.5" />}
            >
              Save Profile
            </Button>
          </CardFooter>
        </Card>
      </form>
    </div>
  );
};
