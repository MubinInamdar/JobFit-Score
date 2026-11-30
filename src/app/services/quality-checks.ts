export interface QualityItem {
  key: string;
  name: string;
  score: number;
  max: number;
  note: string;
  details?: string[];
}

export const QUALITY_MAX = { length: 5, summary: 4, dates: 4, tense: 3, buzzwords: 4, readability: 3, links: 2 };
export const QUALITY_TOTAL = Object.values(QUALITY_MAX).reduce((a, b) => a + b, 0);

const BULLET = /^\s*[•\-*▪●◦–]\s*/;
const HEADING = /^[A-Z][A-Z &/]{2,40}:?$/;
const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\.?,?\\s+';
const NUM = '(\\d{1,2})[\\/.]';
const PRE = `(?:${MON}|${NUM})?`;
const RANGE_SRC = `\\b${PRE}((?:19|20)\\d{2})\\s*(?:-|–|—|to)\\s*(?:${PRE}((?:19|20)\\d{2})|(present|current|now|till date|today))`;
const snip = (s: string, n = 70) => (s.length > n ? s.slice(0, n - 3) + '...' : s);
const BUZZ_ALT: Record<string, string> = {
  'hard worker': 'say what you delivered, e.g. "Delivered 12 releases on schedule"',
  'team player': 'try "collaborated with cross-functional teams" or "partnered with"',
  'go-getter': 'try "initiated" or "spearheaded"',
  'self-starter': 'try "independently launched" or "initiated"',
  'results-driven': 'show a result instead, e.g. "Reduced costs by 15%"',
  'think outside the box': 'try "devised an innovative solution" or "designed a new approach"',
  synergy: 'try "collaboration" or "cross-team alignment"',
  dynamic: 'try "adaptable" or describe the change you handled',
  passionate: 'try "committed to" or "dedicated to"',
  'fast learner': 'try "quickly mastered X" and name the tool or skill',
  'detail-oriented': 'try "ensured accuracy" or "reduced errors by X%"',
  'people person': 'try "built strong stakeholder relationships"',
  'proven track record': 'cite the proof, e.g. "Exceeded targets for 4 quarters"',
  'team-oriented': 'try "collaborated with" or "supported team goals by"',
  'was responsible for': 'start with an action verb: "Managed", "Led", "Owned" or "Oversaw"',
  'responsible for': 'start with an action verb: "Managed", "Led", "Owned" or "Oversaw"',
  'duties included': 'start each bullet with an action verb and add a result',
  'references available': 'remove it; employers will ask when needed',
  'worked on': 'try "developed", "contributed to" or "delivered"',
};
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];

const BUZZ = [
  'hard worker', 'team player', 'go-getter', 'self-starter', 'results-driven', 'think outside the box', 'synergy',
  'dynamic', 'passionate', 'fast learner', 'detail-oriented', 'people person', 'proven track record', 'team-oriented',
  'was responsible for', 'responsible for', 'duties included', 'references available', 'worked on',
];

const IRREGULAR_PAST = new Set(['led', 'built', 'ran', 'wrote', 'made', 'took', 'gave', 'began', 'drove', 'sold', 'taught', 'won', 'grew', 'spent', 'set', 'got']);
const PRESENT = new Set(
  ('lead build run write manage develop design create implement improve deliver maintain analyze analyse support drive work test deploy coordinate collaborate optimize optimise own mentor review automate configure monitor migrate integrate architect define plan perform produce provide resolve troubleshoot train handle ' +
    'achieve accelerate administer advise align allocate assess assist authorize boost calculate clarify communicate conduct consolidate contribute convert cultivate debug decrease demonstrate diagnose eliminate enable encourage engineer enhance ensure establish estimate evaluate execute expand facilitate forecast formulate foster generate identify initiate innovate inspect install instruct launch leverage negotiate oversee prepare prioritize prototype recommend reduce refactor remediate research restructure revise secure simplify solve spearhead standardize streamline strengthen supervise synthesize transform upgrade utilize validate verify ship submit commit stop map fix').split(' ')
);

