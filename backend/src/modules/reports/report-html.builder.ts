import type { DiagnosticReportDTO, DimensionResultDetail } from '@geniuspie/shared';
import {
  renderAccuracyRadialGaugeSvg,
  renderCognitiveRadarChartSvg,
  renderCoverEmblemSvg,
  renderMultiDimensionBarChartSvg,
  renderQuestionTypeChartSvg,
  renderResponseDonutAndBarSvg,
  renderSynergyDiagramSvg,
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

function renderCheckItem(label: string, detail?: string): string {
  return `
  <label class="chk-row">
    <input type="checkbox" class="chk-box" />
    <div>
      <strong>${esc(label)}</strong>
      ${detail ? `<span class="chk-detail">${esc(detail)}</span>` : ''}
    </div>
  </label>`;
}

function wrapPage(
  pageNumber: number,
  partLabel: string,
  title: string,
  report: DiagnosticReportDTO,
  bodyHtml: string
): string {
  const navFooter =
    pageNumber >= 4
      ? `<nav class="footer-nav" aria-label="Report Page Navigation">
          <a href="#page-3">← Back to Contents</a>
          <a href="#page-4">Dashboard</a>
          <a href="#page-55">90-Day Plan</a>
        </nav>`
      : `<span class="muted">Session: ${esc(report.assessment.attemptId)}</span>`;

  return `
  <section class="report-page" id="page-${pageNumber}" data-page="${pageNumber}">
    <header class="page-header">
      <div class="brand-mark">
        <svg width="24" height="26" viewBox="0 0 64 72" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <defs>
            <linearGradient id="gpReportGrad" x1="8" y1="6" x2="56" y2="66" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#1D4ED8" />
              <stop offset="55%" stop-color="#4F46E5" />
              <stop offset="100%" stop-color="#7C3AED" />
            </linearGradient>
          </defs>
          <path d="M32 4L54 14L32 23L10 14L32 4Z" fill="url(#gpReportGrad)" />
          <path d="M51 15V29" stroke="#7C3AED" stroke-width="2.5" stroke-linecap="round" />
          <circle cx="51" cy="31" r="2.8" fill="#7C3AED" />
          <path d="M44.5 27.5C41.2 24.4 36.8 22.5 32 22.5C21.8 22.5 13.5 30.8 13.5 41C13.5 51.2 21.8 59.5 32 59.5C41.6 59.5 49.5 52.2 50.4 42.8C50.5 41.5 49.5 40.3 48.2 40.3H33.5" stroke="url(#gpReportGrad)" stroke-width="6.2" stroke-linecap="round" />
          <rect x="23.5" y="61.5" width="17" height="3.8" rx="1.9" fill="url(#gpReportGrad)" />
          <rect x="26.5" y="67" width="11" height="3.5" rx="1.75" fill="#7C3AED" />
        </svg>
        <span>GeniusPie.com Diagnostic Dossier</span>
      </div>
      <div class="chapter-pill">${esc(partLabel)} • ${esc(title)}</div>
    </header>
    <main class="page-body">${bodyHtml}</main>
    <footer class="page-footer">
      ${navFooter}
      <span>${esc(report.user.fullName)} • Page ${pageNumber} of ${report.pageCount}</span>
    </footer>
  </section>`;
}

export function buildDiagnosticReportHtml(
  report: DiagnosticReportDTO,
  options?: { autoPrint?: boolean }
): string {
  const pages: string[] = [];
  const { assessment, user } = report;
  const ageTrackLabel =
    assessment.ageGroup === '7-12' ? '7–12 Junior Track' : '13+ Standard Track';
  const generatedDate = new Date(report.generatedAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const goalsList =
    report.preTestIntake?.goals && report.preTestIntake.goals.length > 0
      ? report.preTestIntake.goals
      : ['Understand cognitive strengths', 'Personal & skill development'];

  // Map 4 core deep-dive dimensions (Pages 11–38)
  const coreDimensions = [
    {
      key: 'logical_deduction',
      matchKey: 'logic',
      startPage: 11,
      label: 'Logical Deduction',
      workplace: 'Strategic planning, systems debugging, policy analysis, and root-cause evaluation.',
      blindSpot: 'Assuming converse statements ("If A then B" does not imply "If B then A") under time pressure.',
      drills: [
        'Translate conditional rules into arrow chains (A → B, ¬B → ¬A).',
        'Eliminate impossible options first before verifying the final candidate.',
        'Solve 5 multi-rule ordering puzzles daily without guessing.',
        'Audit one missed logic item by naming the exact skipped constraint.',
        'Practice 2×2 and 3×3 truth-table grids on scratch paper.'
      ]
    },
    {
      key: 'visual_spatial',
      matchKey: 'spatial',
      startPage: 18,
      label: 'Visual & Spatial Reasoning',
      workplace: 'Engineering schematics, product/UX architecture, data visualization, and structural modeling.',
      blindSpot: 'Rushing past subtle 90°/180° rotations or mirror-axis flips in matrix grids.',
      drills: [
        'Sketch mental 90° and 180° rotations on paper before selecting.',
        'Separate 3×3 matrix patterns into row rules and column rules.',
        'Track element count, shading, and orientation independently.',
        'Practice 10 minutes of isometric block-counting twice weekly.',
        'Verify symmetry axes before locking visual sequence answers.'
      ]
    },
    {
      key: 'quantitative_reasoning',
      matchKey: 'quant',
      startPage: 25,
      label: 'Quantitative & Number Logic',
      workplace: 'Financial modeling, quantitative forecasting, KPI interpretation, and resource optimization.',
      blindSpot: 'Misreading percentage-point vs relative-percentage changes in multi-step prompts.',
      drills: [
        'Compute first-order and second-order differences on number sequences.',
        'Estimate order-of-magnitude bounds before exact arithmetic.',
        'Practice ratio-scaling and weighted-average word problems.',
        'Write units explicitly on scratch paper to prevent conversion slips.',
        'Complete 10-minute timed data-table interpretation sets.'
      ]
    },
    {
      key: 'working_memory',
      matchKey: 'memory',
      startPage: 32,
      label: 'Working Memory & Verbal',
      workplace: 'Executive communication, live meeting synthesis, contract/spec reading, and multi-step execution.',
      blindSpot: 'Holding >5 unchunked tokens in memory instead of grouping into structured pairs.',
      drills: [
        'Chunk 6–8 digit sequences into 2–3 memorable groups.',
        'Practice reverse-order sequence recall for 10 minutes 3×/week.',
        'Summarize short passages in one exact claim + one boundary condition.',
        'Build explicit bridge sentences for verbal analogy pairs.',
        'Offload multi-step constraints onto scratch paper immediately.'
      ]
    }
  ];

  const resolveDimStats = (matchKey: string, fallbackKey: string): DimensionResultDetail => {
    return (
      assessment.dimensionBreakdown.find((d) =>
        d.dimension.toLowerCase().includes(matchKey)
      ) || {
        dimension: fallbackKey,
        total: 0,
        attempted: 0,
        correct: 0,
        incorrect: 0,
        unanswered: 0,
        percentage: assessment.overallPercentage,
        proficiencyTier: assessment.overallTier,
        insightSummary: `Baseline reference aligned with overall session accuracy (${assessment.overallPercentage}%).`
      }
    );
  };

  const radarAxes = coreDimensions.map((cd) => ({
    label: cd.label.split(' ')[0]!,
    percentage: resolveDimStats(cd.matchKey, cd.key).percentage
  }));

  // =========================================================================
  // PART I — COVER, ORIENTATION & INTERACTIVE INDEX (Pages 1–3)
  // =========================================================================
  pages.push(
    wrapPage(
      1,
      'Part I',
      'Cover Page',
      report,
      `
      <div class="cover-hero">
        <div class="cover-top">
          <div>
            <span class="pill">UNIVERSAL COGNITIVE &amp; APTITUDE DIAGNOSTIC</span>
            <h1 class="cover-title">GeniusPie 65-Page<br/>Interactive Report</h1>
            <p class="lead">Deterministic multi-dimension cognitive analysis, visual skill mapping, and a 90-day personal growth workbook.</p>
          </div>
          <div>${renderCoverEmblemSvg()}</div>
        </div>
        <div class="cover-meta">
          <div><span class="meta-lbl">Candidate</span><strong>${esc(user.fullName)}</strong></div>
          <div><span class="meta-lbl">Age Track</span><strong>${esc(ageTrackLabel)}</strong></div>
          <div><span class="meta-lbl">Role / Situation</span><strong>${esc(user.situationLabel)}</strong></div>
          <div><span class="meta-lbl">Completion Date</span><strong>${esc(generatedDate)}</strong></div>
          <div><span class="meta-lbl">Session ID</span><strong>${esc(assessment.attemptId)}</strong></div>
          <div><span class="meta-lbl">Report ID</span><strong>${esc(report.reportId)}</strong></div>
        </div>
        <div class="card soft">
          <h4>Stated Candidate Goals</h4>
          <div>${goalsList.map((g) => `<span class="tag">${esc(g)}</span>`).join(' ')}</div>
        </div>
        <div class="cover-actions">
          <a class="cta-pill" href="#page-3">Open Master Index →</a>
          <a class="cta-pill outline" href="#page-4">Jump to Executive Dashboard →</a>
        </div>
      </div>`
    )
  );

  pages.push(
    wrapPage(
      2,
      'Part I',
      'Orientation & Score Guide',
      report,
      `
      <h2>Welcome, ${esc(user.fullName)}</h2>
      <p class="lead">This interactive dossier translates your <strong>Genius Test (${esc(ageTrackLabel)})</strong> performance into practical insights for your context as a <strong>${esc(user.situationLabel)}</strong>.</p>
      <div class="card">
        <h3>How to Interpret Non-Clinical Educational Scores</h3>
        <p>GeniusPie measures deterministic accuracy: <code>(Correct Answers / Total Evaluated Items) × 100</code>. We never fabricate clinical IQ norms or psychological diagnoses. Scores benchmark your current problem-solving precision so you can track measurable growth over time.</p>
      </div>
      <div class="tier-grid">
        <div class="tier-card"><span class="pill">90%–100%</span><h4>Exceptional</h4><p class="muted">Superior analytical precision and multi-constraint mastery.</p></div>
        <div class="tier-card"><span class="pill">75%–89%</span><h4>Advanced</h4><p class="muted">Strong deductive reliability and structured reasoning.</p></div>
        <div class="tier-card"><span class="pill">50%–74%</span><h4>Proficient</h4><p class="muted">Solid baseline grasp with clear pacing upside.</p></div>
        <div class="tier-card"><span class="pill">0%–49%</span><h4>Developing</h4><p class="muted">Foundational stage; ideal for targeted 15-min drills.</p></div>
      </div>
      <div class="cover-actions">
        <a class="cta-pill" href="#page-3">Continue to Master Table of Contents →</a>
      </div>`
    )
  );

  pages.push(
    wrapPage(
      3,
      'Part I',
      'Master Table of Contents',
      report,
      `
      <h2>Master Interactive Index</h2>
      <p class="muted">Click any part or cognitive dimension below to jump directly to that section.</p>
      <div class="toc-list">
        ${report.tableOfContents
          .map(
            (s) => `
          <a class="toc-row link-row" href="#page-${s.startPage}">
            <div>
              <span class="pill">${esc(s.chapter)}</span>
              <strong>${esc(s.title)}</strong>
              <p class="muted">${esc(s.summary)}</p>
            </div>
            <span class="page-range">pp. ${s.startPage}–${s.endPage} →</span>
          </a>`
          )
          .join('')}
      </div>
      <div class="card soft">
        <h4>Quick-Jump Cognitive Deep-Dives</h4>
        <div class="quick-links">
          ${coreDimensions
            .map(
              (cd) =>
                `<a class="cta-pill outline" href="#page-${cd.startPage}">${esc(cd.label)} (p.${cd.startPage})</a>`
            )
            .join(' ')}
        </div>
      </div>`
    )
  );

  // =========================================================================
  // PART II — EXECUTIVE DIAGNOSTIC DASHBOARD (Pages 4–10)
  // =========================================================================
  pages.push(
    wrapPage(
      4,
      'Part II',
      'Executive Diagnostic Dashboard',
      report,
      `
      <h2>Executive Diagnostic Dashboard</h2>
      <div class="hero-grid">
        <div>${renderAccuracyRadialGaugeSvg(assessment.overallPercentage, assessment.overallTier)}</div>
        <div>
          <div class="pill">VERIFIED DETERMINISTIC RESULT</div>
          <h3>Overall Accuracy: ${assessment.overallPercentage}% (${esc(assessment.overallTier)})</h3>
          <p>You answered <strong>${assessment.correctCount}</strong> of <strong>${assessment.totalQuestions}</strong> evaluated items accurately across <strong>${assessment.dimensionBreakdown.length}</strong> evaluated dimensions.</p>
          <div class="quick-links">
            <a class="cta-pill" href="#page-5">Dimension Matrix →</a>
            <a class="cta-pill outline" href="#page-6">Radar &amp; Donut →</a>
            <a class="cta-pill outline" href="#page-55">90-Day Workbook →</a>
          </div>
        </div>
      </div>
      <div class="card">
        <h3>Multi-Dimension Comparison</h3>
        ${renderMultiDimensionBarChartSvg(assessment.dimensionBreakdown)}
      </div>`
    )
  );

  pages.push(
    wrapPage(
      5,
      'Part II',
      'Dimension Performance Matrix',
      report,
      `
      <h2>Dimension Performance Matrix</h2>
      <p class="muted">Click any dimension link to jump straight to its 7-page deep-dive chapter.</p>
      <table class="data-table">
        <thead>
          <tr><th>Cognitive Dimension</th><th>Accuracy</th><th>Proficiency Tier</th><th>Visual Bar</th><th>Deep-Dive</th></tr>
        </thead>
        <tbody>
          ${coreDimensions
            .map((cd) => {
              const st = resolveDimStats(cd.matchKey, cd.key);
              return `
              <tr>
                <td><strong>${esc(cd.label)}</strong></td>
                <td><strong>${st.percentage}%</strong></td>
                <td><span class="tag">${esc(st.proficiencyTier)}</span></td>
                <td><div class="mini-bar"><div class="mini-fill" style="width:${st.percentage}%"></div></div></td>
                <td><a class="inline-link" href="#page-${cd.startPage}">p.${cd.startPage} →</a></td>
              </tr>`;
            })
            .join('')}
        </tbody>
      </table>`
    )
  );

  pages.push(
    wrapPage(
      6,
      'Part II',
      'Cognitive Radar & Response Donut',
      report,
      `
      <h2>Cognitive Balance &amp; Response Profile</h2>
      <div class="two-col">
        <div class="card">
          <h3>4-Axis Cognitive Radar</h3>
          ${renderCognitiveRadarChartSvg(radarAxes)}
        </div>
        <div class="card">
          <h3>Response Distribution</h3>
          ${renderResponseDonutAndBarSvg(
            assessment.correctCount,
            assessment.incorrectCount,
            assessment.unansweredCount
          )}
          <div class="stat-mini-grid">
            <div><span>Attempted</span><strong>${assessment.attemptedCount}/${assessment.totalQuestions}</strong></div>
            <div><span>Correct</span><strong>${assessment.correctCount}</strong></div>
            <div><span>Unanswered</span><strong>${assessment.unansweredCount}</strong></div>
          </div>
        </div>
      </div>`
    )
  );

  const part2Extras = [
    {
      title: 'Top Strengths Snapshot',
      html: `<h2>Top Measured Strengths</h2><div class="card"><ul>${assessment.topStrengths.map((s) => `<li><strong>${esc(s)}</strong></li>`).join('')}</ul></div><div class="card soft"><p>Your strongest dimensions represent reliable cognitive anchors when solving unfamiliar or multi-constraint problems.</p></div>`
    },
    {
      title: 'Primary Growth Opportunities',
      html: `<h2>Primary Growth Opportunities</h2><div class="card"><ul>${assessment.growthAreas.map((g) => `<li><strong>${esc(g)}</strong></li>`).join('')}</ul></div><div class="card soft"><p>Targeted 15-minute deliberate practice in these areas typically yields the fastest overall accuracy gains.</p></div>`
    },
    {
      title: 'Pacing & Attempt Discipline',
      html: `<h2>Pacing &amp; Attempt Analysis</h2><div class="stat-grid">
        <div class="stat-card"><span class="stat-lbl">Total Items</span><strong>${assessment.totalQuestions}</strong></div>
        <div class="stat-card"><span class="stat-lbl">Attempted</span><strong>${assessment.attemptedCount}</strong></div>
        <div class="stat-card green"><span class="stat-lbl">Correct</span><strong>${assessment.correctCount}</strong></div>
        <div class="stat-card red"><span class="stat-lbl">Incorrect</span><strong>${assessment.incorrectCount}</strong></div>
        <div class="stat-card"><span class="stat-lbl">Unanswered</span><strong>${assessment.unansweredCount}</strong></div>
      </div><div class="card"><p>Attempt Rate: <strong>${assessment.totalQuestions > 0 ? Math.round((assessment.attemptedCount / assessment.totalQuestions) * 100) : 0}%</strong> • Accuracy on Attempted: <strong>${assessment.attemptedCount > 0 ? Math.round((assessment.correctCount / assessment.attemptedCount) * 100) : 0}%</strong></p></div>`
    },
    {
      title: 'Cross-Dimension Balance Summary',
      html: `<h2>Cross-Dimension Balance Summary</h2><div class="card"><p>Your cognitive profile spans ${radarAxes.map((a) => `<strong>${esc(a.label)} (${a.percentage}%)</strong>`).join(', ')}.</p><p>Proceed to <a class="inline-link" href="#page-11">Part III: Cognitive Dimension Deep-Dives (pp. 11–38) →</a></p></div>`
    }
  ];

  part2Extras.forEach((p, idx) => {
    pages.push(wrapPage(7 + idx, 'Part II', p.title, report, p.html));
  });

  // =========================================================================
  // PART III — COGNITIVE DIMENSION DEEP-DIVES (Pages 11–38 — 7 Pages × 4)
  // =========================================================================
  let cursor = 11;
  for (const dim of coreDimensions) {
    const st = resolveDimStats(dim.matchKey, dim.key);
    const dimPages = [
      {
        title: `${dim.label} — Cover & Score`,
        html: `<div class="hero-grid"><div>${renderAccuracyRadialGaugeSvg(st.percentage, st.proficiencyTier)}</div><div><span class="pill">DIMENSION DEEP-DIVE</span><h2>${esc(dim.label)}</h2><p>${esc(st.insightSummary)}</p><p class="muted">Evaluated: ${st.total} • Correct: ${st.correct} • Unanswered: ${st.unanswered}</p></div></div>`
      },
      {
        title: `${dim.label} — Performance vs Tier`,
        html: `<h2>Performance vs. Tier Benchmarks</h2><div class="card">${renderMultiDimensionBarChartSvg([st])}</div><div class="card soft"><p>Next Target Milestone: <strong>${Math.min(100, st.percentage + 15)}%</strong></p></div>`
      },
      {
        title: `${dim.label} — Tier Interpretation`,
        html: `<h2>Tier-Matched Interpretation (${esc(st.proficiencyTier)})</h2><div class="card"><p>${esc(st.insightSummary)}</p><p>At the <strong>${esc(st.proficiencyTier)}</strong> tier (${st.percentage}%), focus on consistent constraint checking and calm pacing.</p></div>`
      },
      {
        title: `${dim.label} — Real-World Application`,
        html: `<h2>Real-World &amp; Workplace Application</h2><div class="card"><h3>Where ${esc(dim.label)} Matters</h3><p>${esc(dim.workplace)}</p></div><div class="card soft"><h4>Relevance for ${esc(user.situationLabel)}</h4><p>Stronger ${esc(dim.label.toLowerCase())} reduces costly rework and sharpens daily decision quality.</p></div>`
      },
      {
        title: `${dim.label} — Common Blind Spots`,
        html: `<h2>Common Blind Spots &amp; Error Traps</h2><div class="card"><h3>Primary Pitfall</h3><p>${esc(dim.blindSpot)}</p></div><div class="card soft"><h4>Verification Rule</h4><p>Always re-read the final question clause before committing your answer.</p></div>`
      },
      {
        title: `${dim.label} — 5 Guided Practice Drills`,
        html: `<h2>5 Guided Practice Drills</h2><div class="checklist-box">${dim.drills.map((d) => renderCheckItem(d)).join('')}</div><div class="cover-actions"><a class="cta-pill outline" href="/genius-test">Practice in GeniusPie App →</a></div>`
      },
      {
        title: `${dim.label} — Reflection Notes`,
        html: `<h2>${esc(dim.label)} — Reflection Worksheet</h2><div class="card"><p>1. Where did you feel most confident in ${esc(dim.label.toLowerCase())}?</p><div class="write-line"></div><p>2. Which single drill above will you complete this week?</p><div class="write-line"></div></div>`
      }
    ];

    for (const dp of dimPages) {
      pages.push(wrapPage(cursor++, 'Part III', dp.title, report, dp.html));
    }
  }

  // =========================================================================
  // PART IV — CROSS-DIMENSION SYNERGY & LEARNING STYLE (Pages 39–46)
  // =========================================================================
  const top1 = assessment.topStrengths[0] || fmtDim(coreDimensions[0]!.key);
  const top2 = assessment.topStrengths[1] || fmtDim(coreDimensions[1]!.key);
  const growth1 = assessment.growthAreas[0] || fmtDim(coreDimensions[3]!.key);

  const part4Pages = [
    {
      title: 'Cognitive Synergy Map',
      html: `<h2>Cross-Dimension Synergy Map</h2><p class="muted">How your top two strengths reinforce your primary growth lever.</p><div class="card">${renderSynergyDiagramSvg(top1, top2, growth1)}</div>`
    },
    {
      title: 'Anchor + Lever Strategy',
      html: `<h2>Pairing Your Anchor with Your Growth Lever</h2><div class="card"><p>Use <strong>${esc(top1)}</strong> to structure problems first, then apply deliberate verification to elevate <strong>${esc(growth1)}</strong>.</p></div>`
    },
    {
      title: 'Problem-Solving Playbook (Step 1–2)',
      html: `<h2>Structured Problem-Solving Playbook</h2><div class="card"><ul><li><strong>1. Deconstruct:</strong> Write down constraints before looking at options.</li><li><strong>2. Pattern Match:</strong> Check sequences, rotations, or rules systematically.</li></ul></div>`
    },
    {
      title: 'Problem-Solving Playbook (Step 3–4)',
      html: `<h2>Verification &amp; Pacing Playbook</h2><div class="card"><ul><li><strong>3. Eliminate:</strong> Rule out two clearly inconsistent options.</li><li><strong>4. Verify:</strong> Confirm the chosen option satisfies every stated condition.</li></ul></div>`
    },
    {
      title: 'Age & Situation Learning Style',
      html: `<h2>Learning Style for ${esc(user.situationLabel)}</h2><div class="card"><p>Calibrated for <strong>${esc(ageTrackLabel)}</strong> in <strong>${esc(user.preferredLanguage)}</strong>: combine visual scratch diagrams with short 15-minute active recall blocks.</p></div>`
    },
    {
      title: 'Communication & Collaboration Style',
      html: `<h2>Communication &amp; Collaboration Style</h2><div class="card"><p>Lead team discussions with clear criteria and concise visual summaries so both analytical and big-picture peers align quickly.</p></div>`
    },
    {
      title: 'Focus & Cognitive Energy Management',
      html: `<h2>Focus &amp; Cognitive Energy Hygiene</h2><div class="card"><p>Schedule high-concentration reasoning tasks during your peak 90-minute morning or early-afternoon energy window.</p></div>`
    },
    {
      title: 'Part IV Synthesis Checklist',
      html: `<h2>Learning Style Action Checklist</h2><div class="checklist-box">${renderCheckItem('Identify your peak 90-minute focus window')}${renderCheckItem('Adopt structured scratch-pad notation for multi-rule problems')}${renderCheckItem('Review error patterns once per week')}</div>`
    }
  ];

  part4Pages.forEach((p, idx) => {
    pages.push(wrapPage(39 + idx, 'Part IV', p.title, report, p.html));
  });

  // =========================================================================
  // PART V — GOAL-ALIGNED EXPLORATION ROADMAP (Pages 47–54)
  // =========================================================================
  const part5Pages = [
    {
      title: 'Goals & Situation Alignment',
      html: `<h2>Goal-Aligned Exploration Roadmap</h2><div class="card soft"><p><strong>Candidate Context:</strong> ${esc(user.situationLabel)} ${user.institutionOrOrg ? `• ${esc(user.institutionOrOrg)}` : ''} ${user.programOrRole ? `• ${esc(user.programOrRole)}` : ''}</p><div>${goalsList.map((g) => `<span class="tag">${esc(g)}</span>`).join(' ')}</div></div>`
    },
    ...report.careerPathways.map((cp) => ({
      title: `Exploratory Domain — ${cp.domain}`,
      html: `<h2>${esc(cp.domain)}</h2><div class="pill">${esc(cp.fitLabel)}</div><div class="card"><p>${esc(cp.rationale)}</p><h4>Sample Exploratory Roles</h4><div>${cp.sampleRoles.map((r) => `<span class="tag">${esc(r)}</span>`).join(' ')}</div><h4>Key Cognitive Dimensions</h4><div>${cp.keyDimensions.map((k) => `<span class="tag">${esc(k)}</span>`).join(' ')}</div></div>`
    })),
    {
      title: 'Skill Cluster 1: Analytical & Systems Thinking',
      html: `<h2>Skill Cluster: Analytical &amp; Systems Thinking</h2><div class="card"><p>Develop fluency in structured decomposition, root-cause trees, and quantitative sanity checks.</p></div>`
    },
    {
      title: 'Skill Cluster 2: Spatial & Creative Synthesis',
      html: `<h2>Skill Cluster: Spatial &amp; Creative Synthesis</h2><div class="card"><p>Practice translating abstract specifications into clear diagrams, prototypes, and mental models.</p></div>`
    },
    {
      title: 'Role Archetype Matrix',
      html: `<h2>Role Archetype Matrix</h2><div class="card"><ul><li><strong>Analytical Builder:</strong> Turns messy inputs into structured models.</li><li><strong>Strategic Synthesizer:</strong> Connects cross-functional patterns into clear plans.</li><li><strong>Creative Problem Solver:</strong> Designs novel visual or technical solutions.</li></ul></div>`
    },
    {
      title: 'Exploration Commitments',
      html: `<h2>Next-Step Exploration Checklist</h2><div class="checklist-box">${renderCheckItem('Select 1 exploratory domain to research this month')}${renderCheckItem('Interview or shadow 1 practitioner in that role archetype')}${renderCheckItem('Connect one daily strength to an active project')}</div><div class="cover-actions"><a class="cta-pill outline" href="/dashboard">Return to GeniusPie Dashboard →</a></div>`
    }
  ];

  part5Pages.forEach((p, idx) => {
    pages.push(wrapPage(47 + idx, 'Part V', p.title, report, p.html));
  });

  // =========================================================================
  // PART VI — INTERACTIVE 90-DAY ACTION WORKBOOK (Pages 55–62)
  // =========================================================================
  const part6Pages = [
    {
      title: '90-Day Roadmap Overview',
      html: `<h2>Interactive 90-Day Action Workbook</h2><div class="card">${renderTimeline12WeekSvg()}</div><div class="card soft"><p>Follow the 12-week checklist below to build measurable gains before your 90-day retake benchmark.</p></div>`
    },
    {
      title: 'Weeks 1–4 Checklist (Foundation)',
      html: `<h2>Weeks 1–4: Foundation &amp; Rule Calibration</h2><table class="data-table"><thead><tr><th>Done</th><th>Target Growth Activity</th><th>App Route</th><th>Reflection Note</th></tr></thead><tbody>
        <tr><td><input type="checkbox" class="chk-box"/></td><td>Week 1: 5 logic deduction puzzles/day</td><td><a class="inline-link" href="/genius-test">/genius-test</a></td><td><div class="mini-line"></div></td></tr>
        <tr><td><input type="checkbox" class="chk-box"/></td><td>Week 2: Error-pattern audit log</td><td><a class="inline-link" href="/dashboard">/dashboard</a></td><td><div class="mini-line"></div></td></tr>
        <tr><td><input type="checkbox" class="chk-box"/></td><td>Week 3: 3×3 visual matrix drills</td><td><a class="inline-link" href="/genius-test">/genius-test</a></td><td><div class="mini-line"></div></td></tr>
        <tr><td><input type="checkbox" class="chk-box"/></td><td>Week 4: Foundation checkpoint</td><td><a class="inline-link" href="/dashboard">/dashboard</a></td><td><div class="mini-line"></div></td></tr>
      </tbody></table>`
    },
    {
      title: 'Weeks 5–8 Checklist (Expansion)',
      html: `<h2>Weeks 5–8: Speed &amp; Cross-Domain Transfer</h2><table class="data-table"><thead><tr><th>Done</th><th>Target Growth Activity</th><th>App Route</th><th>Reflection Note</th></tr></thead><tbody>
        <tr><td><input type="checkbox" class="chk-box"/></td><td>Week 5: Reverse-sequence memory sprints</td><td><a class="inline-link" href="/genius-test">/genius-test</a></td><td><div class="mini-line"></div></td></tr>
        <tr><td><input type="checkbox" class="chk-box"/></td><td>Week 6: Quantitative ratio &amp; rate drills</td><td><a class="inline-link" href="/genius-test">/genius-test</a></td><td><div class="mini-line"></div></td></tr>
        <tr><td><input type="checkbox" class="chk-box"/></td><td>Week 7: Timed 20-min mixed sprint</td><td><a class="inline-link" href="/genius-test">/genius-test</a></td><td><div class="mini-line"></div></td></tr>
        <tr><td><input type="checkbox" class="chk-box"/></td><td>Week 8: Mid-point review &amp; pacing check</td><td><a class="inline-link" href="/dashboard">/dashboard</a></td><td><div class="mini-line"></div></td></tr>
      </tbody></table>`
    },
    {
      title: 'Weeks 9–12 Checklist (Consolidation)',
      html: `<h2>Weeks 9–12: Consolidation &amp; Retake</h2><table class="data-table"><thead><tr><th>Done</th><th>Target Growth Activity</th><th>App Route</th><th>Reflection Note</th></tr></thead><tbody>
        <tr><td><input type="checkbox" class="chk-box"/></td><td>Week 9: Verbal bridge &amp; claim boundaries</td><td><a class="inline-link" href="/genius-test">/genius-test</a></td><td><div class="mini-line"></div></td></tr>
        <tr><td><input type="checkbox" class="chk-box"/></td><td>Week 10: Full mixed-domain simulation</td><td><a class="inline-link" href="/genius-test">/genius-test</a></td><td><div class="mini-line"></div></td></tr>
        <tr><td><input type="checkbox" class="chk-box"/></td><td>Week 11: Blind-spot polish</td><td><a class="inline-link" href="/dashboard">/dashboard</a></td><td><div class="mini-line"></div></td></tr>
        <tr><td><input type="checkbox" class="chk-box"/></td><td>Week 12: Official 90-day Genius Test retake</td><td><a class="inline-link" href="/genius-test">/genius-test</a></td><td><div class="mini-line"></div></td></tr>
      </tbody></table>`
    },
    {
      title: 'Weekly Habit Tracker Grid',
      html: `<h2>12-Week Consistency Habit Grid</h2><div class="card">${report.weeklyHabits.map((h) => `<p><strong>${esc(h.weekRange)} — ${esc(h.habitTitle)}</strong></p>${h.actionItems.map((a) => renderCheckItem(a)).join('')}`).join('')}</div>`
    },
    {
      title: 'Milestone Sign-Offs (30 / 60 / 90)',
      html: `<h2>Milestone Sign-Offs</h2><div class="card">${renderCheckItem('Day 30 Milestone Completed', 'Foundation habit established (4×/week)')}<div class="write-line"></div>${renderCheckItem('Day 60 Milestone Completed', 'Timed sprint pacing stabilized')}<div class="write-line"></div>${renderCheckItem('Day 90 Milestone Completed', 'Retake completed & compared against baseline')}<div class="write-line"></div></div>`
    },
    {
      title: 'Self / Parent / Mentor Coaching Guide',
      html: `<h2>Self, Parent &amp; Mentor Coaching Guide</h2><div class="card"><ul><li><strong>Celebrate process over single scores:</strong> Praise consistent 15-minute habits and careful error audits.</li><li><strong>Ask open diagnostic questions:</strong> "Which rule was hardest to spot?" rather than "Why did you miss that?"</li><li><strong>Protect calm test conditions:</strong> Quiet space, scratch paper, zero multitasking.</li></ul></div>`
    },
    {
      title: 'Personal Commitment Pledge',
      html: `<h2>Personal 90-Day Commitment</h2><div class="card soft"><p>I commit to practicing deliberate, calm problem solving over the next 90 days and benchmarking my growth on GeniusPie.</p><p><strong>Candidate:</strong> ${esc(user.fullName)} &nbsp;&nbsp; <strong>Baseline Score:</strong> ${assessment.overallPercentage}%</p><div class="write-line"></div></div>`
    }
  ];

  part6Pages.forEach((p, idx) => {
    pages.push(wrapPage(55 + idx, 'Part VI', p.title, report, p.html));
  });

  // =========================================================================
  // PART VII — METHODOLOGY, QUESTION-TYPE LOG & DISCLAIMERS (Pages 63–65)
  // =========================================================================
  const qStats = report.questionTypeBreakdown || [];
  pages.push(
    wrapPage(
      63,
      'Part VII',
      'Question-Type Performance Log',
      report,
      `
      <h2>Question-Type Performance Breakdown</h2>
      <p class="muted">Accuracy grouped by interaction format evaluated in your session.</p>
      <div class="card">${renderQuestionTypeChartSvg(qStats)}</div>
      ${
        qStats.length > 0
          ? `<table class="data-table"><thead><tr><th>Question Format</th><th>Total</th><th>Attempted</th><th>Correct</th><th>Accuracy</th></tr></thead><tbody>${qStats.map((s) => `<tr><td><strong>${esc(s.label)}</strong></td><td>${s.total}</td><td>${s.attempted}</td><td>${s.correct}</td><td>${s.percentage}%</td></tr>`).join('')}</tbody></table>`
          : `<div class="card soft"><p>Summary totals: ${assessment.totalQuestions} evaluated items • ${assessment.attemptedCount} attempted • ${assessment.correctCount} correct.</p></div>`
      }`
    )
  );

  pages.push(
    wrapPage(
      64,
      'Part VII',
      'Assessment Scope & Methodology',
      report,
      `
      <h2>Assessment Scope &amp; Non-Clinical Methodology</h2>
      <div class="card">
        <ul>
          <li><strong>Blueprint:</strong> <code>genius_test_v1</code> (${esc(ageTrackLabel)})</li>
          <li><strong>Deterministic Scoring:</strong> Exact server-side comparison against verified answer keys.</li>
          <li><strong>Zero Clinical Claims:</strong> Proficiency tiers (Developing, Proficient, Advanced, Exceptional) describe observed item accuracy, not clinical IQ or psychological diagnoses.</li>
        </ul>
      </div>`
    )
  );

  pages.push(
    wrapPage(
      65,
      'Part VII',
      'Ethical Governance & Privacy Disclaimers',
      report,
      `
      <h2>Ethical Governance &amp; Data Privacy</h2>
      <div class="card">
        <p>Your personal profile, pre-test intake, and assessment results are stored securely and never sold to third parties. Institutional sharing occurs only with your explicit opt-in consent.</p>
        <p><strong>Report ID:</strong> ${esc(report.reportId)} • <strong>Generated:</strong> ${esc(generatedDate)}</p>
      </div>
      <div class="cover-actions">
        <a class="cta-pill" href="#page-3">↑ Back to Master Table of Contents</a>
        <a class="cta-pill outline" href="/genius-test">Retake / Practice in App →</a>
      </div>`
    )
  );

  const autoPrintScript = options?.autoPrint
    ? '<script>window.addEventListener("load", function(){ setTimeout(function(){ window.print(); }, 350); });</script>'
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GeniusPie 65-Page Interactive Diagnostic Report — ${escapeHtmlSafe(user.fullName)}</title>
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    html { scroll-behavior: smooth; }
    body {
      margin: 0; padding: 24px; background: #F1F5F9; color: #1E1B4B;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.55;
    }
    .print-toolbar {
      max-width: 820px; margin: 0 auto 20px; background: #FFFFFF;
      border: 1px solid #EDE9FE; border-radius: 14px; padding: 12px 18px;
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      position: sticky; top: 12px; z-index: 20; box-shadow: 0 6px 20px rgba(30,27,75,0.08);
    }
    .print-btn {
      background: #6D28D9; color: #FFFFFF; border: none; border-radius: 10px;
      padding: 9px 16px; font-weight: 700; font-size: 13px; cursor: pointer;
    }
    .report-page {
      width: 210mm; min-height: 277mm; max-width: 100%; margin: 0 auto 24px;
      background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 16px;
      padding: 26px 32px; display: flex; flex-direction: column; justify-content: space-between;
      page-break-after: always; break-after: page;
    }
    .page-header {
      display: flex; justify-content: space-between; align-items: center;
      padding-bottom: 10px; border-bottom: 1px solid #EDE9FE; margin-bottom: 18px;
    }
    .brand-mark { display: flex; align-items: center; gap: 8px; font-weight: 800; font-size: 13.5px; color: #1E1B4B; }
    .brand-dot {
      width: 24px; height: 24px; border-radius: 6px; background: #6D28D9; color: #FFFFFF;
      display: inline-flex; align-items: center; justify-content: center; font-size: 12px;
    }
    .chapter-pill {
      font-size: 10.5px; font-weight: 700; color: #5B21B6;
      background: #F5F3FF; border: 1px solid #EDE9FE; padding: 4px 10px; border-radius: 999px;
    }
    .page-body { flex: 1; }
    .page-footer {
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      padding-top: 10px; border-top: 1px solid #E5E7EB; font-size: 10.5px; color: #64748B; margin-top: 18px;
    }
    .footer-nav { display: flex; gap: 12px; }
    .footer-nav a, .inline-link { color: #6D28D9; font-weight: 700; text-decoration: none; }
    .footer-nav a:hover, .inline-link:hover { text-decoration: underline; }
    h1, h2, h3, h4 { color: #1E1B4B; margin-top: 0; }
    h2 { font-size: 21px; font-weight: 800; margin-bottom: 10px; }
    .lead { font-size: 14.5px; color: #334155; }
    .muted { color: #475569; font-size: 12.5px; }
    .pill {
      display: inline-block; font-size: 10px; font-weight: 800; letter-spacing: 0.05em;
      color: #5B21B6; background: #F5F3FF; border: 1px solid #DDD6FE;
      padding: 3px 10px; border-radius: 999px; margin-bottom: 8px;
    }
    .tag {
      display: inline-block; font-size: 11px; font-weight: 600; color: #4C1D95;
      background: #F5F3FF; border: 1px solid #EDE9FE; padding: 3px 9px; border-radius: 8px; margin: 2px 4px 2px 0;
    }
    .cover-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .cover-title { font-size: 34px; line-height: 1.15; font-weight: 900; color: #1E1B4B; margin: 10px 0; }
    .cover-meta {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px;
      margin: 20px 0; padding: 16px; border-radius: 14px; background: #F5F3FF; border: 1px solid #EDE9FE;
    }
    .meta-lbl { display: block; font-size: 9.5px; text-transform: uppercase; color: #6D28D9; font-weight: 700; }
    .cover-actions, .quick-links { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 14px; }
    .cta-pill {
      display: inline-block; padding: 8px 14px; border-radius: 999px;
      background: #6D28D9; color: #FFFFFF; font-size: 11.5px; font-weight: 700; text-decoration: none;
    }
    .cta-pill.outline { background: #FFFFFF; color: #5B21B6; border: 1px solid #DDD6FE; }
    .card {
      background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 14px; padding: 16px; margin-bottom: 14px;
    }
    .card.soft { background: #F5F3FF; border-color: #EDE9FE; }
    .hero-grid {
      display: flex; align-items: center; gap: 20px; padding: 16px;
      border: 1px solid #EDE9FE; border-radius: 16px; background: #F5F3FF; margin-bottom: 14px;
    }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    .tier-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-top: 14px; }
    .tier-card { border: 1px solid #E5E7EB; border-radius: 12px; padding: 12px; background: #F8FAFC; }
    .stat-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 10px; margin: 14px 0; }
    .stat-card { border: 1px solid #E5E7EB; border-radius: 12px; padding: 10px; text-align: center; background: #F8FAFC; }
    .stat-card.green { background: #ECFDF5; border-color: #A7F3D0; }
    .stat-card.red { background: #FEF2F2; border-color: #FECACA; }
    .stat-lbl { display: block; font-size: 9.5px; text-transform: uppercase; color: #475569; font-weight: 700; }
    .stat-card strong { font-size: 19px; color: #1E1B4B; }
    .stat-mini-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; margin-top: 10px; text-align: center; font-size: 11px; }
    .stat-mini-grid span { display: block; color: #64748B; }
    .toc-list { display: flex; flex-direction: column; gap: 8px; }
    .toc-row {
      display: flex; justify-content: space-between; align-items: flex-start; gap: 14px;
      padding: 10px 14px; border: 1px solid #E5E7EB; border-radius: 12px; text-decoration: none; color: inherit;
    }
    .link-row:hover { border-color: #8B5CF6; background: #FAF5FF; }
    .page-range { font-size: 11.5px; font-weight: 800; color: #6D28D9; white-space: nowrap; }
    .data-table { width: 100%; border-collapse: collapse; font-size: 11.5px; }
    .data-table th, .data-table td { border-bottom: 1px solid #E5E7EB; padding: 9px 8px; text-align: left; }
    .data-table th { color: #5B21B6; font-size: 10.5px; text-transform: uppercase; background: #F5F3FF; }
    .mini-bar { width: 90px; height: 8px; border-radius: 999px; background: #EDE9FE; overflow: hidden; }
    .mini-fill { height: 100%; background: #6D28D9; border-radius: 999px; }
    .checklist-box { display: flex; flex-direction: column; gap: 10px; }
    .chk-row {
      display: flex; align-items: flex-start; gap: 10px; padding: 11px 14px;
      border: 1px solid #E5E7EB; border-radius: 12px; background: #F8FAFC; font-size: 12.5px; cursor: pointer;
    }
    .chk-box { width: 16px; height: 16px; accent-color: #6D28D9; margin-top: 2px; cursor: pointer; }
    .chk-detail { display: block; font-size: 11px; color: #64748B; }
    .write-line { height: 38px; border-bottom: 1px dashed #CBD5E1; margin-bottom: 14px; }
    .mini-line { height: 18px; border-bottom: 1px dashed #CBD5E1; min-width: 90px; }
    @media print {
      body { background: #FFFFFF; padding: 0; }
      .print-toolbar { display: none !important; }
      .report-page { border: none; border-radius: 0; margin: 0; width: auto; min-height: 260mm; }
      @page { size: A4; margin: 12mm; }
    }
  </style>
</head>
<body>
  <div class="print-toolbar">
    <div>
      <strong>GeniusPie 65-Page Interactive Diagnostic Report</strong>
      <span class="muted"> • ${esc(user.fullName)}</span>
    </div>
    <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
  </div>
  ${pages.join('\n')}
  ${autoPrintScript}
</body>
</html>`;
}

function escapeHtmlSafe(raw: string): string {
  return esc(raw);
}
