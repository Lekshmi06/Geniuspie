import type {
  DimensionResultDetail,
  ReportQuestionTypeStat
} from '@geniuspie/shared';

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

export function renderAccuracyRadialGaugeSvg(percentage: number, tier: string): string {
  const r = 54;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, percentage));
  const offset = c - (clamped / 100) * c;
  return `
  <svg width="164" height="164" viewBox="0 0 164 164" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Overall Accuracy Gauge">
    <circle cx="82" cy="82" r="${r}" stroke="#EDE9FE" stroke-width="13" fill="none" />
    <circle cx="82" cy="82" r="${r}" stroke="#6D28D9" stroke-width="13" stroke-linecap="round"
      fill="none" stroke-dasharray="${c.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}"
      transform="rotate(-90 82 82)" />
    <text x="82" y="76" text-anchor="middle" font-size="30" font-weight="900" fill="#1E1B4B">${clamped}%</text>
    <text x="82" y="96" text-anchor="middle" font-size="10" font-weight="800" fill="#6D28D9">${esc(tier.toUpperCase())}</text>
    <text x="82" y="110" text-anchor="middle" font-size="8.5" font-weight="600" fill="#64748B">ACCURACY</text>
  </svg>`;
}

export function renderMultiDimensionBarChartSvg(dims: DimensionResultDetail[]): string {
  const rows = dims.slice(0, 6);
  const barX = 195;
  const barW = 310;
  const height = Math.max(150, rows.length * 46 + 44);

  const marker = (pct: number, label: string) => {
    const x = barX + Math.round((pct / 100) * barW);
    return `
      <line x1="${x}" y1="12" x2="${x}" y2="${height - 26}" stroke="#CBD5E1" stroke-dasharray="3 3" stroke-width="1" />
      <text x="${x}" y="${height - 10}" text-anchor="middle" font-size="8.5" font-weight="700" fill="#64748B">${esc(label)}</text>`;
  };

  const bars = rows
    .map((d, idx) => {
      const y = 20 + idx * 46;
      const pct = Math.max(0, Math.min(100, d.percentage));
      const w = Math.round((pct / 100) * barW);
      return `
      <text x="0" y="${y + 13}" font-size="11" font-weight="700" fill="#1E1B4B">${esc(fmtDim(d.dimension))}</text>
      <rect x="${barX}" y="${y}" width="${barW}" height="18" rx="9" fill="#F5F3FF" stroke="#EDE9FE" stroke-width="1" />
      <rect x="${barX}" y="${y}" width="${w}" height="18" rx="9" fill="#6D28D9" />
      <text x="${barX + barW + 12}" y="${y + 13}" font-size="11" font-weight="800" fill="#5B21B6">${pct}% • ${esc(d.proficiencyTier)}</text>`;
    })
    .join('');

  return `
  <svg width="100%" viewBox="0 0 650 ${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Dimension Comparison Bar Chart">
    ${marker(50, 'Proficient (50%)')}
    ${marker(75, 'Advanced (75%)')}
    ${marker(90, 'Exceptional (90%)')}
    ${bars}
  </svg>`;
}

export function renderCognitiveRadarChartSvg(
  axes: Array<{ label: string; percentage: number }>
): string {
  const cx = 210;
  const cy = 155;
  const maxR = 88;
  const safeAxes =
    axes.length >= 3
      ? axes
      : [
          { label: 'Logical Deduction', percentage: axes[0]?.percentage ?? 50 },
          { label: 'Visual & Spatial', percentage: axes[1]?.percentage ?? 50 },
          { label: 'Quantitative', percentage: axes[2]?.percentage ?? 50 },
          { label: 'Memory & Verbal', percentage: axes[0]?.percentage ?? 50 }
        ];

  const angles = safeAxes.map((_, i) => -Math.PI / 2 + (i * 2 * Math.PI) / safeAxes.length);

  const rings = [25, 50, 75, 100]
    .map((pct) => {
      const r = (pct / 100) * maxR;
      const pts = angles
        .map((a) => `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`)
        .join(' ');
      return `<polygon points="${pts}" fill="none" stroke="#DDD6FE" stroke-width="1" />`;
    })
    .join('');

  const spokes = angles
    .map((a, i) => {
      const x2 = cx + maxR * Math.cos(a);
      const y2 = cy + maxR * Math.sin(a);
      const lx = cx + (maxR + 20) * Math.cos(a);
      const ly = cy + (maxR + 18) * Math.sin(a);
      const cos = Math.cos(a);
      const anchor = Math.abs(cos) < 0.2 ? 'middle' : cos > 0 ? 'start' : 'end';
      return `
      <line x1="${cx}" y1="${cy}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="#CBD5E1" stroke-width="1" />
      <text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" text-anchor="${anchor}" font-size="10" font-weight="700" fill="#1E1B4B">${esc(safeAxes[i]!.label)} (${safeAxes[i]!.percentage}%)</text>`;
    })
    .join('');

  const polyPts = safeAxes
    .map((ax, i) => {
      const r = (Math.max(10, Math.min(100, ax.percentage)) / 100) * maxR;
      const a = angles[i]!;
      return `${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`;
    })
    .join(' ');

  const dots = safeAxes
    .map((ax, i) => {
      const r = (Math.max(10, Math.min(100, ax.percentage)) / 100) * maxR;
      const a = angles[i]!;
      return `<circle cx="${(cx + r * Math.cos(a)).toFixed(1)}" cy="${(cy + r * Math.sin(a)).toFixed(1)}" r="4" fill="#5B21B6" stroke="#FFFFFF" stroke-width="1.5" />`;
    })
    .join('');

  return `
  <svg width="100%" viewBox="0 0 420 310" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cognitive Profile Radar Chart">
    ${rings}
    ${spokes}
    <polygon points="${polyPts}" fill="rgba(109,40,217,0.22)" stroke="#6D28D9" stroke-width="2.5" />
    ${dots}
  </svg>`;
}

