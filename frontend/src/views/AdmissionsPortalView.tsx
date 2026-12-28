import React, { useEffect, useMemo, useState } from 'react';
import type { UniversityProgramDTO } from '@geniuspie/shared';
import {
  Bookmark,
  Check,
  ExternalLink,
  GitCompare,
  GraduationCap,
  MapPin,
  Search,
  Sparkles,
  X
} from 'lucide-react';
import { addToTracker, fetchAdmissionsPrograms } from '../api/unified-os.api';
import {
  mapUniversityProgramToStitchRecord,
  PortalAdmissionScope,
  StitchCollegeRecord
} from '../utils/admissionsMappers';
import { NavItemKey } from '../types/navigation';

type PortalTab = 'explore' | 'rankings' | 'exams' | 'scholarships' | 'applications';

interface AdmissionsPortalViewProps {
  initialScope?: PortalAdmissionScope;
  onScopeChange?: (scope: PortalAdmissionScope) => void;
  onNavigate?: (view: NavItemKey) => void;
  onSelectProgram?: (program: UniversityProgramDTO) => void;
}

export const AdmissionsPortalView: React.FC<AdmissionsPortalViewProps> = ({
  initialScope = 'DOMESTIC',
  onScopeChange,
  onNavigate,
  onSelectProgram
}) => {
  const [scope, setScope] = useState<PortalAdmissionScope>(initialScope);
  const [activeTab, setActiveTab] = useState<PortalTab>('explore');
  const [search, setSearch] = useState<string>('');
  const [sortBy, setSortBy] = useState<'rank' | 'fee_asc'>('rank');

  // Domestic Filters
  const [domStream, setDomStream] = useState<string>('');
  const [domDegree, setDomDegree] = useState<string>('');
  const [domState, setDomState] = useState<string>('');
  const [domType, setDomType] = useState<string>('');
  const [domMaxFeeLakhs, setDomMaxFeeLakhs] = useState<number>(10);
  const [domNaac, setDomNaac] = useState<string>('');
  const [domNirfMax, setDomNirfMax] = useState<number>(100);
  const [domExam, setDomExam] = useState<string>('');
  const [domHostelOnly, setDomHostelOnly] = useState<boolean>(false);

  // Abroad Filters
  const [abrCountry, setAbrCountry] = useState<string>('');
  const [abrDegree, setAbrDegree] = useState<string>('');
  const [abrIntake, setAbrIntake] = useState<string>('');
  const [abrMaxTuitionK, setAbrMaxTuitionK] = useState<number>(75);
  const [abrQsMax, setAbrQsMax] = useState<number>(100);
  const [abrTest, setAbrTest] = useState<string>('');
  const [abrPswOnly, setAbrPswOnly] = useState<boolean>(false);

  const [liveRecords, setLiveRecords] = useState<StitchCollegeRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [showCompareModal, setShowCompareModal] = useState<boolean>(false);
  const [savedCodes, setSavedCodes] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setScope(initialScope);
  }, [initialScope]);

  const loadPortalPrograms = React.useCallback(
    async (liveSearch = false) => {
      setLoading(true);
      setError(null);
      const effectiveCountry =
        scope === 'DOMESTIC' ? 'India' : abrCountry || undefined;
      const effectiveDegree =
        scope === 'DOMESTIC'
          ? domDegree === 'MBA'
            ? 'PG'
            : domDegree || undefined
          : abrDegree === 'MBA'
            ? 'PG'
            : abrDegree || undefined;
      const qParts = [
        search.trim(),
        scope === 'DOMESTIC' ? domState : '',
        scope === 'DOMESTIC' ? domStream : '',
        (scope === 'DOMESTIC' ? domDegree : abrDegree) === 'MBA' ? 'MBA' : ''
      ]
        .filter(Boolean)
        .join(' ')
        .trim();

      try {
        const res = await fetchAdmissionsPrograms({
          q: qParts || undefined,
          country: effectiveCountry,
          degreeLevel: effectiveDegree,
          intake: scope === 'ABROAD' && abrIntake ? abrIntake : undefined,
          limit: 25,
          live: liveSearch || Boolean(qParts)
        });
        setLiveRecords(res.programs.map(mapUniversityProgramToStitchRecord));
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Failed to load live university programs.'
        );
      } finally {
        setLoading(false);
      }
    },
    [scope, search, domState, domStream, domDegree, abrCountry, abrDegree, abrIntake]
  );

  useEffect(() => {
    loadPortalPrograms(false);
  }, [scope, domDegree, abrCountry, abrDegree, abrIntake]);

  const handleSwitchScope = (next: PortalAdmissionScope) => {
    setScope(next);
    setActiveTab('explore');
    setCompareIds([]);
    onScopeChange?.(next);
  };

  const handleClearFilters = () => {
    setSearch('');
    setDomStream('');
    setDomDegree('');
    setDomState('');
    setDomType('');
    setDomMaxFeeLakhs(10);
    setDomNaac('');
    setDomNirfMax(100);
    setDomExam('');
    setDomHostelOnly(false);

    setAbrCountry('');
    setAbrDegree('');
    setAbrIntake('');
    setAbrMaxTuitionK(75);
    setAbrQsMax(100);
    setAbrTest('');
    setAbrPswOnly(false);
  };

  const baseRecords = useMemo(() => {
    const liveForScope = liveRecords.filter((r) => r.scope === scope);
    const seen = new Set<string>();
    const combined: StitchCollegeRecord[] = [];
    for (const item of liveForScope) {
      const key = item.programCode.toUpperCase();
      if (!seen.has(key)) {
        seen.add(key);
        combined.push(item);
      }
    }
    return combined;
  }, [scope, liveRecords]);

  const filteredRecords = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = baseRecords.filter((item) => {
      if (q) {
        const hay = `${item.name} ${item.location} ${item.popularCourses} ${item.examValue}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (scope === 'DOMESTIC') {
        if (domStream && item.stream !== domStream) return false;
        if (domDegree && !item.degreeLevels.includes(domDegree as 'UG')) return false;
        if (domState && !item.location.toLowerCase().includes(domState.toLowerCase())) return false;
        if (domType && !item.institutionType.toLowerCase().includes(domType.toLowerCase())) return false;
        if (item.annualFeeNumeric > domMaxFeeLakhs) return false;
        if (domNaac && item.naacGrade !== domNaac) return false;
        if (item.rankNumber > domNirfMax) return false;
        if (
          domExam &&
          !item.acceptedExams.some((e) => e.toLowerCase().includes(domExam.toLowerCase()))
        ) {
          return false;
        }
        if (domHostelOnly && !item.hostelAvailable) return false;
      } else {
        if (
          abrCountry &&
          !item.stateOrCountry.toLowerCase().includes(abrCountry.toLowerCase()) &&
          !item.location.toLowerCase().includes(abrCountry.toLowerCase())
        ) {
          return false;
        }
        if (abrDegree && !item.degreeLevels.includes(abrDegree as 'PG')) return false;
        if (abrIntake && item.intakeSeason && !item.intakeSeason.includes(abrIntake)) return false;
        if (item.annualFeeNumeric > abrMaxTuitionK) return false;
        if (item.rankNumber > abrQsMax) return false;
        if (
          abrTest &&
          !item.acceptedExams.some((e) => e.toLowerCase().includes(abrTest.toLowerCase()))
        ) {
          return false;
        }
        if (abrPswOnly && !item.pswAvailable) return false;
      }
      return true;
    });

    if (sortBy === 'fee_asc') {
      return [...list].sort((a, b) => a.annualFeeNumeric - b.annualFeeNumeric);
    }
    return [...list].sort((a, b) => a.rankNumber - b.rankNumber);
  }, [
    baseRecords,
    search,
    scope,
    sortBy,
    domStream,
    domDegree,
    domState,
    domType,
    domMaxFeeLakhs,
    domNaac,
    domNirfMax,
    domExam,
    domHostelOnly,
    abrCountry,
    abrDegree,
    abrIntake,
    abrMaxTuitionK,
    abrQsMax,
    abrTest,
    abrPswOnly
  ]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const comparedItems = useMemo(
    () => baseRecords.filter((r) => compareIds.includes(r.id)),
    [baseRecords, compareIds]
  );

  const handleSave = async (item: StitchCollegeRecord) => {
    try {
      await addToTracker({
        itemType: 'ADMISSION',
        programId: item.programCode,
        programData: item.rawProgram ?? {
          id: item.id,
          schemaVersion: 1,
          source: 'STITCH_ADMISSIONS_PORTAL',
          lastVerifiedAt: new Date().toISOString(),
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          status: 'ACTIVE',
          programCode: item.programCode,
          universityName: item.name,
          programName: item.popularCourses,
          country: scope === 'DOMESTIC' ? 'India' : item.stateOrCountry,
          degreeLevel: item.degreeLevels[0] === 'MBA' ? 'PG' : (item.degreeLevels[0] as 'UG' | 'PG' | 'PHD') || 'UG',
          nriQuotaAvailable: false,
          intakeMonths: ['September'],
          tuitionFee: {
            amount: Math.round(item.annualFeeNumeric * (scope === 'DOMESTIC' ? 100000 : 1000)),
            currency: scope === 'DOMESTIC' ? 'INR' : 'USD',
            period: 'per_year'
          },
          eligibilityCriteria: [],
          examRequirements: [],
          documentRequirements: []
        }
      });
      setSavedCodes((prev) => ({ ...prev, [item.programCode]: true }));
    } catch {
      // Ignore duplicate
    }
  };

  const handleViewDetails = (item: StitchCollegeRecord) => {
    if (item.rawProgram && onSelectProgram) {
      onSelectProgram(item.rawProgram);
      return;
    }
    if (onSelectProgram) {
      onSelectProgram({
        id: item.id,
        schemaVersion: 1,
        programCode: item.programCode,
        source: 'LIVE_VERIFIED_PORTAL',
        lastVerifiedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status: 'ACTIVE',
        universityName: item.name,
        programName: item.popularCourses,
        country: scope === 'DOMESTIC' ? 'India' : item.stateOrCountry,
        state: item.location,
        degreeLevel: (item.degreeLevels[0] === 'MBA' ? 'PG' : item.degreeLevels[0]) as 'UG' | 'PG' | 'PHD',
        nriQuotaAvailable: item.featureBadges.includes('NRI Quota'),
        intakeMonths: [item.intakeSeason || 'Fall 2026'],
        tuitionFee: {
          amount: Math.round(item.annualFeeNumeric * (scope === 'DOMESTIC' ? 100000 : 1000)),
          currency: scope === 'DOMESTIC' ? 'INR' : 'USD',
          period: 'per_year'
        },
        qsRanking: scope === 'ABROAD' ? item.rankNumber : undefined,
        postStudyWorkVisa: item.pswAvailable ? item.highlightFeature : undefined,
        officialUrl: item.officialUrl,
        applicationUrl: item.officialUrl,
        deadline: item.deadlineValue,
        eligibilityCriteria: [],
        examRequirements: item.acceptedExams.map((e) => ({ examName: e, isMandatory: true })),
        documentRequirements: []
      });
    }
  };

  const subTabs: Array<{ id: PortalTab; label: string; count?: number }> =
    scope === 'DOMESTIC'
      ? [
          { id: 'explore', label: 'Explore Colleges' },
          { id: 'rankings', label: 'Rankings' },
          { id: 'exams', label: 'Entrance Exams' },
          { id: 'scholarships', label: 'Scholarships' },
          { id: 'applications', label: 'My Applications', count: Object.keys(savedCodes).length }
        ]
      : [
          { id: 'explore', label: 'Explore Universities' },
          { id: 'rankings', label: 'QS & THE Rankings' },
          { id: 'exams', label: 'IELTS / GRE / SAT' },
          { id: 'scholarships', label: 'Global Scholarships' },
          { id: 'applications', label: 'My Applications', count: Object.keys(savedCodes).length }
        ];

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Top Banner + Mode Switcher Pill */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
              {scope === 'DOMESTIC' ? 'Find Your Right-Fit College' : 'Study Abroad Destinations'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {scope === 'DOMESTIC'
                ? 'Compare verified NIRF rankings, NAAC grades, fees, and placement outcomes across India.'
                : 'Compare QS world rankings, tuition in USD/EUR, visa work rights, and intake deadlines globally.'}
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 self-start">
            <button
              type="button"
              onClick={() => handleSwitchScope('DOMESTIC')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                scope === 'DOMESTIC'
                  ? 'bg-[#0D47A1] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <MapPin className="w-3.5 h-3.5" />
              <span>Domestic Admission (India)</span>
            </button>
            <button
              type="button"
              onClick={() => handleSwitchScope('ABROAD')}
              className={`px-3.5 py-2 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                scope === 'ABROAD'
                  ? 'bg-[#0D47A1] text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>Abroad Admission</span>
            </button>
          </div>
        </div>

        {/* Sub-Tabs */}
        <div className="flex flex-wrap items-center gap-5 border-b border-slate-200 pt-1">
          {subTabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  if (tab.id === 'scholarships') {
                    onNavigate?.('career-scholarships');
                    return;
                  }
                  if (tab.id === 'applications') {
                    onNavigate?.('admissions-tracker');
                    return;
                  }
                  setActiveTab(tab.id);
                }}
                className={`pb-2.5 text-xs sm:text-sm font-semibold border-b-2 transition-colors cursor-pointer inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'border-[#0D47A1] text-[#0D47A1]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                <span>{tab.label}</span>
                {typeof tab.count === 'number' && tab.count > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-blue-50 text-[#0D47A1] text-[10px] font-bold">
                    {tab.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Full-Width Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            loadPortalPrograms(true);
          }}
          className="flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                scope === 'DOMESTIC'
                  ? 'Search by college, course or city'
                  : 'Search by university, country, or program (e.g., MS Data Science, Germany)'
              }
              className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-10 pr-4 py-2.5 text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#0D47A1] focus:bg-white"
            />
          </div>
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#0D47A1] hover:bg-blue-900 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Search Live</span>
          </button>
        </form>
      </div>

      {/* Main 2-Column Body: Left Filters + Right Results */}
      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
        {/* Left Filter Sidebar */}
        <aside className="lg:col-span-1 bg-white rounded-2xl border border-slate-200 p-4 space-y-4 shadow-xs text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
            <span className="font-extrabold text-slate-900 text-sm">Filters</span>
            <button
              type="button"
              onClick={handleClearFilters}
              className="text-xs font-bold text-[#0D47A1] hover:underline cursor-pointer"
            >
              Clear all
            </button>
          </div>

          {scope === 'DOMESTIC' ? (
            <>
              <div className="space-y-1.5">
                <span className="font-bold text-slate-700 block">Course / Stream</span>
                {['Engineering & Tech', 'Management (MBA/BBA)', 'Medical & Health', 'Law & Policy'].map(
                  (s) => (
                    <label key={s} className="flex items-center gap-2 cursor-pointer text-slate-600">
                      <input
                        type="checkbox"
                        checked={domStream === s}
                        onChange={() => setDomStream(domStream === s ? '' : s)}
                        className="rounded text-[#0D47A1]"
                      />
                      <span>{s}</span>
                    </label>
                  )
                )}
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-700 block">Degree Level</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {['UG', 'PG', 'Diploma', 'PhD'].map((d) => (
                    <label key={d} className="flex items-center gap-1.5 cursor-pointer text-slate-600">
                      <input
                        type="radio"
                        name="domDegree"
                        checked={domDegree === d}
                        onChange={() => setDomDegree(domDegree === d ? '' : d)}
                      />
                      <span>{d}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-700 block">State / City</span>
                <select
                  value={domState}
                  onChange={(e) => setDomState(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-700"
                >
                  <option value="">All States &amp; Cities</option>
                  <option value="Kerala">Kerala</option>
                  <option value="Karnataka">Karnataka</option>
                  <option value="Maharashtra">Maharashtra</option>
                  <option value="Tamil Nadu">Tamil Nadu</option>
                  <option value="Delhi">Delhi NCR</option>
                  <option value="Telangana">Telangana</option>
                </select>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-700 block">College Type</span>
                {['Government', 'Private', 'Deemed'].map((t) => (
                  <label key={t} className="flex items-center gap-2 cursor-pointer text-slate-600">
                    <input
                      type="radio"
                      name="domType"
                      checked={domType === t}
                      onChange={() => setDomType(domType === t ? '' : t)}
                    />
                    <span>{t}</span>
                  </label>
                ))}
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="flex justify-between font-bold text-slate-700">
                  <span>Annual Fees</span>
                  <span className="text-[#0D47A1]">Up to ₹{domMaxFeeLakhs}L</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={0.5}
                  value={domMaxFeeLakhs}
                  onChange={(e) => setDomMaxFeeLakhs(Number(e.target.value))}
                  className="w-full accent-[#0D47A1]"
                />
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-700 block">NAAC Grade</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {['A++', 'A+', 'A', 'B++'].map((g) => (
                    <label key={g} className="flex items-center gap-1.5 cursor-pointer text-slate-600">
                      <input
                        type="checkbox"
                        checked={domNaac === g}
                        onChange={() => setDomNaac(domNaac === g ? '' : g)}
                      />
                      <span>{g}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-700 block">NIRF Rank Range</span>
                {[10, 50, 100].map((r) => (
                  <label key={r} className="flex items-center gap-2 cursor-pointer text-slate-600">
                    <input
                      type="radio"
                      name="domNirf"
                      checked={domNirfMax === r}
                      onChange={() => setDomNirfMax(r)}
                    />
                    <span>Top {r}</span>
                  </label>
                ))}
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-700 block">Entrance Exam</span>
                {['JEE Main', 'KEAM', 'CUET UG', 'GATE / CAT'].map((ex) => (
                  <label key={ex} className="flex items-center gap-2 cursor-pointer text-slate-600">
                    <input
                      type="radio"
                      name="domExam"
                      checked={domExam === ex}
                      onChange={() => setDomExam(domExam === ex ? '' : ex)}
                    />
                    <span>{ex}</span>
                  </label>
                ))}
              </div>

              <label className="flex items-center justify-between pt-2 border-t border-slate-100 font-bold text-slate-700 cursor-pointer">
                <span>Hostel Available</span>
                <input
                  type="checkbox"
                  checked={domHostelOnly}
                  onChange={(e) => setDomHostelOnly(e.target.checked)}
                  className="rounded text-[#0D47A1]"
                />
              </label>
            </>
          ) : (
            <>
              <div className="space-y-1.5">
                <span className="font-bold text-slate-700 block">Destination Country</span>
                {['United States', 'United Kingdom', 'Germany', 'Canada & Australia'].map((c) => (
                  <label key={c} className="flex items-center gap-2 cursor-pointer text-slate-600">
                    <input
                      type="checkbox"
                      checked={abrCountry === c}
                      onChange={() => setAbrCountry(abrCountry === c ? '' : c)}
                    />
                    <span>{c}</span>
                  </label>
                ))}
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-700 block">Degree Level</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {[
                    { id: 'UG', label: "Bachelor's" },
                    { id: 'PG', label: "Master's" },
                    { id: 'MBA', label: 'MBA' },
                    { id: 'PhD', label: 'PhD' }
                  ].map((d) => (
                    <label key={d.id} className="flex items-center gap-1.5 cursor-pointer text-slate-600">
                      <input
                        type="radio"
                        name="abrDeg"
                        checked={abrDegree === d.id}
                        onChange={() => setAbrDegree(abrDegree === d.id ? '' : d.id)}
                      />
                      <span>{d.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-700 block">Intake Season</span>
                <select
                  value={abrIntake}
                  onChange={(e) => setAbrIntake(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 text-xs text-slate-700"
                >
                  <option value="">All Intakes</option>
                  <option value="Fall 2026">Fall 2026 (Sep / Oct)</option>
                  <option value="Spring 2027">Spring 2027 (Jan / Feb)</option>
                </select>
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <div className="flex justify-between font-bold text-slate-700">
                  <span>Annual Tuition</span>
                  <span className="text-[#0D47A1]">Up to ${abrMaxTuitionK}K</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={75}
                  step={5}
                  value={abrMaxTuitionK}
                  onChange={(e) => setAbrMaxTuitionK(Number(e.target.value))}
                  className="w-full accent-[#0D47A1]"
                />
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-700 block">QS World Ranking</span>
                {[25, 50, 100].map((r) => (
                  <label key={r} className="flex items-center gap-2 cursor-pointer text-slate-600">
                    <input
                      type="radio"
                      name="abrQs"
                      checked={abrQsMax === r}
                      onChange={() => setAbrQsMax(r)}
                    />
                    <span>Top {r} Global</span>
                  </label>
                ))}
              </div>

              <div className="space-y-1.5 pt-2 border-t border-slate-100">
                <span className="font-bold text-slate-700 block">Accepted Tests</span>
                <div className="grid grid-cols-2 gap-1.5">
                  {['IELTS', 'TOEFL', 'GRE', 'GMAT'].map((t) => (
                    <label key={t} className="flex items-center gap-1.5 cursor-pointer text-slate-600">
                      <input
                        type="checkbox"
                        checked={abrTest === t}
                        onChange={() => setAbrTest(abrTest === t ? '' : t)}
                      />
                      <span>{t}</span>
                    </label>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between pt-2 border-t border-slate-100 font-bold text-slate-700 cursor-pointer">
                <span>Post-Study Work Visa</span>
                <input
                  type="checkbox"
                  checked={abrPswOnly}
                  onChange={(e) => setAbrPswOnly(e.target.checked)}
                  className="rounded text-[#0D47A1]"
                />
              </label>
            </>
          )}
        </aside>

        {/* Right Results Column */}
        <div className="lg:col-span-3 space-y-4">
          {/* Result Count + Sort Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs sm:text-sm text-slate-600">
              Showing <strong className="text-slate-900">{filteredRecords.length}</strong> of{' '}
              <strong className="text-slate-900">{baseRecords.length}</strong>{' '}
              {scope === 'DOMESTIC' ? 'colleges' : 'universities'}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-slate-500">Sort by</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as 'rank' | 'fee_asc')}
                className="bg-white border border-slate-200 rounded-lg px-3 py-1.5 font-bold text-slate-800"
              >
                <option value="rank">
                  {scope === 'DOMESTIC' ? 'Ranking (NIRF)' : 'Ranking (QS World)'}
                </option>
                <option value="fee_asc">Lowest Fees</option>
              </select>
            </div>
          </div>

          {error && (
            <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl px-4 py-3 text-xs font-medium flex items-center justify-between gap-3">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => loadPortalPrograms(false)}
                className="px-3 py-1 rounded-lg bg-white border border-red-200 font-bold hover:bg-red-100 cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {loading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-2">
              <p className="text-sm font-bold text-slate-700">
                Loading {scope === 'DOMESTIC' ? 'domestic colleges' : 'abroad universities'}...
              </p>
              <p className="text-xs text-slate-500">
                Fetching live admissions catalog from GeniusPie backend.
              </p>
            </div>
          ) : filteredRecords.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-3">
              <p className="text-sm font-bold text-slate-800">
                No {scope === 'DOMESTIC' ? 'colleges' : 'universities'} match these filters in the catalog yet.
              </p>
              <p className="text-xs text-slate-500">
                Run a live AI search to discover verified programs matching your criteria, or reset filters.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => loadPortalPrograms(true)}
                  className="px-4 py-2 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Search Live with AI</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="px-4 py-2 rounded-xl bg-[#0D47A1] text-white text-xs font-bold cursor-pointer"
                >
                  Reset Filters
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {filteredRecords.map((item) => {
                const isCompared = compareIds.includes(item.id);
                const isSaved = Boolean(savedCodes[item.programCode]);
                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-2xl border border-slate-200 hover:border-blue-300 p-5 shadow-xs space-y-4 transition-all"
                  >
                    {/* Top Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-xl border flex items-center justify-center font-extrabold text-base shrink-0 ${item.monogramColor}`}
                        >
                          {item.monogram}
                        </div>
                        <div className="min-w-0">
                          <h3
                            onClick={() => handleViewDetails(item)}
                            className="text-base font-extrabold text-slate-900 hover:text-[#0D47A1] cursor-pointer truncate"
                          >
                            {item.name}
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {item.location} • {item.institutionType} • {item.highlightFeature}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="px-2.5 py-1 rounded-full bg-[#0D47A1] text-white text-[11px] font-bold">
                          {item.rankLabel}
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold">
                          {item.accreditationLabel}
                        </span>
                      </div>
                    </div>

                    {/* Popular Courses + Feature Pills */}
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <p className="text-slate-600">
                        Popular {scope === 'DOMESTIC' ? 'Courses' : 'Programs'}:{' '}
                        <strong className="text-slate-900">{item.popularCourses}</strong>
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {item.featureBadges.map((b) => (
                          <span
                            key={b}
                            className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 text-[10px] font-semibold"
                          >
                            {b}
                          </span>
                        ))}
                      </div>
                    </div>

                    {/* 4-Column Metric Strip */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50 rounded-xl p-3.5 border border-slate-100 text-xs">
                      <div>
                        <span className="text-[11px] text-slate-400 block">{item.feeLabel}</span>
                        <span className="font-extrabold text-slate-900">{item.feeValue}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">{item.outcomeLabel}</span>
                        <span className="font-extrabold text-slate-900">{item.outcomeValue}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">{item.examLabel}</span>
                        <span className="font-bold text-slate-800">{item.examValue}</span>
                      </div>
                      <div>
                        <span className="text-[11px] text-slate-400 block">{item.deadlineLabel}</span>
                        <span className="font-extrabold text-rose-700">{item.deadlineValue}</span>
                      </div>
                    </div>

                    {/* Bottom Action Bar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                      <div className="flex items-center gap-3">
                        <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isCompared}
                            onChange={() => toggleCompare(item.id)}
                            className="rounded text-[#0D47A1]"
                          />
                          <span>Compare</span>
                        </label>
                        <button
                          type="button"
                          onClick={() => handleSave(item)}
                          title="Shortlist to Application Tracker"
                          className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                            isSaved
                              ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                              : 'bg-white border-slate-200 text-slate-500 hover:text-[#0D47A1]'
                          }`}
                        >
                          {isSaved ? <Check className="w-4 h-4" /> : <Bookmark className="w-4 h-4" />}
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleViewDetails(item)}
                          className="px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-xs font-bold text-slate-700 cursor-pointer"
                        >
                          View Details
                        </button>
                        {item.officialUrl ? (
                          <a
                            href={item.officialUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="px-4 py-2 rounded-xl bg-[#0D47A1] hover:bg-blue-900 text-white text-xs font-bold inline-flex items-center gap-1.5"
                          >
                            <span>Apply Now</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleSave(item)}
                            className="px-4 py-2 rounded-xl bg-[#0D47A1] hover:bg-blue-900 text-white text-xs font-bold cursor-pointer"
                          >
                            Apply Now
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Floating Comparison Bar */}
      {comparedItems.length > 0 && (
        <div className="sticky bottom-4 z-30 bg-white rounded-2xl border border-blue-200 shadow-lg p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-extrabold text-slate-900 inline-flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-[#0D47A1]" />
              {comparedItems.length} {scope === 'DOMESTIC' ? 'colleges' : 'universities'} selected
            </span>
            {comparedItems.map((c) => (
              <span
                key={c.id}
                className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 font-semibold"
              >
                {c.name}
              </span>
            ))}
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setCompareIds([])}
              className="text-xs font-bold text-slate-500 hover:text-rose-600 cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="px-4 py-2 rounded-xl bg-[#0D47A1] hover:bg-blue-900 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <GitCompare className="w-3.5 h-3.5" />
              <span>
                Compare {scope === 'DOMESTIC' ? 'Colleges' : 'Universities'} ({comparedItems.length})
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Side-by-Side Comparison Modal */}
      {showCompareModal && comparedItems.length > 0 && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xl max-w-4xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-slate-900">
                Side-by-Side {scope === 'DOMESTIC' ? 'College' : 'University'} Comparison
              </h3>
              <button
                type="button"
                onClick={() => setShowCompareModal(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200">
                    <th className="p-3 font-bold text-slate-500">Metric</th>
                    {comparedItems.map((c) => (
                      <th key={c.id} className="p-3 font-extrabold text-slate-900">
                        {c.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  <tr>
                    <td className="p-3 font-bold text-slate-500">Rank &amp; Grade</td>
                    {comparedItems.map((c) => (
                      <td key={c.id} className="p-3 font-semibold">
                        {c.rankLabel} • {c.accreditationLabel}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500">Location</td>
                    {comparedItems.map((c) => (
                      <td key={c.id} className="p-3">{c.location}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500">Fees / Tuition</td>
                    {comparedItems.map((c) => (
                      <td key={c.id} className="p-3 font-bold">{c.feeValue}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500">Outcome / Salary</td>
                    {comparedItems.map((c) => (
                      <td key={c.id} className="p-3">{c.outcomeValue}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500">Accepted Exams</td>
                    {comparedItems.map((c) => (
                      <td key={c.id} className="p-3">{c.examValue}</td>
                    ))}
                  </tr>
                  <tr>
                    <td className="p-3 font-bold text-slate-500">Deadline</td>
                    {comparedItems.map((c) => (
                      <td key={c.id} className="p-3 text-rose-700 font-bold">{c.deadlineValue}</td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
