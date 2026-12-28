import type { UniversityProgramDTO } from '@geniuspie/shared';

export type PortalAdmissionScope = 'DOMESTIC' | 'ABROAD';
export type FunnelScope = 'DOMESTIC' | 'ABROAD';
export type DomesticSubScope = 'KERALA' | 'OUTSIDE_KERALA';
export type FunnelTier = 'Safe' | 'Target' | 'Ambitious';

export interface StitchCollegeRecord {
  id: string;
  programCode: string;
  scope: PortalAdmissionScope;
  name: string;
  monogram: string;
  monogramColor: string;
  location: string;
  stateOrCountry: string;
  institutionType: string;
  highlightFeature: string;
  hostelAvailable: boolean;
  pswAvailable: boolean;
  rankLabel: string;
  rankNumber: number;
  accreditationLabel: string;
  naacGrade?: string;
  stream: string;
  degreeLevels: Array<'UG' | 'PG' | 'MBA' | 'Diploma' | 'PhD'>;
  popularCourses: string;
  featureBadges: string[];
  feeLabel: string;
  feeValue: string;
  annualFeeNumeric: number;
  outcomeLabel: string;
  outcomeValue: string;
  examLabel: string;
  examValue: string;
  acceptedExams: string[];
  deadlineLabel: string;
  deadlineValue: string;
  intakeSeason?: string;
  officialUrl?: string;
  rawProgram?: UniversityProgramDTO;
}

export interface FunnelProgramRecord {
  id: string;
  programCode: string;
  universityName: string;
  programName: string;
  destinationGroup: 'KERALA' | 'OUTSIDE_KERALA' | 'ABROAD';
  country: string;
  cityOrState: string;
  degreeLevel: 'UG' | 'PG' | 'MBA' | 'PHD';
  overallRank: string;
  courseRank: string;
  annualBudgetInrLakhs: number;
  totalCostDisplay: string;
  tuitionDisplay: string;
  livingOrHostelDisplay: string;
  entranceExam: string;
  examRequired: boolean;
  meritVsManagement?: string;
  affiliationOrHub: string;
  pswOrPlacement: string;
  scholarshipOdds: 'High' | 'Medium' | 'Low';
  scholarshipNote: string;
  intakeAndDeadline: string;
  tier: FunnelTier;
  tierNote: string;
  rawProgram?: UniversityProgramDTO;
}

function parseAcceptanceRatePct(acceptanceRate?: string | null): number | null {
  if (!acceptanceRate) return null;
  const match = acceptanceRate.match(/(\d+(?:\.\d+)?)\s*%/);
  if (!match) return null;
  const val = Number(match[1]);
  return Number.isFinite(val) ? val : null;
}

export function computeDynamicFunnelTier(
  prog: UniversityProgramDTO,
  studentAcademicPct?: number
): { tier: FunnelTier; tierNote: string } {
  const pct = parseAcceptanceRatePct(prog.acceptanceRate);
  if (pct !== null) {
    if (pct >= 55 || (typeof studentAcademicPct === 'number' && studentAcademicPct >= 88 && pct >= 35)) {
      return {
        tier: 'Safe',
        tierNote: `Acceptance ~${pct}%`
      };
    }
    if (pct >= 25) {
      return {
        tier: 'Target',
        tierNote: `Acceptance ~${pct}%`
      };
    }
    return {
      tier: 'Ambitious',
      tierNote: `Selective (~${pct}% acceptance)`
    };
  }

  if (typeof prog.qsRanking === 'number' && prog.qsRanking <= 50) {
    return { tier: 'Ambitious', tierNote: `Top QS #${prog.qsRanking} (acceptance rate N/A)` };
  }
  if (typeof prog.nirfRank === 'number' && prog.nirfRank <= 15) {
    return { tier: 'Ambitious', tierNote: `Top NIRF #${prog.nirfRank} (acceptance rate N/A)` };
  }
  if (typeof studentAcademicPct === 'number' && studentAcademicPct >= 85) {
    return { tier: 'Target', tierNote: 'Based on profile score (acceptance rate N/A)' };
  }
  return {
    tier: 'Target',
    tierNote: 'Acceptance rate pending verification'
  };
}