export function renderResponseDonutAndBarSvg(
  correct: number,
  incorrect: number,
  unanswered: number
): string {
  const total = Math.max(1, correct + incorrect + unanswered);
  const r = 46;
  const c = 2 * Math.PI * r;
  const cLen = (correct / total) * c;
  const iLen = (incorrect / total) * c;
  const uLen = (unanswered / total) * c;

  return `
  <svg width="100%" viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Response Distribution Donut">
    <g transform="translate(75,75) rotate(-90)">
      <circle r="${r}" cx="0" cy="0" fill="none" stroke="#E2E8F0" stroke-width="18" />
      <circle r="${r}" cx="0" cy="0" fill="none" stroke="#059669" stroke-width="18"
        stroke-dasharray="${cLen.toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="0" />
      <circle r="${r}" cx="0" cy="0" fill="none" stroke="#E11D48" stroke-width="18"
        stroke-dasharray="${iLen.toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${(-cLen).toFixed(1)}" />
      <circle r="${r}" cx="0" cy="0" fill="none" stroke="#94A3B8" stroke-width="18"
        stroke-dasharray="${uLen.toFixed(1)} ${c.toFixed(1)}" stroke-dashoffset="${(-(cLen + iLen)).toFixed(1)}" />
    </g>
    <text x="75" y="72" text-anchor="middle" font-size="18" font-weight="900" fill="#1E1B4B">${total}</text>
    <text x="75" y="88" text-anchor="middle" font-size="9" font-weight="700" fill="#64748B">ITEMS</text>

    <rect x="155" y="34" width="10" height="10" rx="3" fill="#059669" />
    <text x="172" y="43" font-size="11" font-weight="700" fill="#1E1B4B">Correct: ${correct}</text>
    <rect x="155" y="64" width="10" height="10" rx="3" fill="#E11D48" />
    <text x="172" y="73" font-size="11" font-weight="700" fill="#1E1B4B">Incorrect: ${incorrect}</text>
    <rect x="155" y="94" width="10" height="10" rx="3" fill="#94A3B8" />
    <text x="172" y="103" font-size="11" font-weight="700" fill="#1E1B4B">Unanswered: ${unanswered}</text>
  </svg>`;
}

export function renderQuestionTypeChartSvg(stats: ReportQuestionTypeStat[]): string {
  if (!stats.length) {
    return `<svg width="100%" viewBox="0 0 600 70" xmlns="http://www.w3.org/2000/svg"><rect x="0" y="10" width="600" height="44" rx="10" fill="#F5F3FF" stroke="#EDE9FE"/><text x="300" y="37" text-anchor="middle" font-size="12" font-weight="700" fill="#5B21B6">Question-type breakdown populates automatically from attempted item records.</text></svg>`;
  }

  const height = stats.length * 40 + 20;
  const rows = stats
    .map((s, idx) => {
      const y = 14 + idx * 40;
      const w = Math.round((Math.max(0, Math.min(100, s.percentage)) / 100) * 280);
      return `
      <text x="0" y="${y + 13}" font-size="11" font-weight="700" fill="#1E1B4B">${esc(s.label)}</text>
      <rect x="200" y="${y}" width="280" height="16" rx="8" fill="#EDE9FE" />
      <rect x="200" y="${y}" width="${w}" height="16" rx="8" fill="#5B21B6" />
      <text x="492" y="${y + 13}" font-size="11" font-weight="800" fill="#1E1B4B">${s.correct}/${s.total} (${s.percentage}%)</text>`;
    })
    .join('');

  return `<svg width="100%" viewBox="0 0 620 ${height}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Question Type Breakdown">${rows}</svg>`;
}

