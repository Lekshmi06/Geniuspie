import type { CareerQuizReportDTO, DimensionResultDetail } from '@geniuspie/shared';
import {
  renderCognitiveRadarChartSvg,
  renderMultiDimensionBarChartSvg
} from '../reports/report-charts';

function esc(raw: string | number | undefined | null): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toTraitTier(score: number): DimensionResultDetail['proficiencyTier'] {
  if (score >= 90) return 'Exceptional';
  if (score >= 75) return 'Advanced';
  if (score >= 50) return 'Proficient';
  return 'Developing';
}

export function buildCareerQuizReportHtml(
  report: CareerQuizReportDTO,
  options?: { candidateName?: string; autoPrint?: boolean }
): string {
  const candidateName = options?.candidateName || 'Candidate';
  const generatedDate = new Date(report.createdAt).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });

  const barDimensions: DimensionResultDetail[] = report.traits.map((t) => ({
    dimension: t.trait,
    total: 100,
    attempted: 100,
    correct: t.score,
    incorrect: 100 - t.score,
    unanswered: 0,
    percentage: t.score,
    proficiencyTier: toTraitTier(t.score),
    insightSummary: ''
  }));

  const barChartSvg = renderMultiDimensionBarChartSvg(barDimensions);
  const radarChartSvg = renderCognitiveRadarChartSvg(
    report.traits.map((t) => ({ label: t.trait, percentage: t.score }))
  );

  const pathsHtml = report.topPaths
    .map(
      (p, idx) => `
      <div class="path-card">
        <div class="path-top">
          <span class="badge fit">${p.fitScore}% Fit</span>
          <span class="badge gap">Skill Gap: ${p.skillGapScore}%</span>
        </div>
        <h3>${idx + 1}. ${esc(p.title)}</h3>
        <p class="muted">${esc(p.summary)}</p>
        <div class="meta-box">
          <div><span>Domestic Starting</span><strong>${esc(p.salaryDomestic)}</strong></div>
          <div><span>Abroad Starting</span><strong>${esc(p.salaryAbroad)}</strong></div>
          <div><span>Degree Pathway</span><strong>${esc(p.degreePathway)}</strong></div>
        </div>
      </div>`
    )
    .join('');

  const autoPrintScript = options?.autoPrint
    ? '<script>window.addEventListener("load", function(){ setTimeout(function(){ window.print(); }, 350); });</script>'
    : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>GeniusPie 6-Trait Career Quiz Report — ${esc(candidateName)}</title>
  <style>
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body {
      margin: 0; padding: 24px; background: #F1F5F9; color: #1E1B4B;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      line-height: 1.5;
    }
    .print-toolbar {
      max-width: 820px; margin: 0 auto 18px; background: #FFFFFF;
      border: 1px solid #EDE9FE; border-radius: 14px; padding: 12px 18px;
      display: flex; justify-content: space-between; align-items: center; gap: 12px;
      position: sticky; top: 12px; z-index: 20; box-shadow: 0 6px 20px rgba(30,27,75,0.08);
    }
    .print-btn {
      background: #6D28D9; color: #FFFFFF; border: none; border-radius: 10px;
      padding: 9px 16px; font-weight: 700; font-size: 13px; cursor: pointer;
    }
    .report-page {
      width: 210mm; min-height: 277mm; max-width: 100%; margin: 0 auto 20px;
      background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 16px;
      padding: 26px 30px; display: flex; flex-direction: column; gap: 16px;
    }
    .header {
      display: flex; justify-content: space-between; align-items: center;
      border-bottom: 1px solid #EDE9FE; padding-bottom: 12px;
    }
    .pill {
      display: inline-block; font-size: 10px; font-weight: 800; letter-spacing: 0.04em;
      color: #5B21B6; background: #F5F3FF; border: 1px solid #DDD6FE;
      padding: 4px 10px; border-radius: 999px; text-transform: uppercase;
    }
    h1 { font-size: 22px; font-weight: 900; margin: 6px 0 2px; color: #1E1B4B; }
    h2 { font-size: 15px; font-weight: 800; margin: 0 0 10px; color: #1E1B4B; }
    h3 { font-size: 14px; font-weight: 800; margin: 8px 0 4px; color: #1E1B4B; }
    .muted { color: #475569; font-size: 12px; margin: 0; }
    .note-box {
      background: #F5F3FF; border: 1px solid #DDD6FE; border-radius: 12px;
      padding: 10px 14px; font-size: 12px; color: #4C1D95; font-weight: 600;
    }
    .charts-grid { display: grid; grid-template-columns: 1.15fr 0.85fr; gap: 14px; align-items: center; }
    .card {
      background: #FFFFFF; border: 1px solid #E5E7EB; border-radius: 14px; padding: 14px;
    }
    .paths-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
    .path-card {
      border: 1px solid #EDE9FE; border-radius: 14px; padding: 12px; background: #FAF5FF;
      display: flex; flex-direction: column; justify-content: space-between; gap: 8px;
    }
    .path-top { display: flex; justify-content: space-between; gap: 6px; }
    .badge { font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 999px; }
    .badge.fit { background: #ECFDF5; color: #047857; }
    .badge.gap { background: #FFFBEB; color: #B45309; }
    .meta-box {
      background: #FFFFFF; border: 1px solid #EDE9FE; border-radius: 10px;
      padding: 8px; font-size: 10.5px; display: flex; flex-direction: column; gap: 4px;
    }
    .meta-box div { display: flex; justify-content: space-between; gap: 8px; }
    .meta-box span { color: #64748B; }
    .meta-box strong { color: #1E1B4B; text-align: right; }
    .footer {
      margin-top: auto; padding-top: 10px; border-top: 1px solid #E5E7EB;
      display: flex; justify-content: space-between; font-size: 10.5px; color: #64748B;
    }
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
      <strong>GeniusPie 6-Trait Career Quiz Report</strong>
      <span class="muted"> • ${esc(candidateName)}</span>
    </div>
    <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
  </div>

  <section class="report-page">
    <div class="header">
      <div>
        <span class="pill">Career Guidance Analytics</span>
        <h1>6-Trait Aptitude &amp; Career Pathways Report</h1>
        <p class="muted">Candidate: <strong>${esc(candidateName)}</strong> &bull; Generated: ${esc(generatedDate)}</p>
      </div>
      <div style="text-align:right">
        <span class="pill">GeniusPie.com</span>
      </div>
    </div>

    ${
      report.uniformProfileNote
        ? `<div class="note-box">${esc(report.uniformProfileNote)}</div>`
        : ''
    }

    <div class="charts-grid">
      <div class="card">
        <h2>6-Trait Score Breakdown</h2>
        ${barChartSvg}
      </div>
      <div class="card">
        <h2>6-Trait Profile Radar</h2>
        ${radarChartSvg}
      </div>
    </div>

    <div>
      <h2>Top 3 Recommended Career Pathways</h2>
      <div class="paths-grid">
        ${pathsHtml}
      </div>
    </div>

    <div class="footer">
      <span>Report ID: ${esc(report.id)}</span>
      <span>Non-clinical educational &amp; career guidance summary • GeniusPie</span>
    </div>
  </section>
  ${autoPrintScript}
</body>
</html>`;
}
