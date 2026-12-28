import React, { useEffect, useState } from 'react';
import type { OpportunityLevel, StudentProfileDTO, AssessmentResultDTO } from '@geniuspie/shared';
import { ShieldCheck, Save, FilePlus2, Trash2, Award } from 'lucide-react';
import { getMyProfile, updateMyProfile } from '../api/unified-os.api';

const COMMON_DOCUMENTS = [
  'Income Certificate',
  'Class 12 Marksheet',
  'Aadhaar Card',
  'Nativity Certificate',
  'Academic Transcripts',
  'APS Certificate (India)'
];

export const ProfileSettingsView: React.FC = () => {
  const [profile, setProfile] = useState<StudentProfileDTO | null>(null);
  const [assessmentResult, setAssessmentResult] = useState<AssessmentResultDTO | null>(null);
  const [fullName, setFullName] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [age, setAge] = useState<string>('');
  const [educationLevel, setEducationLevel] = useState<OpportunityLevel>('SCHOOL');
  const [stream, setStream] = useState('');
  const [academicPercentage, setAcademicPercentage] = useState<string>('');
  const [familyIncome, setFamilyIncome] = useState<string>('');
  const [nationality, setNationality] = useState('India');
  const [state, setState] = useState('');
  const [parentalConsentVerified, setParentalConsentVerified] = useState(false);
  const [uploadedDocuments, setUploadedDocuments] = useState<string[]>([]);
  const [customDoc, setCustomDoc] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    getMyProfile()
      .then((res) => {
        const p = res.profile;
        setProfile(p);
        setAssessmentResult(res.assessmentResult);
        setFullName(p.fullName || '');
        setDateOfBirth(p.dateOfBirth || '');
        setAge(p.age !== undefined ? String(p.age) : '');
        setEducationLevel(p.educationLevel || 'SCHOOL');
        setStream(p.stream || '');
        setAcademicPercentage(
          p.academicPercentage !== undefined ? String(p.academicPercentage) : ''
        );
        setFamilyIncome(p.familyIncome !== undefined ? String(p.familyIncome) : '');
        setNationality(p.nationality || 'India');
        setState(p.state || '');
        setParentalConsentVerified(Boolean(p.parentalConsentVerified));
        setUploadedDocuments(p.uploadedDocuments || []);
      })
      .catch(() => {});
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const res = await updateMyProfile({
        fullName: fullName || undefined,
        dateOfBirth: dateOfBirth || undefined,
        age: age ? Number(age) : undefined,
        educationLevel,
        stream: stream || undefined,
        academicPercentage: academicPercentage ? Number(academicPercentage) : undefined,
        familyIncome: familyIncome ? Number(familyIncome) : undefined,
        nationality: nationality || 'India',
        state: state || undefined,
        parentalConsentVerified,
        uploadedDocuments
      });
      setProfile(res.profile);
      setMessage('Profile & document vault saved.');
    } catch (err) {
      setMessage(err instanceof Error ? err.message : 'Failed to save profile.');
    } finally {
      setSaving(false);
    }
  };

  const toggleDoc = (docName: string) => {
    setUploadedDocuments((prev) =>
      prev.includes(docName) ? prev.filter((d) => d !== docName) : [...prev, docName]
    );
  };

  const handleAddCustomDoc = () => {
    const trimmed = customDoc.trim();
    if (!trimmed) return;
    if (!uploadedDocuments.includes(trimmed)) {
      setUploadedDocuments((prev) => [...prev, trimmed]);
    }
    setCustomDoc('');
  };

  const initials = (fullName || 'Student')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <div>
        <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
          Profile Settings
        </h2>
        <p className="text-sm text-slate-500">
          Manage your academic credentials, document vault, and guardian consent status.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 1/3 Avatar & Consent Card */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 text-center space-y-4">
            <div className="w-20 h-20 rounded-full bg-indigo-600 text-white text-2xl font-extrabold flex items-center justify-center mx-auto shadow-md">
              {initials}
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-900">{fullName || 'Student Profile'}</h3>
              <p className="text-xs text-slate-500">
                {educationLevel} {stream ? `• ${stream}` : ''} • {state || nationality}
              </p>
            </div>

            <div
              className={`p-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-2 ${
                parentalConsentVerified
                  ? 'bg-green-50 border-green-200 text-green-700'
                  : 'bg-amber-50 border-amber-200 text-amber-700'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>
                {parentalConsentVerified
                  ? 'Guardian Consent Verified'
                  : 'Guardian Consent Pending'}
              </span>
            </div>
          </div>

          {/* Genius Test History List */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-3">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Award className="w-4 h-4 text-indigo-600" />
              <span>Genius Test History</span>
            </h4>
            {assessmentResult ? (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-1">
                <div className="flex justify-between font-bold text-slate-800">
                  <span>{assessmentResult.overallTier}</span>
                  <span className="text-indigo-600">{assessmentResult.overallPercentage}%</span>
                </div>
                <p className="text-slate-500">Attempt: {assessmentResult.attemptId}</p>
              </div>
            ) : (
              <p className="text-xs text-slate-500">
                No linked Genius Test attempt yet. Complete the assessment to sync cognitive strengths.
              </p>
            )}
          </div>
        </div>

        {/* Right 2/3 Form & Document Vault */}
        <form onSubmit={handleSave} className="lg:col-span-2 space-y-6">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">Personal &amp; Academic Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Full Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Date of Birth</label>
                <input
                  type="date"
                  value={dateOfBirth}
                  onChange={(e) => setDateOfBirth(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Age</label>
                <input
                  type="number"
                  min={3}
                  max={100}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Education Level</label>
                <select
                  value={educationLevel}
                  onChange={(e) => setEducationLevel(e.target.value as OpportunityLevel)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800"
                >
                  <option value="SCHOOL">School (Class 4–12)</option>
                  <option value="UG">Undergraduate (UG)</option>
                  <option value="PG">Postgraduate (PG)</option>
                  <option value="PHD">PhD / Research</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Academic Percentage (%)</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  step="0.1"
                  value={academicPercentage}
                  onChange={(e) => setAcademicPercentage(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Annual Family Income (INR)</label>
                <input
                  type="number"
                  min={0}
                  value={familyIncome}
                  onChange={(e) => setFamilyIncome(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">State / Domicile</label>
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Nationality</label>
                <input
                  type="text"
                  value={nationality}
                  onChange={(e) => setNationality(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-600 block mb-1">Stream</label>
                <input
                  type="text"
                  value={stream}
                  onChange={(e) => setStream(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm text-slate-800"
                />
              </div>
            </div>

            <label className="inline-flex items-center space-x-2 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={parentalConsentVerified}
                onChange={(e) => setParentalConsentVerified(e.target.checked)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
              />
              <span className="text-xs font-medium text-slate-700">
                Parental / Guardian Consent Verified (required for under-18 students)
              </span>
            </label>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Uploaded Document Vault</h3>
              <span className="text-xs text-slate-500">{uploadedDocuments.length} on file</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {COMMON_DOCUMENTS.map((doc) => {
                const active = uploadedDocuments.includes(doc);
                return (
                  <button
                    type="button"
                    key={doc}
                    onClick={() => toggleDoc(doc)}
                    className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      active
                        ? 'bg-green-50 border-green-300 text-green-700'
                        : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {active ? '✓ ' : '+ '}
                    {doc}
                  </button>
                );
              })}
            </div>

            <div className="flex gap-2">
              <input
                type="text"
                value={customDoc}
                onChange={(e) => setCustomDoc(e.target.value)}
                placeholder="Add custom document name..."
                className="flex-1 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800"
              />
              <button
                type="button"
                onClick={handleAddCustomDoc}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <FilePlus2 className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            {uploadedDocuments.length > 0 && (
              <div className="space-y-1.5">
                {uploadedDocuments.map((doc) => (
                  <div
                    key={doc}
                    className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50 border border-slate-100 text-xs text-slate-700"
                  >
                    <span>{doc}</span>
                    <button
                      type="button"
                      onClick={() => toggleDoc(doc)}
                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                      aria-label={`Remove ${doc}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {message && (
            <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200 text-xs font-medium text-indigo-800">
              {message} {profile ? `(User ID: ${profile.userId})` : ''}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Changes'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
