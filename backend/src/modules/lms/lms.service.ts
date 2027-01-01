import {
  MockQuestionDTO,
  MockQuestionResultDTO,
  MockSubmitResponseDTO,
  ScholarshipCourseCategory,
  ScholarshipCourseSummaryDTO,
  ValidationErrorDetail,
  mockSubmitSchema
} from '@geniuspie/shared';
import { formatZodError } from '../questions/response.helper';
import {
  IScholarshipCourseDocument,
  ScholarshipCourse
} from './scholarship-course.model';
import {
  IUserCourseProgressDocument,
  UserCourseProgress
} from './user-course-progress.model';
import {
  ApplicationTracker,
  StudentProfile
} from '../knowledge-graph';

export class LmsServiceError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: ValidationErrorDetail[];

  constructor(
    statusCode: number,
    code: string,
    message: string,
    details?: ValidationErrorDetail[]
  ) {
    super(message);
    this.name = 'LmsServiceError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

function sanitizeMockQuestions(course: IScholarshipCourseDocument): MockQuestionDTO[] {
  return course.mockQuestions.map((q) => ({
    questionId: q.questionId,
    prompt: q.prompt,
    options: q.options,
    topic: q.topic
  }));
}

function toCourseSummary(
  course: IScholarshipCourseDocument,
  progress: IUserCourseProgressDocument | undefined,
  recommendation: { isRecommended: boolean; recommendationReason?: string }
): ScholarshipCourseSummaryDTO {
  const completedIds = progress?.completedModuleIds ?? [];
  return {
    courseId: course.courseId,
    title: course.title,
    category: course.category,
    examTag: course.examTag,
    level: course.level,
    country: course.country,
    linkedScholarshipIds: course.linkedScholarshipIds,
    description: course.description,
    modules: course.modules.map((m) => ({
      moduleId: m.moduleId,
      title: m.title,
      summary: m.summary,
      durationMinutes: m.durationMinutes,
      syllabusTopics: m.syllabusTopics,
      resourceUrl: m.resourceUrl,
      completed: completedIds.includes(m.moduleId)
    })),
    mockQuestions: sanitizeMockQuestions(course),
    completedModuleIds: completedIds,
    bestMockScore: progress?.bestMockScore,
    lastAttemptAt: progress?.lastAttemptAt?.toISOString(),
    isRecommended: recommendation.isRecommended,
    recommendationReason: recommendation.recommendationReason
  };
}

function computeRecommendation(
  course: IScholarshipCourseDocument,
  savedOpportunityIds: Set<string>,
  targetCountries: string[],
  userLevels: Set<string>
): { isRecommended: boolean; recommendationReason?: string; score: number } {
  let score = 0;
  const reasons: string[] = [];

  const matchedSaved = course.linkedScholarshipIds.filter((id) =>
    savedOpportunityIds.has(id)
  );
  if (matchedSaved.length > 0) {
    score += 50;
    reasons.push(`Linked to saved scholarship (${matchedSaved[0]})`);
  }

  const normalizedTargets = targetCountries.map((c) => c.toLowerCase());
  if (
    course.country !== 'Global' &&
    normalizedTargets.includes(course.country.toLowerCase())
  ) {
    score += 30;
    reasons.push(`Matches target country (${course.country})`);
  }

  if (course.level !== 'ALL' && userLevels.has(course.level)) {
    score += 15;
    reasons.push(`Aligned with ${course.level} level`);
  } else if (course.country === 'Global' && course.category !== 'SCHOLARSHIP_EXAM') {
    score += 10;
    reasons.push('Core scholarship readiness');
  }

  return {
    isRecommended: score >= 15,
    recommendationReason: reasons[0],
    score
  };
}

export async function listLmsCourses(
  userId: string,
  filters: {
    category?: ScholarshipCourseCategory;
    examTag?: string;
    recommended?: boolean;
  }
): Promise<ScholarshipCourseSummaryDTO[]> {
  const query: Record<string, unknown> = {};
  if (filters.category) {
    query.category = filters.category;
  }
  if (filters.examTag && filters.examTag.trim()) {
    query.examTag = new RegExp(`^${filters.examTag.trim()}$`, 'i');
  }

  const [courses, progressDocs, profile, trackerItems] = await Promise.all([
    ScholarshipCourse.find(query).sort({ createdAt: 1 }),
    UserCourseProgress.find({ userId }),
    StudentProfile.findOne({ userId }),
    ApplicationTracker.find({ userId, itemType: 'SCHOLARSHIP' })
  ]);

  const progressMap = new Map<string, IUserCourseProgressDocument>();
  for (const p of progressDocs) {
    progressMap.set(p.courseId, p);
  }

  const savedIds = new Set<string>(
    trackerItems
      .map((t) => t.opportunityId)
      .filter((id): id is string => typeof id === 'string' && id.length > 0)
  );
  const targetCountries = profile?.targetCountries ?? [];
  const userLevels = new Set<string>();
  if (profile?.targetLevel) userLevels.add(profile.targetLevel);
  if (profile?.educationLevel) userLevels.add(profile.educationLevel);

  const enriched = courses.map((course) => {
    const rec = computeRecommendation(course, savedIds, targetCountries, userLevels);
    return {
      dto: toCourseSummary(course, progressMap.get(course.courseId), rec),
      recScore: rec.score
    };
  });

  if (filters.recommended) {
    enriched.sort((a, b) => b.recScore - a.recScore);
    const onlyRec = enriched.filter((item) => item.dto.isRecommended);
    if (onlyRec.length > 0) {
      return onlyRec.map((item) => item.dto);
    }
  } else {
    enriched.sort((a, b) => b.recScore - a.recScore);
  }

  return enriched.map((item) => item.dto);
}

export async function getLmsCourseDetail(
  userId: string,
  courseId: string
): Promise<ScholarshipCourseSummaryDTO> {
  const [course, progress, profile, trackerItems] = await Promise.all([
    ScholarshipCourse.findOne({ courseId }),
    UserCourseProgress.findOne({ userId, courseId }),
    StudentProfile.findOne({ userId }),
    ApplicationTracker.find({ userId, itemType: 'SCHOLARSHIP' })
  ]);

  if (!course) {
    throw new LmsServiceError(404, 'COURSE_NOT_FOUND', `Course "${courseId}" not found.`);
  }

  const savedIds = new Set<string>(
    trackerItems
      .map((t) => t.opportunityId)
      .filter((id): id is string => typeof id === 'string' && id.length > 0)
  );
  const userLevels = new Set<string>();
  if (profile?.targetLevel) userLevels.add(profile.targetLevel);
  if (profile?.educationLevel) userLevels.add(profile.educationLevel);

  const rec = computeRecommendation(
    course,
    savedIds,
    profile?.targetCountries ?? [],
    userLevels
  );

  return toCourseSummary(course, progress ?? undefined, rec);
}

export async function toggleCourseModule(
  userId: string,
  courseId: string,
  moduleId: string
): Promise<{
  courseId: string;
  moduleId: string;
  completed: boolean;
  completedModuleIds: string[];
}> {
  const course = await ScholarshipCourse.findOne({ courseId });
  if (!course) {
    throw new LmsServiceError(404, 'COURSE_NOT_FOUND', `Course "${courseId}" not found.`);
  }

  const moduleExists = course.modules.some((m) => m.moduleId === moduleId);
  if (!moduleExists) {
    throw new LmsServiceError(
      404,
      'MODULE_NOT_FOUND',
      `Module "${moduleId}" not found in course "${courseId}".`
    );
  }

  let progress = await UserCourseProgress.findOne({ userId, courseId });
  if (!progress) {
    progress = await UserCourseProgress.create({
      userId,
      courseId,
      completedModuleIds: [moduleId]
    });
    return {
      courseId,
      moduleId,
      completed: true,
      completedModuleIds: progress.completedModuleIds
    };
  }

  const currentlyCompleted = progress.completedModuleIds.includes(moduleId);
  if (currentlyCompleted) {
    progress.completedModuleIds = progress.completedModuleIds.filter((id) => id !== moduleId);
  } else {
    progress.completedModuleIds = [...progress.completedModuleIds, moduleId];
  }
  await progress.save();

  return {
    courseId,
    moduleId,
    completed: !currentlyCompleted,
    completedModuleIds: progress.completedModuleIds
  };
}

export async function submitCourseMockTest(
  userId: string,
  courseId: string,
  rawBody: unknown
): Promise<MockSubmitResponseDTO> {
  const parsed = mockSubmitSchema.safeParse(rawBody);
  if (!parsed.success) {
    const formatted = formatZodError(parsed.error);
    throw new LmsServiceError(
      400,
      'VALIDATION_ERROR',
      formatted.message,
      formatted.details
    );
  }

  const course = await ScholarshipCourse.findOne({ courseId });
  if (!course) {
    throw new LmsServiceError(404, 'COURSE_NOT_FOUND', `Course "${courseId}" not found.`);
  }

  const answerMap = new Map<string, number>();
  for (const ans of parsed.data.answers) {
    answerMap.set(ans.questionId, ans.selectedIndex);
  }

  let score = 0;
  const results: MockQuestionResultDTO[] = course.mockQuestions.map((q) => {
    const selectedIndex = answerMap.get(q.questionId) ?? -1;
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) score++;
    return {
      questionId: q.questionId,
      topic: q.topic,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation
    };
  });

  const total = course.mockQuestions.length;
  const percentage = total > 0 ? Math.round((score / total) * 100) : 0;

  const existing = await UserCourseProgress.findOne({ userId, courseId });
  const bestMockScore = Math.max(existing?.bestMockScore ?? 0, percentage);

  await UserCourseProgress.findOneAndUpdate(
    { userId, courseId },
    {
      $set: {
        bestMockScore,
        lastAttemptAt: new Date()
      },
      $setOnInsert: {
        completedModuleIds: []
      }
    },
    { upsert: true, new: true }
  );

  return {
    courseId,
    score,
    total,
    percentage,
    bestMockScore,
    results
  };
}
