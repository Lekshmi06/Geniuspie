import 'dotenv/config';
import { connectDatabase, disconnectDatabase } from '../config/database';
import { ScholarshipCourse } from '../modules/lms/scholarship-course.model';

export const SEED_LMS_COURSES = [
  {
    courseId: 'LMS-MEXT-EXAM',
    title: 'MEXT Scholarship Written Exam Prep',
    category: 'SCHOLARSHIP_EXAM' as const,
    examTag: 'MEXT',
    level: 'UG' as const,
    country: 'Japan',
    linkedScholarshipIds: ['JP-MEXT-UG', 'JP-MEXT-RESEARCH-PG', 'JP-JASSO-EXCHANGE-UG'],
    description:
      'Targeted preparation for the Japanese Government (MEXT) embassy-recommended written screening: English comprehension, Mathematics A/B, and foundational Japanese.',
    modules: [
      {
        moduleId: 'mext-mod-1',
        title: 'MEXT English Reading & Academic Grammar',
        summary: 'Passage inference, academic vocabulary, and error spotting modeled on past MEXT English papers.',
        durationMinutes: 45,
        syllabusTopics: ['Contextual Vocabulary', 'Sentence Completion', 'Long Passage Inference', 'Academic Tone'],
        resourceUrl: 'https://www.studyinjapan.go.jp/en/planning/scholarship/application/examination/'
      },
      {
        moduleId: 'mext-mod-2',
        title: 'Mathematics A & B (Functions, Calculus & Probability)',
        summary: 'Core quantitative problem sets covering MEXT Undergraduate Math A (Humanities/Social) and Math B (Natural Sciences).',
        durationMinutes: 60,
        syllabusTopics: ['Quadratic & Exponential Functions', 'Trigonometry', 'Differentiation & Integration', 'Combinatorics']
      },
      {
        moduleId: 'mext-mod-3',
        title: 'Foundational Japanese (Hiragana, Katakana & Core Kanji)',
        summary: 'Essential reading scripts and high-frequency grammar particles tested in the introductory Japanese section.',
        durationMinutes: 40,
        syllabusTopics: ['Hiragana & Katakana Mastery', 'Particles (wa, ga, wo, ni, de)', 'Basic Kanji Recognition']
      },
      {
        moduleId: 'mext-mod-4',
        title: 'Embassy Screening Time Strategy & Past Papers',
        summary: 'Section pacing and elimination techniques for the 60-minute MEXT written examination.',
        durationMinutes: 30,
        syllabusTopics: ['60-Minute Pacing Plan', 'Negative Marking Avoidance', 'Document & Interview Alignment']
      }
    ],
    mockQuestions: [
      {
        questionId: 'mext-q1',
        topic: 'Mathematics A/B',
        prompt: 'If f(x) = 2x^2 - 4x + 5, what is the minimum value of f(x) for all real x?',
        options: ['1', '3', '5', '7'],
        correctIndex: 1,
        explanation: 'Completing the square gives f(x) = 2(x - 1)^2 + 3, so the minimum value is 3 at x = 1.'
      },
      {
        questionId: 'mext-q2',
        topic: 'MEXT English',
        prompt: 'Choose the best word to complete the sentence: "The committee' + "'" + 's decision was _____, leaving no room for further appeal."',
        options: ['tentative', 'irrevocable', 'ambiguous', 'negligible'],
        correctIndex: 1,
        explanation: '"Irrevocable" means unable to be changed or reversed, matching "leaving no room for further appeal."'
      },
      {
        questionId: 'mext-q3',
        topic: 'Japanese Basics',
        prompt: 'Which Japanese particle typically marks the direct object of an action verb?',
        options: ['は (wa)', 'を (wo / o)', 'から (kara)', 'まで (made)'],
        correctIndex: 1,
        explanation: 'を (wo/o) marks the direct object of a transitive verb in Japanese.'
      },
      {
        questionId: 'mext-q4',
        topic: 'Mathematics B',
        prompt: 'In how many ways can 3 scholarship finalists be selected from 6 applicants?',
        options: ['15', '18', '20', '120'],
        correctIndex: 2,
        explanation: '6C3 = (6 × 5 × 4) / (3 × 2 × 1) = 20.'
      }
    ]
  },
  {
    courseId: 'LMS-NMMS-MAT-SAT',
    title: 'NMMS & National Scholarship Aptitude (MAT & SAT)',
    category: 'SCHOLARSHIP_EXAM' as const,
    examTag: 'NMMS',
    level: 'SCHOOL' as const,
    country: 'India',
    linkedScholarshipIds: ['IN-KL-CM-KIDS-LSS-USS', 'IN-NSP-CENTRAL-SECTOR', 'IN-DCE-KERALA-POSTMATRIC'],
    description:
      'Complete preparation for Indian national and state merit scholarships (NMMS, LSS/USS, NSP), focusing on Mental Ability Test (MAT) and Scholastic Aptitude (SAT).',
    modules: [
      {
        moduleId: 'nmms-mod-1',
        title: 'MAT: Number, Alphabet & Visual Series',
        summary: 'Identify alternating progressions, prime-step differences, and mirror/water-image patterns.',
        durationMinutes: 40,
        syllabusTopics: ['Arithmetic & Geometric Progressions', 'Coding-Decoding', 'Mirror & Paper Folding']
      },
      {
        moduleId: 'nmms-mod-2',
        title: 'MAT: Classification, Analogies & Blood Relations',
        summary: 'Master odd-one-out classification and family-tree deduction under timed conditions.',
        durationMinutes: 35,
        syllabusTopics: ['Verbal Analogies', 'Odd-One-Out', 'Direction Sense & Blood Relations']
      },
      {
        moduleId: 'nmms-mod-3',
        title: 'SAT: Core Science & Social Studies Reasoning',
        summary: 'NCERT-aligned concept checks in physics, chemistry, biology, and civics for scholarship cutoffs.',
        durationMinutes: 50,
        syllabusTopics: ['Force, Light & Electricity', 'Acids, Bases & Metals', 'Indian Constitution & Geography']
      }
    ],
    mockQuestions: [
      {
        questionId: 'nmms-q1',
        topic: 'MAT Number Series',
        prompt: 'Find the next number in the sequence: 3, 8, 15, 24, 35, ?',
        options: ['44', '46', '48', '50'],
        correctIndex: 2,
        explanation: 'The differences are +5, +7, +9, +11, so the next difference is +13: 35 + 13 = 48.'
      },
      {
        questionId: 'nmms-q2',
        topic: 'MAT Coding-Decoding',
        prompt: 'If MERIT is coded as NFSIU, how is GRANT coded using the same rule?',
        options: ['HSBOU', 'HSBPU', 'FSZMS', 'HTBOV'],
        correctIndex: 0,
        explanation: 'Each letter shifts forward by +1 in the alphabet: G->H, R->S, A->B, N->O, T->U.'
      },
      {
        questionId: 'nmms-q3',
        topic: 'SAT Science',
        prompt: 'Which instrument is used to measure electric current in a circuit?',
        options: ['Voltmeter', 'Ammeter', 'Barometer', 'Hygrometer'],
        correctIndex: 1,
        explanation: 'An ammeter is connected in series to measure electric current in amperes.'
      }
    ]
  },
  {
    courseId: 'LMS-IELTS-SCHOLARSHIP',
    title: 'IELTS Academic for Fully Funded Scholarships',
    category: 'LANGUAGE_TEST' as const,
    examTag: 'IELTS',
    level: 'ALL' as const,
    country: 'Global',
    linkedScholarshipIds: ['DE-DAAD-PG', 'UK-CHEVENING-PG', 'UK-COMMONWEALTH-PG', 'AU-AWARDS-PG', 'CA-LESTER-PEARSON-UG'],
    description:
      'Score Band 7.0+ required by DAAD, Chevening, Commonwealth, and international university scholarships across Academic Reading, Writing, Listening, and Speaking.',
    modules: [
      {
        moduleId: 'ielts-mod-1',
        title: 'Academic Reading: True/False/Not Given & Matching Headings',
        summary: 'Skimming, scanning, and distinguishing "False" from "Not Given" in dense academic passages.',
        durationMinutes: 45,
        syllabusTopics: ['Skimming & Scanning', 'True/False/Not Given', 'Paragraph Heading Matching']
      },
      {
        moduleId: 'ielts-mod-2',
        title: 'Writing Task 2: Scholarship-Grade Academic Essays',
        summary: 'Cohesive thesis construction, topic sentences, and Band 7.5+ lexical resource.',
        durationMinutes: 50,
        syllabusTopics: ['Task Response & Cohesion', 'Opinion vs Discussion Essays', 'Complex Sentence Variety']
      },
      {
        moduleId: 'ielts-mod-3',
        title: 'Listening & Speaking: Distractor Traps & Fluency',
        summary: 'Recognize self-corrections in Section 1–4 audio and structure Part 2 cue-card responses.',
        durationMinutes: 40,
        syllabusTopics: ['Audio Distractors', 'Cue Card 2-Minute Structure', 'Follow-up Discussion Fluency']
      }
    ],
    mockQuestions: [
      {
        questionId: 'ielts-q1',
        topic: 'Academic Reading',
        prompt: 'In IELTS Reading, when should you choose "NOT GIVEN" instead of "FALSE"?',
        options: [
          'When the passage directly contradicts the statement',
          'When there is no information in the passage to confirm or contradict the statement',
          'When the statement uses synonyms of words in the passage',
          'When you run out of time'
        ],
        correctIndex: 1,
        explanation: 'NOT GIVEN means the passage neither confirms nor contradicts the claim; FALSE means the passage explicitly states the opposite.'
      },
      {
        questionId: 'ielts-q2',
        topic: 'Academic Writing',
        prompt: 'Which linking phrase is most appropriate for introducing a contrasting academic viewpoint in Writing Task 2?',
        options: ['On the flip side, guys', 'Nevertheless', 'By the way', 'Plus'],
        correctIndex: 1,
        explanation: '"Nevertheless" is a formal academic cohesive device appropriate for IELTS Writing Task 2.'
      },
      {
        questionId: 'ielts-q3',
        topic: 'Listening',
        prompt: 'A speaker says: "Let us meet at 2:30 PM—actually, the lab is booked then, so let us make it 3:15 PM." What is the correct time?',
        options: ['2:30 PM', '3:00 PM', '3:15 PM', '2:45 PM'],
        correctIndex: 2,
        explanation: 'IELTS Listening frequently uses self-correction distractors; the final confirmed time is 3:15 PM.'
      }
    ]
  },
  {
    courseId: 'LMS-SOP-ESSAY-WORKSHOP',
    title: 'SOP, Motivation Letter & Scholarship Essay Workshop',
    category: 'APPLICATION_PREP' as const,
    examTag: 'SOP_INTERVIEW',
    level: 'ALL' as const,
    country: 'Global',
    linkedScholarshipIds: ['DE-DAAD-PG', 'UK-CHEVENING-PG', 'CA-LESTER-PEARSON-UG', 'JP-ADB-JSP-PG'],
    description:
      'Write compelling Statements of Purpose and scholarship essays tailored to DAAD, Chevening, Lester B. Pearson, and merit committees.',
    modules: [
      {
        moduleId: 'sop-mod-1',
        title: 'The 4-Part Scholarship Narrative Arc',
        summary: 'Connect your academic spark, concrete evidence, target program fit, and home-country impact.',
        durationMinutes: 40,
        syllabusTopics: ['Hook Without Clichés', 'Evidence-Backed Achievements', 'Program & Faculty Fit']
      },
      {
        moduleId: 'sop-mod-2',
        title: 'Tailoring Motivation Letters for DAAD & Chevening',
        summary: 'Address development impact, leadership criteria, and clear post-study career milestones.',
        durationMinutes: 45,
        syllabusTopics: ['Leadership & Networking Prompts', 'Short-Term vs Long-Term Goals', 'Word-Limit Discipline']
      },
      {
        moduleId: 'sop-mod-3',
        title: 'Reviewer Rubric & Final Proofreading Checklist',
        summary: 'Eliminate vague adjectives and verify document consistency before uploading.',
        durationMinutes: 25,
        syllabusTopics: ['Quantifying Impact', 'Consistent Dates & Transcripts', 'Active Voice']
      }
    ],
    mockQuestions: [
      {
        questionId: 'sop-q1',
        topic: 'Essay Structure',
        prompt: 'Which opening sentence is strongest for a scholarship Statement of Purpose?',
        options: [
          'Since childhood, I have always been passionate about science.',
          'While analyzing rural water-quality sensor data in Kerala, I noticed a 22% calibration drift that sparked my research into low-cost IoT filtration.',
          'I am writing to apply for your prestigious scholarship because I need financial aid.',
          'Webster dictionary defines engineering as the application of science.'
        ],
        correctIndex: 1,
        explanation: 'Specific, evidence-backed openings immediately demonstrate initiative and domain focus rather than generic clichés.'
      },
      {
        questionId: 'sop-q2',
        topic: 'Committee Fit',
        prompt: 'Why do international scholarships like Chevening and DAAD emphasize post-study impact plans?',
        options: [
          'To fill extra word count',
          'To evaluate how the scholar will apply skills to measurable academic, industry, or societal outcomes',
          'Because they require you to own a company already',
          'To replace academic transcripts'
        ],
        correctIndex: 1,
        explanation: 'Selection panels invest in applicants with a clear, realistic link between the funded degree and future impact.'
      }
    ]
  },
  {
    courseId: 'LMS-SCHOLARSHIP-INTERVIEW',
    title: 'Scholarship Interview Mastery',
    category: 'APPLICATION_PREP' as const,
    examTag: 'SOP_INTERVIEW',
    level: 'ALL' as const,
    country: 'Global',
    linkedScholarshipIds: ['JP-MEXT-UG', 'UK-CHEVENING-PG', 'CA-LESTER-PEARSON-UG', 'DE-DAAD-PG'],
    description:
      'Prepare for embassy and university scholarship interview panels with structured STAR storytelling, study-plan defense, and mock Q&A.',
    modules: [
      {
        moduleId: 'int-mod-1',
        title: 'STAR Framework for Leadership & Resilience Questions',
        summary: 'Structure Situation, Task, Action, and Result in 90-second spoken answers.',
        durationMinutes: 35,
        syllabusTopics: ['90-Second Pacing', 'Quantifying Your Role', 'Handling Failure Questions']
      },
      {
        moduleId: 'int-mod-2',
        title: 'Defending Your Study Plan & Country Choice',
        summary: 'Answer "Why this country?", "Why this university?", and "What if you are not selected?"',
        durationMinutes: 40,
        syllabusTopics: ['Curriculum Alignment', 'Cultural Adaptability', 'Backup Plan Confidence']
      }
    ],
    mockQuestions: [
      {
        questionId: 'int-q1',
        topic: 'STAR Method',
        prompt: 'In the STAR interview framework, which component should take the largest share of your answer?',
        options: [
          'Situation (background context)',
          'Action (what you specifically did and why)',
          'Greetings and small talk',
          'Listing unrelated awards'
        ],
        correctIndex: 1,
        explanation: 'Panels want to hear the specific actions and decisions YOU took (Action) and their measurable outcome (Result).'
      },
      {
        questionId: 'int-q2',
        topic: 'Panel Strategy',
        prompt: 'How should you answer "Why do you want to study in Japan/Germany instead of your home country?"',
        options: [
          'Say your home country has no good universities',
          'Highlight specific labs, curriculum strengths, or industry-academia links unavailable locally and how you will bridge both ecosystems',
          'Say you just want to travel abroad',
          'Avoid mentioning your academic field'
        ],
        correctIndex: 1,
        explanation: 'Strong candidates cite concrete academic/research advantages while remaining constructive and goal-oriented.'
      }
    ]
  },
  {
    courseId: 'LMS-SCHOLARSHIP-APTITUDE',
    title: 'General Scholarship Aptitude & Verbal Reasoning',
    category: 'APTITUDE_TEST' as const,
    examTag: 'APTITUDE',
    level: 'ALL' as const,
    country: 'Global',
    linkedScholarshipIds: ['IN-NSP-CENTRAL-SECTOR', 'IN-RELIANCE-UG', 'IN-INSPIRE-SHE-UG', 'IN-AICTE-PRAGATI-UG'],
    description:
      'Build speed and accuracy in quantitative reasoning, data interpretation, and critical verbal logic tested across merit scholarship screening rounds.',
    modules: [
      {
        moduleId: 'apt-mod-1',
        title: 'Data Interpretation: Tables, Ratios & Percentage Change',
        summary: 'Fast estimation and ratio comparisons for multi-column scholarship aptitude charts.',
        durationMinutes: 40,
        syllabusTopics: ['Percentage Growth', 'Weighted Averages', 'Ratio & Proportion Shortcuts']
      },
      {
        moduleId: 'apt-mod-2',
        title: 'Critical Reasoning: Assumptions, Inference & Syllogisms',
        summary: 'Evaluate necessary assumptions and spot logical fallacies in short arguments.',
        durationMinutes: 40,
        syllabusTopics: ['Necessary vs Sufficient Assumptions', 'Strengthen/Weaken Arguments', 'Conditional Syllogisms']
      }
    ],
    mockQuestions: [
      {
        questionId: 'apt-q1',
        topic: 'Data Interpretation',
        prompt: 'A scholarship stipend increases from INR 10,000 to INR 12,500 per month. What is the percentage increase?',
        options: ['20%', '22.5%', '25%', '30%'],
        correctIndex: 2,
        explanation: 'Increase = 2,500; (2,500 / 10,000) × 100 = 25%.'
      },
      {
        questionId: 'apt-q2',
        topic: 'Critical Reasoning',
        prompt: 'All shortlisted applicants submitted an income certificate. Riya did not submit an income certificate. Which conclusion MUST be true?',
        options: [
          'Riya is eligible for a merit-only award',
          'Riya was not shortlisted',
          'Riya submitted a transcript instead',
          'Some shortlisted applicants missed the deadline'
        ],
        correctIndex: 1,
        explanation: 'By contrapositive: if Shortlisted -> Submitted Income Certificate, then Not Submitted -> Not Shortlisted.'
      }
    ]
  }
];

export async function seedLmsCourses(): Promise<number> {
  let count = 0;
  for (const course of SEED_LMS_COURSES) {
    await ScholarshipCourse.findOneAndUpdate(
      { courseId: course.courseId },
      { $set: course },
      { upsert: true, new: true }
    );
    count++;
  }
  return count;
}

async function runCli() {
  await connectDatabase();
  const count = await seedLmsCourses();
  console.log(`[Seed LMS] Upserted ${count} scholarship-focused LMS courses.`);
  await disconnectDatabase();
}

if (require.main === module) {
  runCli().catch((err) => {
    console.error('[Seed LMS] Failed:', err);
    process.exit(1);
  });
}