interface Range { startM: number | null; startY: number; endM: number | null; endY: number; present: boolean; line: number; }

function parseRanges(lines: string[]): Range[] {
  const out: Range[] = [];
  const now = new Date();
  lines.forEach((l, i) => {
    for (const m of l.matchAll(new RegExp(RANGE_SRC, 'gi'))) {
      const monthOf = (name?: string, num?: string): number | null =>
        name ? MONTHS.indexOf(name.toLowerCase().slice(0, 3)) : num ? Math.min(11, Math.max(0, parseInt(num, 10) - 1)) : null;
      const present = !!m[7];
      out.push({
        startM: monthOf(m[1], m[2]),
        startY: parseInt(m[3], 10),
        endM: present ? now.getMonth() : monthOf(m[4], m[5]),
        endY: present ? now.getFullYear() : parseInt(m[6], 10),
        present,
        line: i,
      });
    }
  });
  return out;
}

function syllables(word: string): number {
  const w = word.toLowerCase().replace(/[^a-z]/g, '');
  if (!w) return 0;
  const groups = w.replace(/e$/, '').match(/[aeiouy]+/g);
  return Math.max(1, groups ? groups.length : 1);
}

export function checkQuality(text: string): QualityItem[] {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const words = text.split(/\s+/).filter(Boolean);
  const items: QualityItem[] = [];

  // 1. Length
  const n = words.length;
  const lenScore = n >= 400 && n <= 800 ? 5 : (n >= 250 && n < 400) || (n > 800 && n <= 1000) ? 3 : 1;
  items.push({
    key: 'length', name: 'Resume length', score: lenScore, max: QUALITY_MAX.length,
    note: lenScore === 5 ? `${n} words, a good length for one to two pages.` : n < 400 ? `${n} words is short. Aim for 400-800 words with detail on roles and impact.` : `${n} words is long. Aim for 400-800 words (one to two pages).`,
  });

  // 2. Professional summary
  const hasSummary = lines.some((l) => l.length <= 30 && /^(professional\s+|career\s+)?(summary|profile|objective|about me)\b/i.test(l.replace(/:$/, '')));
  items.push({
    key: 'summary', name: 'Professional summary', score: hasSummary ? 4 : 0, max: QUALITY_MAX.summary,
    note: hasSummary ? 'A summary or objective section was found.' : 'No summary found. Add a 2-3 line PROFESSIONAL SUMMARY at the top with your role, experience and key skills.',
  });

  // 3. Dates
  const ranges = parseRanges(lines);
  if (!ranges.length) {
    items.push({ key: 'dates', name: 'Dates and gaps', score: 0, max: QUALITY_MAX.dates, note: 'No job date ranges found. Add dates such as "Jan 2021 - Mar 2023" to each role.' });
  } else {
    let s = 4;
    const problems: string[] = [];
    const details: string[] = [];
    const withMonth = ranges.filter((r) => r.startM !== null).length;
    if (withMonth !== 0 && withMonth !== ranges.length) { s -= 1; problems.push('date formats are mixed (some with months, some years only)'); }
    const sorted = [...ranges].sort((a, b) => a.startY * 12 + (a.startM ?? 0) - (b.startY * 12 + (b.startM ?? 0)));
    const label = (i: number) => {
      const y = Math.floor(i / 12);
      const mo = i % 12;
      return withMonth ? `${MONTHS[mo][0].toUpperCase()}${MONTHS[mo].slice(1)} ${y}` : `${y}`;
    };
    let maxEnd = sorted[0].endY * 12 + (sorted[0].endM ?? 11);
    let maxEndLine = sorted[0].line;
    let gaps = 0;
    for (const r of sorted.slice(1)) {
      const start = r.startY * 12 + (r.startM ?? 0);
      if (start - maxEnd > 7) {
        gaps++;
        details.push(`Gap of ${start - maxEnd - 1} months (${label(maxEnd + 1)} to ${label(start - 1)}) between "${snip(lines[maxEndLine])}" and "${snip(lines[r.line])}".`);
      }
      const end = r.endY * 12 + (r.endM ?? 11);
      if (end > maxEnd) { maxEnd = end; maxEndLine = r.line; }
    }
    if (gaps) { s -= Math.min(2, gaps); problems.push(`${gaps} gap${gaps === 1 ? '' : 's'} of more than 6 months between jobs`); }
    if (ranges.some((r) => r.endY * 12 + (r.endM ?? 11) < r.startY * 12 + (r.startM ?? 0))) { s -= 1; problems.push('a role ends before it starts'); }
    s = Math.max(1, s);
    items.push({ key: 'dates', name: 'Dates and gaps', score: s, details, max: QUALITY_MAX.dates, note: problems.length ? `Found: ${problems.join('; ')}.` : `${ranges.length} dated role${ranges.length === 1 ? '' : 's'}, consistent and without gaps.` });
  }

  // 4. Tense (current role present, previous roles past)
  let current = false;
  let roleLine = '';
  const tenseDetails: string[] = [];
  let seenDate = false;
  let checked = 0;
  let wrong = 0;
  for (const l of lines) {
    if (HEADING.test(l)) { seenDate = false; continue; }
    const m = [...l.matchAll(new RegExp(RANGE_SRC, 'gi'))];
    if (m.length) { seenDate = true; current = !!m[0][7]; roleLine = l; continue; }
    if (!seenDate) continue;
    const body = l.replace(BULLET, '');
    if (body.split(/\s+/).length < 4) continue;
    const f = body.split(/\s+/)[0].toLowerCase().replace(/[^a-z]/g, '');
    const past = (f.length > 3 && /ed$/.test(f)) || IRREGULAR_PAST.has(f);
    const pres = !past && (PRESENT.has(f) || (f.length > 3 && /s$/.test(f) && !/ss$/.test(f) && PRESENT.has(f.slice(0, -1))));
    if (!past && !pres) continue;
    checked++;
    if ((current && past) || (!current && pres)) {
      wrong++;
      tenseDetails.push(`${current ? 'Current role' : 'Earlier role'} (${snip(roleLine, 50)}): "${snip(body)}" is in ${past ? 'past' : 'present'} tense; use ${current ? 'present' : 'past'} tense.`);
    }
  }
  if (checked < 3) {
    items.push({ key: 'tense', name: 'Verb tense', score: 2, max: QUALITY_MAX.tense, note: 'Not enough dated bullet points to check tense. Use present tense for your current job and past tense for earlier ones.' });
  } else {
    const s = Math.round(QUALITY_MAX.tense * (1 - wrong / checked));
    items.push({ key: 'tense', name: 'Verb tense', score: s, details: tenseDetails, max: QUALITY_MAX.tense, note: wrong ? `${wrong} of ${checked} bullets use the wrong tense. Use present tense for your current job and past tense for earlier jobs.` : `All ${checked} checked bullets use the correct tense.` });
  }

  // 5. Buzzwords and passive phrases
  const lower = text.toLowerCase();
  const hits = BUZZ.filter((b) => new RegExp(`\\b${b.replace(/[-]/g, '[- ]')}\\b`, 'i').test(lower));
  const bz = Math.max(0, QUALITY_MAX.buzzwords - hits.length);
  items.push({
    key: 'buzzwords', name: 'Buzzwords and clichés', score: bz, max: QUALITY_MAX.buzzwords, details: hits.map((h) => `Replace "${h}": ${BUZZ_ALT[h]}.`),
    note: hits.length ? `Replace clichés and passive phrases with specific results: ${hits.join(', ')}.` : 'No clichés or passive phrases found.',
  });

  // 6. Readability
  const units: string[] = [];
  for (const l of lines) {
    if (HEADING.test(l)) continue;
    for (const s of l.replace(BULLET, '').split(/(?<=[.!?])\s+/)) if (s.split(/\s+/).length >= 4) units.push(s);
  }
  if (units.length < 3) {
    items.push({ key: 'readability', name: 'Readability', score: 2, max: QUALITY_MAX.readability, note: 'Not enough full sentences or bullets to measure readability.' });
  } else {
    const wc = units.reduce((a, u) => a + u.split(/\s+/).length, 0);
    const avg = wc / units.length;
    const syl = units.join(' ').split(/\s+/).reduce((a, w) => a + syllables(w), 0);
    const flesch = Math.round(206.835 - 1.015 * avg - 84.6 * (syl / wc));
    const s = avg >= 8 && avg <= 22 ? 3 : avg <= 28 && avg >= 5 ? 2 : 1;
    items.push({
      key: 'readability', name: 'Readability', score: s, max: QUALITY_MAX.readability,
      note: `Average ${avg.toFixed(1)} words per bullet or sentence (reading ease ${flesch}). ${s === 3 ? 'Easy to scan.' : avg > 22 ? 'Shorten long bullets to about 15-20 words.' : 'Bullets are very short; add detail and results.'}`,
    });
  }

  // 7. Links (format only; a browser cannot verify that a profile is live)
  const li = /linkedin\.com\/in\/[\w%-]{3,}/i.test(text);
  const gh = /github\.com\/[\w-]{2,}/i.test(text);
  const mention = /\b(linkedin|github)\b/i.test(text);
  const ls = li || gh || mention ? 2 : 0;
  items.push({
    key: 'links', name: 'Profile links', score: ls, max: QUALITY_MAX.links,
    note: li || gh ? `Found ${[li ? 'LinkedIn' : '', gh ? 'GitHub' : ''].filter(Boolean).join(' and ')} link${li && gh ? 's' : ''} (format checked; live status cannot be verified in the browser).` : mention ? 'LinkedIn/GitHub appears as text. A hyperlink on that word is fine; make sure the link itself points to your profile.' : 'No LinkedIn or GitHub link found. Add your profile URL in the contact line.',
  });
  return items;
}