export function mapUniversityProgramToStitchRecord(
  prog: UniversityProgramDTO
): StitchCollegeRecord {
  const isIndia = prog.country.trim().toLowerCase() === 'india';
  const scope: PortalAdmissionScope = isIndia ? 'DOMESTIC' : 'ABROAD';
  const initials =
    prog.universityName
      .split(' ')
      .filter((w) => w.length > 2)
      .slice(0, 1)
      .map((w) => w[0]?.toUpperCase())[0] || 'U';

  let rankLabel = 'Verified KG';
  let rankNumber = 100;
  if (prog.overallRank !== undefined && prog.overallRank !== null && String(prog.overallRank).trim()) {
    rankLabel = String(prog.overallRank);
    const numMatch = rankLabel.match(/\d+/);
    if (numMatch) rankNumber = Number(numMatch[0]);
  } else if (typeof prog.nirfRank === 'number') {
    rankLabel = `NIRF #${prog.nirfRank}`;
    rankNumber = prog.nirfRank;
  } else if (prog.qsRanking !== undefined && prog.qsRanking !== null && String(prog.qsRanking).trim()) {
    rankLabel = `QS #${prog.qsRanking}`;
    const numMatch = String(prog.qsRanking).match(/\d+/);
    if (numMatch) rankNumber = Number(numMatch[0]);
  }

  const outcomeValue =
    prog.placementStats?.avgPackage ||
    prog.postStudyWorkVisa ||
    (isIndia ? 'Campus Placements' : 'Check Visa Rules');

  return {
    id: prog.id || prog.programCode,
    programCode: prog.programCode,
    scope,
    name: prog.universityName,
    monogram: initials,
    monogramColor: isIndia
      ? 'bg-blue-50 text-blue-700 border-blue-200'
      : 'bg-indigo-50 text-indigo-700 border-indigo-200',
    location: prog.state ? `${prog.state}, ${prog.country}` : prog.country,
    stateOrCountry: isIndia ? prog.state || 'India' : prog.country,
    institutionType:
      prog.institutionType || (prog.nriQuotaAvailable ? 'State / NRI Quota' : 'Verified Institution'),
    highlightFeature:
      prog.courseRank ||
      prog.postStudyWorkVisa ||
      (prog.hostelAvailable ? 'Hostel Available' : isIndia ? 'Verified Campus' : 'Global Program'),
    hostelAvailable: prog.hostelAvailable ?? isIndia,
    pswAvailable: Boolean(prog.postStudyWorkVisa) || !isIndia,
    rankLabel,
    rankNumber,
    accreditationLabel:
      prog.accreditationLabel ||
      (prog.naacGrade ? `NAAC ${prog.naacGrade}` : prog.nriQuotaAvailable ? 'NRI Quota' : 'Verified'),
    naacGrade: prog.naacGrade ?? undefined,
    stream: prog.stream || 'Engineering & Tech',
    degreeLevels: [
      (['UG', 'PG', 'PhD'].includes(prog.degreeLevel)
        ? prog.degreeLevel
        : 'PG') as 'UG' | 'PG' | 'PhD'
    ],
    popularCourses: prog.programName,
    featureBadges: [
      ...(prog.scholarshipsAvailable ? ['Scholarships Available'] : []),
      ...(prog.scholarshipOdds ? [`${prog.scholarshipOdds} Aid Odds`] : []),
      prog.degreeLevel,
      ...(prog.intakeMonths.slice(0, 1) || [])
    ],
    feeLabel: prog.tuitionFee.period === 'per_semester' ? 'Semester Fee' : 'Annual Tuition',
    feeValue:
      prog.tuitionFee.amount === 0
        ? 'Public / No Tuition'
        : `${prog.tuitionFee.currency} ${prog.tuitionFee.amount.toLocaleString()} / ${prog.tuitionFee.period.replace('per_', '')}`,
    annualFeeNumeric:
      prog.tuitionFee.currency === 'INR'
        ? Math.round((prog.tuitionFee.amount / 100000) * 10) / 10
        : Math.round(prog.tuitionFee.amount / 1000),
    outcomeLabel: prog.placementStats?.avgPackage
      ? 'Avg. Package'
      : isIndia
        ? 'Placement Cell'
        : 'Post-Study Work',
    outcomeValue,
    examLabel: isIndia ? 'Accepted Exam' : 'Accepted Tests',
    examValue:
      prog.examRequirements?.map((e) => e.examName).join(', ') ||
      prog.meritVsManagement?.entranceExam ||
      (isIndia ? 'Merit / Entrance' : 'IELTS / Portal'),
    acceptedExams: prog.examRequirements?.map((e) => e.examName) || [],
    deadlineLabel: 'Application Deadline',
    deadlineValue: prog.deadline || 'Rolling',
    intakeSeason: prog.intakeMonths?.[0] ? `${prog.intakeMonths[0]} Intake` : undefined,
    officialUrl: prog.officialUrl || prog.applicationUrl,
    rawProgram: prog
  };
}