export function renderCoverEmblemSvg(): string {
  return `
  <svg width="110" height="110" viewBox="0 0 110 110" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <defs>
      <linearGradient id="covG" x1="0" y1="0" x2="110" y2="110" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#5B21B6" />
        <stop offset="100%" stop-color="#7C3AED" />
      </linearGradient>
    </defs>
    <circle cx="55" cy="55" r="50" fill="#F5F3FF" stroke="#DDD6FE" stroke-width="2" />
    <circle cx="55" cy="55" r="38" fill="none" stroke="url(#covG)" stroke-width="3" stroke-dasharray="6 4" />
    <polygon points="55,22 83,45 72,80 38,80 27,45" fill="rgba(109,40,217,0.14)" stroke="#6D28D9" stroke-width="2.5" />
    <text x="55" y="61" text-anchor="middle" font-size="22" font-weight="900" fill="#1E1B4B">GP</text>
  </svg>`;
}

export function renderSynergyDiagramSvg(top1: string, top2: string, growth: string): string {
  return `
  <svg width="100%" viewBox="0 0 620 170" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Cognitive Synergy Diagram">
    <line x1="170" y1="85" x2="260" y2="85" stroke="#6D28D9" stroke-width="2.5" />
    <line x1="360" y1="85" x2="450" y2="85" stroke="#6D28D9" stroke-width="2.5" stroke-dasharray="5 4" />
    <rect x="10" y="45" width="160" height="80" rx="14" fill="#ECFDF5" stroke="#A7F3D0" stroke-width="1.5" />
    <text x="90" y="72" text-anchor="middle" font-size="9.5" font-weight="800" fill="#059669">STRENGTH ANCHOR 1</text>
    <text x="90" y="94" text-anchor="middle" font-size="11" font-weight="800" fill="#1E1B4B">${esc(top1.slice(0, 24))}</text>

    <rect x="230" y="40" width="160" height="90" rx="16" fill="#F5F3FF" stroke="#8B5CF6" stroke-width="2" />
    <text x="310" y="70" text-anchor="middle" font-size="9.5" font-weight="800" fill="#6D28D9">SYNERGY HUB</text>
    <text x="310" y="92" text-anchor="middle" font-size="11" font-weight="800" fill="#1E1B4B">${esc(top2.slice(0, 24))}</text>

    <rect x="450" y="45" width="160" height="80" rx="14" fill="#FFFBEB" stroke="#FDE68A" stroke-width="1.5" />
    <text x="530" y="72" text-anchor="middle" font-size="9.5" font-weight="800" fill="#D97706">GROWTH LEVER</text>
    <text x="530" y="94" text-anchor="middle" font-size="11" font-weight="800" fill="#1E1B4B">${esc(growth.slice(0, 24))}</text>
  </svg>`;
}

export function renderTimeline12WeekSvg(): string {
  return `
  <svg width="100%" viewBox="0 0 620 110" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="12-Week Growth Timeline">
    <line x1="60" y1="45" x2="560" y2="45" stroke="#DDD6FE" stroke-width="5" stroke-linecap="round" />
    <circle cx="90" cy="45" r="14" fill="#5B21B6" />
    <text x="90" y="49" text-anchor="middle" font-size="10" font-weight="800" fill="#FFFFFF">W1–4</text>
    <text x="90" y="80" text-anchor="middle" font-size="10.5" font-weight="800" fill="#1E1B4B">Foundation</text>

    <circle cx="310" cy="45" r="14" fill="#6D28D9" />
    <text x="310" y="49" text-anchor="middle" font-size="10" font-weight="800" fill="#FFFFFF">W5–8</text>
    <text x="310" y="80" text-anchor="middle" font-size="10.5" font-weight="800" fill="#1E1B4B">Expansion</text>

    <circle cx="530" cy="45" r="14" fill="#7C3AED" />
    <text x="530" y="49" text-anchor="middle" font-size="10" font-weight="800" fill="#FFFFFF">W9–12</text>
    <text x="530" y="80" text-anchor="middle" font-size="10.5" font-weight="800" fill="#1E1B4B">Mastery Retake</text>
  </svg>`;
}