const ROLE = 'engineer|developer|analyst|manager|designer|architect|consultant|scientist|administrator|specialist|tester|officer|director|intern|programmer|lead|executive|associate|coordinator';
const LEAD_STOP = new Set('a an the we are is looking for need needs seeking hire hiring join as our with experienced and or to be of in at who will you your us'.split(' '));

export function matchJobTitle(jd: string, resume: string): { title: string | null; score: number; max: number; note: string } {
  const max = 5;
  let title: string | null = null;
  const explicit = jd.match(/(?:job\s*title|position|role)\s*[:\-]\s*([^\n.]{3,60})/i);
  if (explicit) title = explicit[1].trim();
  if (!title) {
    const m = jd.match(new RegExp(`\\b((?:[A-Za-z][A-Za-z.+#/&-]*\\s+){0,3}(?:${ROLE})s?)\\b`, 'i'));
    if (m) {
      const ws = m[1].split(/\s+/);
      while (ws.length > 1 && LEAD_STOP.has(ws[0].toLowerCase())) ws.shift();
      title = ws.join(' ');
    }
  }
  if (!title) return { title: null, score: 0, max: 0, note: 'No job title could be detected in the job description.' };
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9+#\s]/g, ' ').replace(/\s+/g, ' ').trim();
  const r = norm(resume);
  const t = norm(title);
  if (r.includes(t)) return { title, score: max, max, note: `The job title "${title}" appears in your resume.` };
  const parts = t.split(' ').filter((p) => p.length > 1);
  const found = parts.filter((p) => r.includes(p)).length;
  if (parts.length && found / parts.length >= 0.5) return { title, score: 3, max, note: `Only part of the job title "${title}" appears. Use the exact title (for example in your summary or headline) if it truthfully matches your role.` };
  return { title, score: 0, max, note: `The job title "${title}" does not appear in your resume. If it matches your experience, mention it in your headline or summary.` };
}