export function mapLiveProgramToFunnelRecord(
  prog: UniversityProgramDTO,
  studentAcademicPct?: number
): FunnelProgramRecord {
  const isIndia = prog.country.trim().toLowerCase() === 'india';
  const isKerala = isIndia && (prog.state || '').toLowerCase().includes('kerala');
  const destinationGroup: FunnelProgramRecord['destinationGroup'] = isKerala
    ? 'KERALA'
    : isIndia
      ? 'OUTSIDE_KERALA'
      : 'ABROAD';

  const approxInrLakhs =
    prog.tuitionFee.currency === 'INR'
      ? Math.max(0.5, Math.round((prog.tuitionFee.amount / 100000) * 10) / 10)
      : prog.tuitionFee.amount === 0
        ? 11
        : Math.max(5, Math.round((prog.tuitionFee.amount * 84) / 100000));

  const overallRank =
    prog.overallRank != null
      ? String(prog.overallRank)
      : typeof prog.nirfRank === 'number'
        ? `NIRF #${prog.nirfRank}`
        : prog.qsRanking != null
          ? `QS #${prog.qsRanking}`
          : isIndia
            ? 'Verified KG'
            : 'Global Rank';

  const courseRank =
    prog.courseRank || (prog.nriQuotaAvailable ? 'NRI Quota Open' : `${prog.degreeLevel} Track`);

  const meritVsManagement = prog.meritVsManagement
    ? [
        prog.meritVsManagement.meritFee ? `Merit: ${prog.meritVsManagement.meritFee}` : null,
        prog.meritVsManagement.managementFee
          ? `Mgmt/NRI: ${prog.meritVsManagement.managementFee}`
          : null
      ]
        .filter(Boolean)
        .join(' • ') || undefined
    : undefined;

  const { tier, tierNote } = computeDynamicFunnelTier(prog, studentAcademicPct);

  return {
    id: prog.id || prog.programCode,
    programCode: prog.programCode,
    universityName: prog.universityName,
    programName: prog.programName,
    destinationGroup,
    country: prog.country,
    cityOrState: prog.state ? `${prog.state}, ${prog.country}` : prog.country,
    degreeLevel: (['UG', 'PG', 'PHD'].includes(prog.degreeLevel)
      ? prog.degreeLevel
      : 'PG') as FunnelProgramRecord['degreeLevel'],
    overallRank,
    courseRank,
    annualBudgetInrLakhs: approxInrLakhs,
    totalCostDisplay:
      prog.tuitionFee.amount === 0
        ? 'Public / No Tuition (+ Living)'
        : `${prog.tuitionFee.currency} ${prog.tuitionFee.amount.toLocaleString()} / ${prog.tuitionFee.period.replace('per_', '')}`,
    tuitionDisplay: `${prog.tuitionFee.currency} ${prog.tuitionFee.amount.toLocaleString()}`,
    livingOrHostelDisplay: prog.estimatedLivingCost
      ? `${prog.estimatedLivingCost.currency} ${prog.estimatedLivingCost.amount.toLocaleString()} / ${prog.estimatedLivingCost.period}`
      : prog.hostelAvailable
        ? 'Hostel Available'
        : 'See country guide',
    entranceExam:
      prog.examRequirements?.[0]?.examName ||
      prog.meritVsManagement?.entranceExam ||
      (isIndia ? 'Merit / State Entrance' : 'IELTS / Portal'),
    examRequired: (prog.examRequirements?.length ?? 0) > 0,
    meritVsManagement,
    affiliationOrHub:
      prog.institutionType ||
      prog.accreditationLabel ||
      (prog.naacGrade ? `NAAC ${prog.naacGrade}` : prog.state ? `${prog.state} Hub` : prog.country),
    pswOrPlacement:
      prog.placementStats?.avgPackage ||
      prog.placementStats?.placementRate ||
      prog.postStudyWorkVisa ||
      (isIndia ? 'Campus Placement Cell' : 'Check PSW rules'),
    scholarshipOdds: prog.scholarshipOdds || (prog.scholarshipsAvailable ? 'High' : 'Medium'),
    scholarshipNote: prog.scholarshipsAvailable
      ? 'University & Country Grants Available'
      : 'Check Scholarship Matcher',
    intakeAndDeadline: `${prog.intakeMonths.slice(0, 2).join(', ') || 'Annual'} • ${prog.deadline || 'Rolling'}`,
    tier,
    tierNote,
    rawProgram: prog
  };
}
