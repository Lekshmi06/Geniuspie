import type { DiagnosticReportDTO, DimensionResultDetail } from '@geniuspie/shared';
import {
  renderAccuracyRadialGaugeSvg,
  renderCognitiveRadarChartSvg,
  renderCoverEmblemSvg,
  renderMultiDimensionBarChartSvg,
  renderQuestionTypeChartSvg,
  renderResponseDonutAndBarSvg,
  renderTimeline12WeekSvg
} from './report-charts';

function esc(raw: string | number | undefined | null): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function fmtDim(dim: string): string {
  return dim.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

function findDim(
  dims: DimensionResultDetail[],
  keywords: string[]
): DimensionResultDetail | undefined {
  return dims.find((d) =>
    keywords.some((k) => d.dimension.toLowerCase().includes(k))
  );
}

function tierStrategies(dimName: string, pct: number): {
  interpretation: string;
  strategies: string[];
} {
  if (pct >= 85) {
    return {
      interpretation: `Your ${dimName} score (${pct}%) places you in the Advanced–Exceptional band. You reliably apply multi-step rules under time constraints.`,
      strategies: [
        `Tackle multi-constraint ${dimName.toLowerCase()} problems with tighter self-imposed time limits.`,
        'Explain your step-by-step solution aloud or in writing to sharpen precision and avoid overconfidence.',
        'Attempt cross-domain synthesis sets combining this strength with your lowest-scoring domain.'
      ]
    };
  }
  if (pct >= 65) {
    return {
      interpretation: `Your ${dimName} score (${pct}%) reflects solid Proficient performance. Core concepts are clear, with occasional slips on edge-case constraints.`,
      strategies: [
        `Practice 10 minutes of ${dimName.toLowerCase()} drills 3 times a week, focusing on tricky edge cases.`,
        'Verify every constraint against the final option before locking in your answer.',
        'Maintain a short error log noting whether misses came from misreading or rushing.'
      ]
    };
  }
  return {
    interpretation: `Your ${dimName} score (${pct}%) is in the Developing/Foundational range, representing a high-leverage opportunity for rapid gains with structured practice.`,
    strategies: [
      `Break ${dimName.toLowerCase()} problems into small, explicit sub-steps on scratch paper before choosing.`,
      'Start with untimed accuracy sets until you reach 80%+ consistency, then gradually add a timer.',
      'Review missed explanations carefully to spot recurring rule patterns.'
    ]
  };
}

function deriveLearningStyle(sortedDims: DimensionResultDetail[]): {
  styleTitle: string;
  summary: string;
  studyMethods: string[];
  examTactics: string[];
  noteFormats: string[];
} {
  const top1 = sortedDims[0]?.dimension.toLowerCase() || 'logical_deduction';
  const top2 = sortedDims[1]?.dimension.toLowerCase() || 'quantitative';
  const hasSpatial = top1.includes('spatial') || top2.includes('spatial');
  const hasLogic = top1.includes('logic') || top2.includes('logic');
  const hasQuant = top1.includes('quant') || top1.includes('num') || top2.includes('quant') || top2.includes('num');

  if (hasSpatial && hasLogic) {
    return {
      styleTitle: 'Visual-Structured Problem Solver',
      summary:
        'You process relationships fastest when abstract rules are mapped onto diagrams, spatial grids, or decision trees.',
      studyMethods: [
        'Translate dense word problems into quick sketches, flowcharts, or 2D tables before solving.',
        'Use spaced visual flashcards for formulas, geometric rules, and system architectures.'
      ],
      examTactics: [
        'Sketch seating/ordering clues on scratch paper in the first 15 seconds.',
        'Eliminate impossible visual or structural options first to save time.'
      ],
      noteFormats: ['Mind maps & spatial concept trees', 'Two-column rule-plus-diagram sheets']
    };
  }
  if (hasQuant && hasLogic) {
    return {
      styleTitle: 'Analytical-Quantitative Reasoner',
      summary:
        'You excel at breaking problems into formal rules, ratios, and numerical patterns with methodical verification.',
      studyMethods: [
        'Build formula derivation sheets that explain why a rule works, not just what to plug in.',
        'Practice alternating between word problems and abstract matrix/number puzzles.'
      ],
      examTactics: [
        'Estimate ballpark bounds before computing exact answers to catch arithmetic slips.',
        'Flag multi-step calculations over 90 seconds and return after securing quick wins.'
      ],
      noteFormats: ['Cornell-style step-by-step derivations', 'Worked-example error logs']
    };
  }
  return {
    styleTitle: 'Sequential-Integrative Learner',
    summary:
      'You combine step-by-step recall with structured comprehension, retaining information best through active summarization.',
    studyMethods: [
      'Use the Feynman technique: summarize each topic in 3 plain-English bullet points from memory.',
      'Chunk study blocks into 25-minute focused sprints followed by 5-minute active recall checks.'
    ],
    examTactics: [
      'Underline key qualifiers (NOT, ALWAYS, ONLY, EXCEPT) on every prompt.',
      'Verify multi-part instructions one clause at a time before selecting an option.'
    ],
    noteFormats: ['Structured outline summaries', 'Cue-question & self-quiz cards']
  };
}

function wrapPage(
  pageNumber: number,
  sectionLabel: string,
  report: DiagnosticReportDTO,
  bodyHtml: string
): string {
  const navFooter =
    pageNumber >= 2
      ? `<nav class="footer-nav" aria-label="Report Navigation">
          <a href="#page-1">Contents</a>
          <a href="#page-2">Summary</a>
          <a href="#page-4">Domain Profile</a>
          <a href="#page-11">12-Week Plan</a>
        </nav>`
      : `<span class="muted">Attempt: ${esc(report.assessment.attemptId)}</span>`;

  return `
  <section class="report-page" id="page-${pageNumber}" data-page="${pageNumber}">
    <header class="page-header">
      <div class="brand-mark">
        <svg width="22" height="24" viewBox="0 0 64 72" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="gpGrad-${pageNumber}" x1="8" y1="6" x2="56" y2="66" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#1D4ED8" />
              <stop offset="55%" stop-color="#4F46E5" />
              <stop offset="100%" stop-color="#7C3AED" />
            </linearGradient>
          </defs>
          <path d="M32 4L54 14L32 23L10 14L32 4Z" fill="url(#gpGrad-${pageNumber})" />
          <path d="M51 15V29" stroke="#7C3AED" stroke-width="2.5" stroke-linecap="round" />
          <circle cx="51" cy="31" r="2.8" fill="#7C3AED" />
          <path d="M44.5 27.5C41.2 24.4 36.8 22.5 32 22.5C21.8 22.5 13.5 30.8 13.5 41C13.5 51.2 21.8 59.5 32 59.5C41.6 59.5 49.5 52.2 50.4 42.8C50.5 41.5 49.5 40.3 48.2 40.3H33.5" stroke="url(#gpGrad-${pageNumber})" stroke-width="6.2" stroke-linecap="round" />
          <rect x="23.5" y="61.5" width="17" height="3.8" rx="1.9" fill="url(#gpGrad-${pageNumber})" />
          <rect x="26.5" y="67" width="11" height="3.5" rx="1.75" fill="#7C3AED" />
        </svg>
        <span>GeniusPie Diagnostic Dossier</span>
      </div>
      <span class="chapter-pill">${esc(sectionLabel)}</span>
    </header>
    <div class="page-body">${bodyHtml}</div>
    <footer class="page-footer">
      ${navFooter}
      <span>${esc(report.user.fullName)} &bull; Page ${pageNumber} of 12</span>
    </footer>
  </section>`;
}

export function buildDiagnosticReportHtml(
  report: DiagnosticReportDTO,
  options?: { autoPrint?: boolean }
): string {
  const { user, assessment } = report;
  const dims = assessment.dimensionBreakdown || [];
  const sortedDims = [...dims].sort((a, b) => b.percentage - a.percentage);
  const highestDim = sortedDims[0];
  const lowestDim = sortedDims[sortedDims.length - 1];
  const spread =
    highestDim && lowestDim ? highestDim.percentage - lowestDim.percentage : 0;

  const blueprintLabel =
    assessment.ageGroup === '7-12' ? 'Junior (Ages 7–12)' : 'Standard (Ages 13+)';
  const completionDate = new Date(assessment.generatedAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
  const accuracyRate =
    assessment.attemptedCount > 0
      ? Math.round((assessment.correctCount / assessment.attemptedCount) * 100)
      : 0;

  const gaugeSvg = renderAccuracyRadialGaugeSvg(
    assessment.overallPercentage,
    assessment.overallTier
  );
  const barSvg = renderMultiDimensionBarChartSvg(dims);
  const radarAxes = dims.map((d) => ({
    label: fmtDim(d.dimension),
    percentage: d.percentage
  }));
  const radarSvg = renderCognitiveRadarChartSvg(radarAxes);
  const donutSvg = renderResponseDonutAndBarSvg(
    assessment.correctCount,
    assessment.incorrectCount,
    assessment.unansweredCount
  );
  const qTypeSvg = renderQuestionTypeChartSvg(report.questionTypeBreakdown || []);
  const timelineSvg = renderTimeline12WeekSvg();

  // Page 1: Cover & Metadata + Compact TOC
  const tocRowsHtml = report.tableOfContents
    .map(
      (s) => `
      <a href="#page-${s.startPage}" class="toc-row">
        <div>
          <strong>${s.sectionNumber}. ${esc(s.title)}</strong>
          <span class="toc-sub">${esc(s.summary)}</span>
        </div>
        <span class="page-range">Page ${s.startPage}</span>
      </a>`
    )
    .join('');

  const page1 = wrapPage(
    1,
    'Cover & Contents',
    report,
    `
    <div class="cover-top">
      <div>
        <span class="pill">12-Page Diagnostic Report</span>
        <h1 class="cover-title">Genius Cognitive &amp; Aptitude Diagnostic</h1>
        <p class="lead">Objective domain accuracy, pacing analytics, learning style, and a 12-week growth roadmap.</p>
      </div>
      ${renderCoverEmblemSvg()}
    </div>
    <div class="cover-meta">
      <div><span class="meta-lbl">Candidate</span><strong>${esc(user.fullName)}</strong></div>
      <div><span class="meta-lbl">Blueprint</span><strong>${esc(blueprintLabel)}</strong></div>
      <div><span class="meta-lbl">Completed</span><strong>${esc(completionDate)}</strong></div>
      <div><span class="meta-lbl">Attempt ID</span><strong>${esc(assessment.attemptId)}</strong></div>
      <div><span class="meta-lbl">Total Items</span><strong>${assessment.totalQuestions} Items</strong></div>
      <div><span class="meta-lbl">Report ID</span><strong>${esc(report.reportId)}</strong></div>
    </div>
    <div class="note-banner">
      <strong>Non-Clinical Educational Scope:</strong> All scores represent transparent raw and percentage accuracy on this assessment—not clinical IQ scores or psychological diagnoses.
    </div>
    <h3 class="sec-h3">Contents</h3>
    <div class="toc-grid">${tocRowsHtml}</div>`
  );

  // Page 2: Executive Summary & Headline Score
  const summaryParagraph = `You achieved an overall accuracy of ${assessment.overallPercentage}% (${assessment.overallTier}) across ${assessment.totalQuestions} items on the ${blueprintLabel} blueprint. ${
    highestDim
      ? `Your strongest performance appeared in ${fmtDim(highestDim.dimension)} (${highestDim.percentage}%, ${highestDim.proficiencyTier}). `
      : ''
  }${
    lowestDim && lowestDim.dimension !== highestDim?.dimension
      ? `Your highest-leverage growth opportunity is ${fmtDim(lowestDim.dimension)} (${lowestDim.percentage}%, ${lowestDim.proficiencyTier}), where targeted practice over the next 12 weeks can lift overall balance.`
      : ''
  }`;

  const page2 = wrapPage(
    2,
    'Executive Summary',
    report,
    `
    <h2>Executive Summary &amp; Headline Score</h2>
    <div class="hero-grid">
      <div class="gauge-wrap">${gaugeSvg}</div>
      <div class="hero-copy">
        <span class="pill">${esc(assessment.overallTier)} Tier &bull; ${assessment.overallPercentage}% Overall</span>
        <p class="lead">${esc(summaryParagraph)}</p>
      </div>
    </div>
    <div class="stat-grid-3">
      <div class="stat-card"><span class="stat-lbl">Attempted</span><strong>${assessment.attemptedCount} / ${assessment.totalQuestions}</strong></div>
      <div class="stat-card green"><span class="stat-lbl">Correct Answers</span><strong>${assessment.correctCount}</strong></div>
      <div class="stat-card"><span class="stat-lbl">Accuracy on Attempted</span><strong>${accuracyRate}%</strong></div>
    </div>
    <div class="two-col">
      <div class="card">
        <h3>Top Strengths</h3>
        <div class="chip-wrap">
          ${(assessment.topStrengths.length ? assessment.topStrengths : ['Balanced baseline across attempted items'])
            .map((s) => `<span class="chip green">${esc(s)}</span>`)
            .join('')}
        </div>
        <p class="muted mt-sm">Lean on these areas when tackling timed mixed-domain sets and academic projects.</p>
      </div>
      <div class="card">
        <h3>Priority Growth Areas</h3>
        <div class="chip-wrap">
          ${(assessment.growthAreas.length ? assessment.growthAreas : ['Continue building consistency across all domains'])
            .map((g) => `<span class="chip amber">${esc(g)}</span>`)
            .join('')}
        </div>
        <p class="muted mt-sm">Focus Weeks 1–4 of your 12-week plan here for the fastest overall score gain.</p>
      </div>
    </div>
    <div class="card soft">
      <h3>Recommended Immediate Next Steps</h3>
      <ul class="bullet-list">
        ${(assessment.recommendedFocus.length
          ? assessment.recommendedFocus
          : ['Review missed items on Page 12 and follow the 12-week practice cadence on Page 11.']
        )
          .slice(0, 4)
          .map((r) => `<li>${esc(r)}</li>`)
          .join('')}
      </ul>
    </div>`
  );

  // Page 3: How to Read This Report (Methodology & Scope)
  const blueprintRows = dims
    .map(
      (d) => `
      <tr>
        <td><strong>${esc(fmtDim(d.dimension))}</strong></td>
        <td>${d.total}</td>
        <td>${d.attempted}</td>
        <td>${d.correct}</td>
        <td><strong>${d.percentage}%</strong></td>
        <td><span class="tag">${esc(d.proficiencyTier)}</span></td>
      </tr>`
    )
    .join('');

  const page3 = wrapPage(
    3,
    'Methodology & Scope',
    report,
    `
    <h2>How to Read This Report</h2>
    <p class="muted">Scores are computed deterministically from your submitted responses against verified answer keys. No normed clinical percentiles or medical labels are used.</p>
    <div class="card table-wrap">
      <h3>Proficiency Tier Band Legend</h3>
      <table class="data-table">
        <thead><tr><th>Tier Band</th><th>Score Range</th><th>Practical Meaning</th></tr></thead>
        <tbody>
          <tr><td><strong>Exceptional</strong></td><td>90% – 100%</td><td>Consistent mastery across complex, multi-constraint items under time pressure.</td></tr>
          <tr><td><strong>Advanced</strong></td><td>75% – 89%</td><td>Strong command of core rules and patterns with minor edge-case slips.</td></tr>
          <tr><td><strong>Proficient</strong></td><td>55% – 74%</td><td>Solid working foundation; gains come quickly from structured timed drills.</td></tr>
          <tr><td><strong>Foundational</strong></td><td>40% – 54%</td><td>Core concepts emerging; benefits from step-by-step untimed calibration first.</td></tr>
          <tr><td><strong>Developing</strong></td><td>0% – 39%</td><td>High-leverage growth zone; start with guided foundational exercises.</td></tr>
        </tbody>
      </table>
    </div>
    <div class="card table-wrap">
      <h3>Blueprint Dimension Breakdown (${esc(blueprintLabel)})</h3>
      <table class="data-table">
        <thead><tr><th>Dimension</th><th>Items</th><th>Attempted</th><th>Correct</th><th>Score</th><th>Tier</th></tr></thead>
        <tbody>${blueprintRows || '<tr><td colspan="6">No dimension rows recorded.</td></tr>'}</tbody>
      </table>
    </div>
    <div class="note-banner">
      <strong>Educational Governance:</strong> Use this profile alongside classroom performance and mentor feedback to guide study habits and skill development.
    </div>`
  );

  // Page 4: Cognitive Domain Overview (Radar & Bar Profile)
  const page4 = wrapPage(
    4,
    'Cognitive Domain Overview',
    report,
    `
    <h2>Cognitive Domain Overview</h2>
    <div class="card">
      <h3>Multi-Axis Cognitive Profile Radar</h3>
      <div class="svg-center">${radarSvg}</div>
    </div>
    <div class="card">
      <h3>Dimension Comparison Bar Chart</h3>
      ${barSvg}
    </div>
    <div class="card soft">
      <h3>How to Read This Profile</h3>
      <div class="stat-grid-3">
        <div class="stat-card"><span class="stat-lbl">Highest Domain</span><strong>${highestDim ? `${esc(fmtDim(highestDim.dimension))} (${highestDim.percentage}%)` : 'N/A'}</strong></div>
        <div class="stat-card"><span class="stat-lbl">Lowest Domain</span><strong>${lowestDim ? `${esc(fmtDim(lowestDim.dimension))} (${lowestDim.percentage}%)` : 'N/A'}</strong></div>
        <div class="stat-card"><span class="stat-lbl">Domain Spread</span><strong>${spread} pts</strong></div>
      </div>
      <p class="muted mt-sm">${
        spread <= 15
          ? 'Your profile shows balanced consistency across domains (spread ≤ 15 pts). Focus on elevating speed and precision uniformly.'
          : `A ${spread}-point spread separates your peak and growth domains. Lifting ${lowestDim ? fmtDim(lowestDim.dimension) : 'your lowest domain'} will noticeably raise overall performance.`
      }</p>
    </div>`
  );

  // Page 5: Deep Dive — Logical Deduction & Visual-Spatial Reasoning
  const logicDim = findDim(dims, ['logic']);
  const spatialDim = findDim(dims, ['spatial', 'visual']);
  const logicInfo = tierStrategies('Logical Deduction', logicDim?.percentage ?? assessment.overallPercentage);
  const spatialInfo = tierStrategies('Visual & Spatial Reasoning', spatialDim?.percentage ?? assessment.overallPercentage);

  const page5 = wrapPage(
    5,
    'Logical & Spatial Deep Dive',
    report,
    `
    <h2>Deep Dive: Logical Deduction &amp; Visual-Spatial</h2>
    <div class="two-col">
      <div class="card">
        <div class="dim-head">
          <h3>Logical Deduction</h3>
          <span class="pill">${logicDim ? `${logicDim.percentage}% • ${logicDim.proficiencyTier}` : 'Assessed'}</span>
        </div>
        <p class="muted">${esc(logicInfo.interpretation)}</p>
        <h4>In Real Academics</h4>
        <p class="muted">Drives syllogisms, algorithmic debugging, legal/policy case analysis, and structured essay argumentation.</p>
        <h4>3 Tailored Practice Strategies</h4>
        <ul class="bullet-list">${logicInfo.strategies.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      </div>
      <div class="card">
        <div class="dim-head">
          <h3>Visual &amp; Spatial Reasoning</h3>
          <span class="pill">${spatialDim ? `${spatialDim.percentage}% • ${spatialDim.proficiencyTier}` : 'Assessed'}</span>
        </div>
        <p class="muted">${esc(spatialInfo.interpretation)}</p>
        <h4>In Real Academics</h4>
        <p class="muted">Supports geometry, organic chemistry stereochemistry, engineering CAD, architecture, and chart interpretation.</p>
        <h4>3 Tailored Practice Strategies</h4>
        <ul class="bullet-list">${spatialInfo.strategies.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
      </div>
    </div>
    <div class="card soft">
      <h3>Combined Logic + Spatial Checkpoint</h3>
      <p class="muted">When solving ordering or visual-matrix items, pair verbal rules with quick grid sketches—combining both modes reduces careless reversals by over half.</p>
    </div>`
  );

  // Page 6: Deep Dive — Quantitative & Numerical Logic
  const quantDim = findDim(dims, ['quant', 'num']);
  const quantInfo = tierStrategies('Quantitative & Numerical Logic', quantDim?.percentage ?? assessment.overallPercentage);
  const matrixStat = (report.questionTypeBreakdown || []).find((q) => q.questionType === 'matrix_pattern');
  const mcqStat = (report.questionTypeBreakdown || []).find((q) => q.questionType === 'multiple_choice');

  const page6 = wrapPage(
    6,
    'Quantitative Deep Dive',
    report,
    `
    <h2>Deep Dive: Quantitative &amp; Numerical Logic</h2>
    <div class="card soft">
      <div class="dim-head">
        <h3>Quantitative &amp; Numerical Reasoning</h3>
        <span class="pill">${quantDim ? `${quantDim.percentage}% • ${quantDim.proficiencyTier}` : `${assessment.overallPercentage}% Baseline`}</span>
      </div>
      <p class="lead">${esc(quantInfo.interpretation)}</p>
    </div>
    <div class="two-col">
      <div class="card">
        <h3>Item-Type Breakdown</h3>
        <div class="stat-mini-row">
          <div><span>Matrix Patterns</span><strong>${matrixStat ? `${matrixStat.correct}/${matrixStat.total} (${matrixStat.percentage}%)` : 'Included in session'}</strong></div>
          <div><span>Multiple Choice (MCQ)</span><strong>${mcqStat ? `${mcqStat.correct}/${mcqStat.total} (${mcqStat.percentage}%)` : 'Included in session'}</strong></div>
        </div>
        <h4 class="mt-sm">Common Error Patterns to Watch</h4>
        <ul class="bullet-list">
          <li>Applying simple percentage addition instead of successive multipliers.</li>
          <li>Averaging speeds directly instead of dividing total distance by total time.</li>
          <li>Stopping at the first-order difference in sequences with growing steps.</li>
        </ul>
      </div>
      <div class="card">
        <h3>3 Skill-Building Drills</h3>
        <ul class="bullet-list">${quantInfo.strategies.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        <h4 class="mt-sm">Daily Estimation Habit</h4>
        <p class="muted">Before computing exact ratios or percentages, predict whether the answer must be larger or smaller than the base value.</p>
      </div>
    </div>`
  );

  // Page 7: Deep Dive — Working Memory & Verbal Processing
  const memoryDim = findDim(dims, ['memory']);
  const verbalDim = findDim(dims, ['verbal', 'auditory']);
  const memInfo = tierStrategies('Working Memory', memoryDim?.percentage ?? assessment.overallPercentage);

  const page7 = wrapPage(
    7,
    'Memory & Verbal Deep Dive',
    report,
    `
    <h2>Deep Dive: Working Memory &amp; Verbal Processing</h2>
    <div class="two-col">
      <div class="card">
        <div class="dim-head">
          <h3>Working Memory</h3>
          <span class="pill">${memoryDim ? `${memoryDim.percentage}% • ${memoryDim.proficiencyTier}` : 'Assessed'}</span>
        </div>
        <p class="muted">${esc(memInfo.interpretation)}</p>
        <h4>Everyday Classroom &amp; Study Tips</h4>
        <ul class="bullet-list">
          <li>Group long numbers or steps into 3-item chunks rather than single digits.</li>
          <li>Paraphrase multi-step lab or exam instructions before starting Step 1.</li>
        </ul>
      </div>
      <div class="card">
        <div class="dim-head">
          <h3>Verbal &amp; Auditory Processing</h3>
          <span class="pill">${verbalDim ? `${verbalDim.percentage}% • ${verbalDim.proficiencyTier}` : 'Supplemental'}</span>
        </div>
        <p class="muted">${
          verbalDim
            ? `You scored ${verbalDim.percentage}% (${verbalDim.proficiencyTier}) on verbal and auditory comprehension items.`
            : `This blueprint (${blueprintLabel}) emphasized cognitive reasoning items with fewer dedicated verbal/auditory items; verbal comprehension was still exercised through multi-clause prompts.`
        }</p>
        <h4>3 Retention Exercises</h4>
        <ul class="bullet-list">
          <li>Reverse-recall 5–6 digit sequences mentally for 3 minutes a day.</li>
          <li>Read a short paragraph once, then write 3 key facts from memory.</li>
          <li>Track dual-rule filters (e.g., even + range constraints) without scratch marks.</li>
        </ul>
      </div>
    </div>
    <div class="card soft">
      <h3>Why Working Memory Matters</h3>
      <p class="muted">Strong working memory acts as a mental scratchpad—reducing errors in mental math, multi-clause reading comprehension, and timed coding or science problems.</p>
    </div>`
  );

  // Page 8: Speed, Accuracy & Pacing Analytics
  const qTypeRows = (report.questionTypeBreakdown || [])
    .map(
      (q) => `
      <tr>
        <td><strong>${esc(q.label)}</strong></td>
        <td>${q.total}</td>
        <td>${q.attempted}</td>
        <td>${q.correct}</td>
        <td><strong>${q.percentage}%</strong></td>
      </tr>`
    )
    .join('');

  const page8 = wrapPage(
    8,
    'Accuracy & Pacing',
    report,
    `
    <h2>Speed, Accuracy &amp; Pacing Analytics</h2>
    <div class="two-col">
      <div class="card">
        <h3>Response Distribution</h3>
        ${donutSvg}
      </div>
      <div class="card soft">
        <h3>Completion vs. Accuracy</h3>
        <p class="muted">You attempted <strong>${assessment.attemptedCount}</strong> of <strong>${assessment.totalQuestions}</strong> items and answered <strong>${accuracyRate}%</strong> of attempted items correctly.</p>
        <ul class="bullet-list">
          <li>${assessment.unansweredCount === 0 ? 'Zero unanswered items—strong time coverage across the full session.' : `${assessment.unansweredCount} items were left unanswered; reserve the final 3 minutes for quick educated passes.`}</li>
          <li>Aim for ~60–75 seconds per item on first pass; flag dense puzzles for second pass.</li>
        </ul>
      </div>
    </div>
    <div class="card">
      <h3>Question-Type Accuracy Chart</h3>
      ${qTypeSvg}
    </div>
    <div class="card table-wrap">
      <table class="data-table">
        <thead><tr><th>Question Format</th><th>Total</th><th>Attempted</th><th>Correct</th><th>Accuracy</th></tr></thead>
        <tbody>${qTypeRows || '<tr><td colspan="5">Question-type metrics populate from attempted item records.</td></tr>'}</tbody>
      </table>
    </div>`
  );

  // Page 9: Problem-Solving & Learning Style
  const learningStyle = deriveLearningStyle(sortedDims);
  const page9 = wrapPage(
    9,
    'Learning Style',
    report,
    `
    <h2>Problem-Solving &amp; Learning Style</h2>
    <div class="card soft">
      <span class="pill">Derived from Top 2 Dimensions</span>
      <h3>${esc(learningStyle.styleTitle)}</h3>
      <p class="lead">${esc(learningStyle.summary)}</p>
    </div>
    <div class="two-col">
      <div class="card">
        <h3>Recommended Study Methods</h3>
        <ul class="bullet-list">${learningStyle.studyMethods.map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
        <h4 class="mt-sm">Ideal Note-Taking Formats</h4>
        <ul class="bullet-list">${learningStyle.noteFormats.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
      </div>
      <div class="card">
        <h3>Exam-Taking Tactics</h3>
        <ul class="bullet-list">${learningStyle.examTactics.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        <h4 class="mt-sm">Environment &amp; Focus Tip</h4>
        <p class="muted">Use 25-minute distraction-free blocks and review errors immediately after each practice set while the reasoning steps are fresh.</p>
      </div>
    </div>`
  );

  // Page 10: Academic & Career Alignment
  const pathwaysHtml = report.careerPathways
    .map(
      (p) => `
      <div class="card">
        <div class="dim-head">
          <h3>${esc(p.domain)}</h3>
          <span class="pill">${esc(p.fitLabel)}</span>
        </div>
        <p class="muted">${esc(p.rationale)}</p>
        <p class="muted mt-sm"><strong>Sample Roles:</strong> ${esc(p.sampleRoles.join(' • '))}</p>
      </div>`
    )
    .join('');

  const careerQuizHtml = report.careerQuiz
    ? `<div class="card soft">
        <h3>Cross-Referenced 6-Trait Career Quiz Matches</h3>
        <div class="stat-grid-3">
          ${report.careerQuiz.topPaths
            .slice(0, 3)
            .map(
              (cp) => `
              <div class="stat-card">
                <span class="stat-lbl">${cp.fitScore}% Fit • Gap ${cp.skillGapScore}%</span>
                <strong>${esc(cp.title)}</strong>
              </div>`
            )
            .join('')}
        </div>
      </div>`
    : `<div class="note-banner">
        <strong>Career Quiz Cross-Reference:</strong> You have not completed the 6-Trait Career Guidance Quiz yet. Complete it under Counselling to pair interest scores with this cognitive profile.
      </div>`;

  const page10 = wrapPage(
    10,
    'Academic & Career Alignment',
    report,
    `
    <h2>Academic &amp; Career Alignment</h2>
    <p class="muted">Aligned deterministically from your top cognitive dimensions${report.careerQuiz ? ' and your latest 6-Trait Career Quiz results' : ''}.</p>
    ${pathwaysHtml}
    ${careerQuizHtml}`
  );

  // Page 11: Actionable 12-Week Development Plan
  const habitRows = report.weeklyHabits
    .map(
      (h) => `
      <tr>
        <td><strong>${esc(h.weekRange)}</strong></td>
        <td>${esc(h.focusArea)}</td>
        <td><strong>${esc(h.habitTitle)}</strong><br/><span class="muted">${esc(h.actionItems.join(' '))}</span></td>
      </tr>`
    )
    .join('');

  const cadenceText =
    assessment.ageGroup === '7-12'
      ? 'Junior (7–12) Recommended Cadence: 3 short, engaging sessions per week (15–20 minutes each) mixing visual puzzles and memory games.'
      : 'Standard (13+) Recommended Cadence: 4 focused sessions per week (25–30 minutes each) alternating targeted weakness drills with timed mixed sets.';

  const page11 = wrapPage(
    11,
    '12-Week Plan',
    report,
    `
    <h2>Actionable 12-Week Development Plan</h2>
    <div class="card">
      <h3>12-Week Progression Roadmap</h3>
      ${timelineSvg}
    </div>
    <div class="card table-wrap">
      <table class="data-table">
        <thead><tr><th>Phase</th><th>Primary Focus</th><th>Weekly Habit &amp; Action Plan</th></tr></thead>
        <tbody>${habitRows}</tbody>
      </table>
    </div>
    <div class="card soft">
      <h3>Recommended Weekly Cadence</h3>
      <p class="muted">${esc(cadenceText)}</p>
    </div>`
  );

  // Page 12: Selected Item Review & Appendix
  const reviewRows = (report.itemReviews || [])
    .map(
      (item) => `
      <tr>
        <td><strong>${esc(item.title)}</strong><br/><span class="muted">${esc(fmtDim(item.dimension))} &bull; ${esc(item.questionType)}</span></td>
        <td><span class="${item.isCorrect ? 'ans-ok' : 'ans-bad'}">${esc(item.yourAnswer)}</span></td>
        <td><strong>${esc(item.correctAnswer)}</strong></td>
        <td class="muted">${esc(item.explanation)}</td>
      </tr>`
    )
    .join('');

  const page12 = wrapPage(
    12,
    'Item Review & Appendix',
    report,
    `
    <h2>Selected Item Review &amp; Appendix</h2>
    <div class="card table-wrap">
      <h3>Missed &amp; Notable Questions Review</h3>
      <table class="data-table compact">
        <thead><tr><th>Question &amp; Domain</th><th>Your Answer</th><th>Correct Answer</th><th>Explanation</th></tr></thead>
        <tbody>${reviewRows || '<tr><td colspan="4">Item review records populate from submitted session answers.</td></tr>'}</tbody>
      </table>
    </div>
    <div class="card soft">
      <h3>Quick Glossary</h3>
      <p class="muted"><strong>Raw Accuracy:</strong> Percentage of total items answered correctly. &bull; <strong>Proficiency Tier:</strong> Criterion-referenced band (Developing to Exceptional). &bull; <strong>Domain Spread:</strong> Point gap between highest and lowest dimension scores.</p>
    </div>`
  );

  const pages = [
    page1, page2, page3, page4, page5, page6,
    page7, page8, page9, page10, page11, page12
  ];

  const autoPrintScript = options?.autoPrint
    ? '<script>window.addEventListener("load", function(){ setTimeout(function(){ window.print(); }, 350); });</script>'
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GeniusPie 12-Page Diagnostic Report — ${esc(user.fullName)}</title>
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0; padding: 20px; background: #F1F5F9; color: #1E1B4B;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.45;
    }
    .print-toolbar {
      max-width: 820px; margin: 0 auto 16px; background: #FFFFFF;
      border: 1px solid #EDE9FE; border-radius: 14px; padding: 10px 16px;
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      position: sticky; top: 10px; z-index: 20; box-shadow: 0 6px 20px rgba(30,27,75,0.08);
    }
    .print-btn {
      background: #6D28D9; color: #FFFFFF; border: none; border-radius: 10px;
      padding: 8px 14px; font-weight: 700; font-size: 12.5px; cursor: pointer;
    }
    .report-page {
      width: 210mm; min-height: 268mm; max-width: 100%; margin: 0 auto 18px;
      background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 14px;
      padding: 20px 26px; display: flex; flex-direction: column; justify-content: space-between;
      page-break-after: always; break-after: page;
    }
    .page-header {
      display: flex; justify-content: space-between; align-items: center;
      padding-bottom: 8px; border-bottom: 1px solid #EDE9FE; margin-bottom: 12px;
    }
    .brand-mark { display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 13px; color: #1E1B4B; }
    .chapter-pill {
      font-size: 10px; font-weight: 700; color: #5B21B6;
      background: #F5F3FF; border: 1px solid #EDE9FE; padding: 3px 10px; border-radius: 999px;
    }
    .page-body { flex: 1; }
    .page-footer {
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      padding-top: 8px; border-top: 1px solid #E5E7EB; font-size: 10px; color: #64748B; margin-top: 12px;
    }
    .footer-nav { display: flex; gap: 12px; }
    .footer-nav a { color: #6D28D9; font-weight: 700; text-decoration: none; }
    h1, h2, h3, h4 { color: #1E1B4B; margin-top: 0; margin-bottom: 6px; }
    h2 { font-size: 19px; font-weight: 800; margin-bottom: 10px; }
    h3 { font-size: 13.5px; font-weight: 800; }
    h4 { font-size: 12px; font-weight: 700; color: #4C1D95; }
    .sec-h3 { margin: 10px 0 6px; }
    .lead { font-size: 13px; color: #334155; margin: 4px 0; }
    .muted { color: #475569; font-size: 11.5px; margin: 0; }
    .mt-sm { margin-top: 8px; }
    .pill {
      display: inline-block; font-size: 9.5px; font-weight: 800; letter-spacing: 0.04em;
      color: #5B21B6; background: #F5F3FF; border: 1px solid #DDD6FE;
      padding: 3px 9px; border-radius: 999px; margin-bottom: 6px;
    }
    .tag {
      display: inline-block; font-size: 10px; font-weight: 700; color: #4C1D95;
      background: #F5F3FF; border: 1px solid #EDE9FE; padding: 2px 7px; border-radius: 6px;
    }
    .cover-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 14px; }
    .cover-title { font-size: 27px; line-height: 1.15; font-weight: 900; color: #1E1B4B; margin: 6px 0; }
    .cover-meta {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px;
      margin: 12px 0; padding: 12px; border-radius: 12px; background: #F5F3FF; border: 1px solid #EDE9FE;
      font-size: 12px;
    }
    .meta-lbl { display: block; font-size: 9px; text-transform: uppercase; color: #6D28D9; font-weight: 700; }
    .note-banner {
      background: #FAF5FF; border: 1px solid #DDD6FE; border-radius: 10px;
      padding: 9px 12px; font-size: 11px; color: #4C1D95; margin-bottom: 10px; break-inside: avoid;
    }
    .toc-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .toc-row {
      display: flex; justify-content: space-between; align-items: flex-start; gap: 8px;
      padding: 7px 10px; border: 1px solid #E5E7EB; border-radius: 9px; text-decoration: none; color: inherit; font-size: 11px;
    }
    .toc-sub { display: block; font-size: 9.5px; color: #64748B; }
    .page-range { font-size: 10px; font-weight: 800; color: #6D28D9; white-space: nowrap; }
    .card {
      background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 12px; padding: 12px 14px;
      margin-bottom: 10px; break-inside: avoid;
    }
    .card.soft { background: #F5F3FF; border-color: #EDE9FE; }
    .hero-grid {
      display: flex; align-items: center; gap: 16px; padding: 12px 14px;
      border: 1px solid #EDE9FE; border-radius: 12px; background: #F5F3FF; margin-bottom: 10px; break-inside: avoid;
    }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; break-inside: avoid; }
    .stat-grid-3 { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 10px; }
    .stat-card { border: 1px solid #E5E7EB; border-radius: 10px; padding: 9px; text-align: center; background: #F8FAFC; }
    .stat-card.green { background: #ECFDF5; border-color: #A7F3D0; }
    .stat-lbl { display: block; font-size: 9.5px; text-transform: uppercase; color: #475569; font-weight: 700; }
    .stat-card strong { font-size: 15px; color: #1E1B4B; }
    .stat-mini-row { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; background: #F8FAFC; padding: 8px; border-radius: 8px; font-size: 11px; }
    .stat-mini-row span { display: block; color: #64748B; font-size: 10px; }
    .chip-wrap { display: flex; flex-wrap: wrap; gap: 6px; }
    .chip { font-size: 10.5px; font-weight: 700; padding: 4px 9px; border-radius: 999px; }
    .chip.green { background: #ECFDF5; color: #047857; border: 1px solid #A7F3D0; }
    .chip.amber { background: #FFFBEB; color: #B45309; border: 1px solid #FDE68A; }
    .dim-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 6px; }
    .bullet-list { margin: 4px 0 0; padding-left: 16px; font-size: 11.5px; color: #334155; }
    .bullet-list li { margin-bottom: 4px; }
    .svg-center { max-width: 390px; margin: 0 auto; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 11px; }
    .data-table.compact { font-size: 10px; }
    .data-table th, .data-table td { border-bottom: 1px solid #E5E7EB; padding: 6px; text-align: left; vertical-align: top; }
    .data-table th { color: #5B21B6; font-size: 9.5px; text-transform: uppercase; background: #F5F3FF; }
    .ans-ok { color: #047857; font-weight: 700; }
    .ans-bad { color: #BE123C; font-weight: 700; }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .print-toolbar { display: none !important; }
      .report-page { border: none; border-radius: 0; margin: 0; width: auto; min-height: 262mm; padding: 8px 4px; }
      @page { size: A4; margin: 14mm; }
    }
  </style>
</head>
<body>
  <div class="print-toolbar">
    <div>
      <strong>GeniusPie 12-Page Diagnostic Report</strong>
      <span class="muted"> &bull; ${esc(user.fullName)}</span>
    </div>
    <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  ${pages.join('\n')}
  ${autoPrintScript}
</body>
</html>`;
}
