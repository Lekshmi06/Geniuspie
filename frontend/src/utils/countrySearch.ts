const COUNTRY_PATTERNS: Array<{ regex: RegExp; canonical: string }> = [
  { regex: /\b(?:france|french)\b/i, canonical: 'France' },
  { regex: /\b(?:germany|german)\b/i, canonical: 'Germany' },
  { regex: /\b(?:japan|japanese)\b/i, canonical: 'Japan' },
  { regex: /\b(?:poland|polish)\b/i, canonical: 'Poland' },
  { regex: /\b(?:india|indian|kerala)\b/i, canonical: 'India' },
  { regex: /\b(?:usa|united\s*states|america|american)\b/i, canonical: 'USA' },
  { regex: /\b(?:uk|united\s*kingdom|britain|british)\b/i, canonical: 'United Kingdom' },
  { regex: /\b(?:canada|canadian)\b/i, canonical: 'Canada' },
  { regex: /\b(?:australia|australian)\b/i, canonical: 'Australia' },
  { regex: /\b(?:ireland|irish)\b/i, canonical: 'Ireland' },
  { regex: /\b(?:netherlands|dutch|holland)\b/i, canonical: 'Netherlands' },
  { regex: /\b(?:sweden|swedish)\b/i, canonical: 'Sweden' },
  { regex: /\b(?:singapore)\b/i, canonical: 'Singapore' },
  { regex: /\b(?:south\s*korea|korea|korean)\b/i, canonical: 'South Korea' },
  { regex: /\b(?:italy|italian)\b/i, canonical: 'Italy' },
  { regex: /\b(?:spain|spanish)\b/i, canonical: 'Spain' },
  { regex: /\b(?:switzerland|swiss)\b/i, canonical: 'Switzerland' },
  { regex: /\b(?:new\s*zealand)\b/i, canonical: 'New Zealand' },
  { regex: /\b(?:malaysia|malaysian)\b/i, canonical: 'Malaysia' },
  { regex: /\b(?:uae|united\s*arab\s*emirates|dubai)\b/i, canonical: 'UAE' }
];

export function detectCountryInQuery(query: string): string | null {
  const trimmed = query.trim();
  if (!trimmed) return null;
  for (const entry of COUNTRY_PATTERNS) {
    if (entry.regex.test(trimmed)) {
      return entry.canonical;
    }
  }
  return null;
}