export const DATE_RANGE_SRC = RANGE_SRC;
export const HEADING_RE = HEADING;

const IRREG: Record<string, string> = { led: 'lead', built: 'build', ran: 'run', wrote: 'write', made: 'make', took: 'take', gave: 'give', began: 'begin', drove: 'drive', sold: 'sell', taught: 'teach', won: 'win', grew: 'grow', spent: 'spend', got: 'get' };
const DOUBLE = new Set(['plan', 'ship', 'submit', 'commit', 'stop', 'map']);

function baseOf(f: string): string | null {
  if (PRESENT.has(f)) return f;
  if (f.endsWith('ies') && PRESENT.has(f.slice(0, -3) + 'y')) return f.slice(0, -3) + 'y';
  if (f.endsWith('es') && PRESENT.has(f.slice(0, -2))) return f.slice(0, -2);
  if (f.endsWith('s') && PRESENT.has(f.slice(0, -1))) return f.slice(0, -1);
  return null;
}

function pastToBase(f: string): string | null {
  if (IRREG[f]) return IRREG[f];
  if (!/ed$/.test(f)) return null;
  const candidates = [f.slice(0, -1), f.slice(0, -2), f.endsWith('ied') ? f.slice(0, -3) + 'y' : '', f.slice(0, -3)];
  return candidates.find((c) => c && PRESENT.has(c)) ?? null;
}

function baseToPast(b: string): string {
  const irregular = Object.keys(IRREG).find((k) => IRREG[k] === b);
  if (irregular) return irregular;
  if (/e$/.test(b)) return b + 'd';
  if (/[^aeiou]y$/.test(b)) return b.slice(0, -1) + 'ied';
  if (DOUBLE.has(b)) return b + b.slice(-1) + 'ed';
  return b + 'ed';
}

/** Converts the leading verb of a bullet to the right tense for the role. Returns null when it cannot be done safely. */
export function fixTense(body: string, currentJob: boolean): { text: string; from: string; to: string } | null {
  if (body.split(/\s+/).length < 4) return null;
  const first = body.match(/^\S+/);
  if (!first) return null;
  const raw = first[0];
  const f = raw.toLowerCase().replace(/[^a-z]/g, '');
  const past = (f.length > 3 && /ed$/.test(f)) || IRREGULAR_PAST.has(f);
  const pres = !past && (PRESENT.has(f) || (f.length > 3 && /s$/.test(f) && !/ss$/.test(f) && PRESENT.has(f.slice(0, -1))));
  let to: string | null = null;
  if (currentJob && past) to = pastToBase(f);
  else if (!currentJob && pres) {
    const b = baseOf(f);
    to = b ? baseToPast(b) : null;
  }
  if (!to || to === f) return null;
  const cased = raw[0] === raw[0].toUpperCase() ? to[0].toUpperCase() + to.slice(1) : to;
  const newWord = raw.replace(/[A-Za-z]+/, cased);
  // Parallel verbs in the same bullet: "Managed X and fixes Y" -> "Managed X and fixed Y"
  const firstThird = pres && f.length > 3 && /s$/.test(f);
  const rest = body.slice(raw.length).replace(/\b(and\s+)([A-Za-z]+)/g, (m: string, a: string, w2: string) => {
    const g = w2.toLowerCase();
    let t: string | null = null;
    if (currentJob && past && g.length > 3 && /ed$/.test(g)) t = pastToBase(g);
    else if (!currentJob && firstThird && g.length > 3 && /s$/.test(g) && !/ss$/.test(g)) {
      const b = baseOf(g);
      t = b && b !== g ? baseToPast(b) : null;
    }
    return t && t !== g ? a + t : m;
  });
  return { text: newWord + rest, from: raw, to: newWord };
}
