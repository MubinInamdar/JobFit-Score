import { DATE_RANGE_SRC, HEADING_RE, fixTense } from './quality-checks';

export interface TextIssue {
  type: 'spelling' | 'grammar' | 'style';
  found: string;
  suggestion: string;
  context: string;
}
export interface CasualHit {
  phrase: string;
  count: number;
  alternatives: string[];
}
export interface RepeatHit {
  word: string;
  count: number;
  alternatives: string[];
}
export interface WritingReport {
  issues: TextIssue[];
  spelling: number;
  grammar: number;
  style: number;
  casual: CasualHit[];
  casualTotal: number;
  repeated: RepeatHit[];
  scores: { spellingGrammar: number; language: number; repetition: number };
}
export interface ImprovedResume {
  text: string;
  changes: { label: string; count: number; details: string[] }[];
  /** Manual to-dos shown in the UI only; never written into the resume. */
  notes: string[];
}

const MISSPELLINGS: Record<string, string> = {
  recieve: 'receive', recieved: 'received', seperate: 'separate', definately: 'definitely', occured: 'occurred',
  occurence: 'occurrence', managment: 'management', responsibilty: 'responsibility', responsibilites: 'responsibilities',
  resposibilities: 'responsibilities', resposible: 'responsible', reponsible: 'responsible', experiance: 'experience',
  experiances: 'experiences', knowlege: 'knowledge', knowledgable: 'knowledgeable', developement: 'development',
  enviroment: 'environment', enviroments: 'environments', sucessful: 'successful', succesful: 'successful',
  sucess: 'success', succes: 'success', acheive: 'achieve', acheived: 'achieved', acheivement: 'achievement',
  adress: 'address', comunication: 'communication', communciation: 'communication', langauge: 'language',
  langauges: 'languages', bussiness: 'business', buisness: 'business', proffesional: 'professional',
  profesional: 'professional', perfomance: 'performance', performence: 'performance', implimented: 'implemented',
  implimentation: 'implementation', analysys: 'analysis', maintainance: 'maintenance', refrence: 'reference',
  techinical: 'technical', tecnical: 'technical', technolgy: 'technology', technologys: 'technologies',
  colaborate: 'collaborate', collabarate: 'collaborate', colaboration: 'collaboration', accomodate: 'accommodate',
  beleive: 'believe', commitee: 'committee', completly: 'completely', consistant: 'consistent',
  dependancy: 'dependency', dependancies: 'dependencies', desicion: 'decision', efficent: 'efficient',
  excellant: 'excellent', existance: 'existence', familar: 'familiar', goverment: 'government',
  guidlines: 'guidelines', independant: 'independent', intergrate: 'integrate', intergrated: 'integrated',
  leadeship: 'leadership', neccessary: 'necessary', necesary: 'necessary', occassion: 'occasion',
  oppurtunity: 'opportunity', oppurtunities: 'opportunities', orginization: 'organization', orginisation: 'organisation',
  relevent: 'relevant', requirment: 'requirement', requirments: 'requirements', scedule: 'schedule',
  supervisior: 'supervisor', untill: 'until', wich: 'which', writting: 'writing', teh: 'the', adn: 'and',
  taht: 'that', thier: 'their', usefull: 'useful', alot: 'a lot', proffessional: 'professional',
  managar: 'manager', mangement: 'management', devloped: 'developed', develope: 'develop', devlopment: 'development',
  desing: 'design', desinged: 'designed', analyse: 'analyze', testting: 'testing', delivary: 'delivery',
  stakeholdres: 'stakeholders', stakeholdor: 'stakeholder', cusotmer: 'customer', custmer: 'customer',
  applicaton: 'application', applicatons: 'applications', databse: 'database', datbase: 'database',
  progamming: 'programming', programing: 'programming', softwere: 'software', sofware: 'software',
  certifcation: 'certification', certfication: 'certification', graduted: 'graduated', univercity: 'university',
  univeristy: 'university', departement: 'department', strenght: 'strength', strenghts: 'strengths',
  accross: 'across', apparant: 'apparent', arguement: 'argument', begining: 'beginning', calender: 'calendar',
  collegue: 'colleague', embarass: 'embarrass', foriegn: 'foreign', fourty: 'forty', freind: 'friend',
  gaurantee: 'guarantee', harrass: 'harass', immediatly: 'immediately', interupt: 'interrupt', judgement: 'judgment',
  liason: 'liaison', mispell: 'misspell', noticable: 'noticeable', persistant: 'persistent', priviledge: 'privilege',
  publically: 'publicly', reccomend: 'recommend', recomend: 'recommend', rythm: 'rhythm', tommorow: 'tomorrow',
  truely: 'truly', wierd: 'weird', improvment: 'improvement', optmization: 'optimization', optimisation: 'optimization',
};

const TECH_CASE: Record<string, string> = {
  javascript: 'JavaScript', typescript: 'TypeScript', github: 'GitHub', linkedin: 'LinkedIn', mysql: 'MySQL',
  postgresql: 'PostgreSQL', mongodb: 'MongoDB', nodejs: 'Node.js', angularjs: 'AngularJS', youtube: 'YouTube',
  html: 'HTML', css: 'CSS', sql: 'SQL', api: 'API', apis: 'APIs', aws: 'AWS', json: 'JSON', rest: 'REST', devops: 'DevOps',
};

interface CasualEntry { phrase: string; alts: string[]; auto: boolean; }
const CASUAL: CasualEntry[] = [
  { phrase: 'helped', alts: ['supported', 'facilitated', 'enabled'], auto: true },
  { phrase: 'worked on', alts: ['contributed to', 'developed', 'executed'], auto: true },
  { phrase: 'worked with', alts: ['collaborated with', 'partnered with'], auto: true },
  { phrase: 'did', alts: ['executed', 'performed', 'completed'], auto: true },
  { phrase: 'made', alts: ['created', 'developed', 'produced'], auto: true },
  { phrase: 'got', alts: ['obtained', 'secured', 'achieved'], auto: true },
  { phrase: 'used', alts: ['utilized', 'leveraged', 'applied'], auto: true },
  { phrase: 'handled', alts: ['managed', 'administered', 'oversaw'], auto: true },
  { phrase: 'fixed', alts: ['resolved', 'remediated', 'corrected'], auto: true },
  { phrase: 'showed', alts: ['demonstrated', 'illustrated'], auto: true },
  { phrase: 'set up', alts: ['established', 'configured', 'implemented'], auto: true },
  { phrase: 'very', alts: ['remove it, or use a stronger word'], auto: true },
  { phrase: 'really', alts: ['remove it, or use a stronger word'], auto: true },
  { phrase: 'responsible for', alts: ['managed', 'owned', 'led', 'oversaw'], auto: false },
  { phrase: 'in charge of', alts: ['led', 'directed', 'oversaw'], auto: false },
  { phrase: 'took care of', alts: ['managed', 'administered', 'maintained'], auto: false },
  { phrase: 'come up with', alts: ['devised', 'formulated', 'designed'], auto: false },
  { phrase: 'find out', alts: ['identify', 'investigate', 'determine'], auto: false },
  { phrase: 'a lot of', alts: ['numerous', 'significant', 'extensive'], auto: false },
  { phrase: 'lots of', alts: ['numerous', 'significant', 'extensive'], auto: false },
  { phrase: 'good', alts: ['strong', 'proficient', 'effective'], auto: false },
  { phrase: 'great', alts: ['exceptional', 'outstanding', 'high-impact'], auto: false },
  { phrase: 'big', alts: ['large-scale', 'significant', 'substantial'], auto: false },
  { phrase: 'stuff', alts: ['tasks', 'deliverables', 'initiatives'], auto: false },
  { phrase: 'things', alts: ['tasks', 'deliverables', 'initiatives'], auto: false },
  { phrase: 'team player', alts: ['collaborative team contributor', 'cross-functional collaborator'], auto: false },
  { phrase: 'hard worker', alts: ['dedicated professional', 'results-driven professional'], auto: false },
  { phrase: 'tried to', alts: ['worked to', 'aimed to'], auto: false },
];

const VERB_SYNONYMS: Record<string, string[]> = {
  managed: ['led', 'oversaw', 'directed', 'coordinated'],
  developed: ['engineered', 'built', 'designed', 'implemented'],
  created: ['designed', 'established', 'launched', 'produced'],
  built: ['engineered', 'architected', 'developed', 'constructed'],
  implemented: ['deployed', 'executed', 'introduced', 'rolled out'],
  improved: ['enhanced', 'optimized', 'streamlined', 'strengthened'],
  led: ['spearheaded', 'directed', 'headed', 'guided'],
  designed: ['architected', 'engineered', 'modeled', 'crafted'],
  used: ['utilized', 'leveraged', 'applied'],
  project: ['initiative', 'program', 'deliverable'],
  team: ['group', 'squad', 'cross-functional unit'],
  application: ['solution', 'platform', 'system'],
  applications: ['solutions', 'platforms', 'systems'],
  testing: ['validation', 'quality assurance', 'verification'],
};

const IGNORE_REPEAT = new Set(
  ('that this with from have been were will your their there about which what when where while into over under also other more most such than then them they would could should these those each only just very much many some like make made being between during through after before again against within across per our and for the are but not you all can had her was one has its out use used using work works working experience skills skill resume education email phone linkedin github').split(' ')
);

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const snippet = (l: string) => (l.length > 90 ? l.slice(0, 87) + '...' : l);
const BULLET = /^\s*[•\-*▪●◦–]\s*/;

function matchCase(fix: string, original: string): string {
  if (original.length > 1 && original === original.toUpperCase()) return fix.toUpperCase();
  if (original[0] === original[0].toUpperCase()) return fix[0].toUpperCase() + fix.slice(1);
  return fix;
}

const AN_EXC = /^(hour|honest|honou?r|heir)/i;
const A_EXC = /^(uni|use|usu|uti|eu|one|once|ubiq|ura)/i;
function correctArticle(article: string, word: string): string | null {
  if (word.length > 1 && word === word.toUpperCase()) return null; // acronyms: "an SQL", "a CEO"
  const w = word.toLowerCase();
  const vowel = /^[aeiou]/.test(w);
  const a = article.toLowerCase();
  let fixed: string | null = null;
  if (a === 'a' && vowel && !A_EXC.test(w)) fixed = 'an';
  else if (a === 'an' && !vowel && !AN_EXC.test(w)) fixed = 'a';
  if (!fixed) return null;
  return article[0] === article[0].toUpperCase() ? fixed[0].toUpperCase() + fixed.slice(1) : fixed;
}

export function analyzeWriting(text: string): WritingReport {
  const issues: TextIssue[] = [];
  const seen = new Set<string>();
  const push = (type: TextIssue['type'], found: string, suggestion: string, line: string) => {
    const key = type + '|' + found.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    issues.push({ type, found, suggestion, context: snippet(line) });
  };

  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const skipTech = /@|https?:|www\./i.test(line);
    for (const m of line.matchAll(/[A-Za-z]+/g)) {
      const w = m[0];
      const fix = MISSPELLINGS[w.toLowerCase()];
      if (fix) push('spelling', w, matchCase(fix, w), line);
      if (!skipTech) {
        const proper = TECH_CASE[w.toLowerCase()];
        if (proper && w !== proper) push('style', w, `Write as "${proper}"`, line);
      }
    }
    for (const m of line.matchAll(/\b([A-Za-z]+)\s+\1\b/gi)) {
      push('grammar', m[0], `Remove the repeated word "${m[1]}"`, line);
    }
    if (/(?<![\w.'@])i(?![\w.'@])/.test(line)) push('grammar', 'i', 'Capitalize the pronoun "I"', line);
    for (const m of line.matchAll(/\b(a|an)\s+([A-Za-z]+)/gi)) {
      const fixed = correctArticle(m[1], m[2]);
      if (fixed) push('grammar', `${m[1]} ${m[2]}`, `Use "${fixed} ${m[2]}"`, line);
    }
    const body = line.replace(BULLET, '');
    if (!skipTech && /^[a-z]/.test(body) && body.length > 3) {
      push('grammar', body.split(' ')[0], 'Start sentences and bullet points with a capital letter', line);
    }
    for (const m of line.matchAll(/[A-Za-z]+,[A-Za-z]+/g)) {
      push('grammar', m[0], 'Add a space after the comma', line);
    }
    if (/\b(I|my|me|myself)\b/.test(line)) {
      push('style', 'I / my / me', 'Avoid first-person pronouns; start bullets with action verbs', line);
    }
  }

  const casual: CasualHit[] = [];
  for (const c of CASUAL) {
    const count = [...text.matchAll(new RegExp(`\\b${escapeRe(c.phrase)}\\b`, 'gi'))].length;
    if (count) casual.push({ phrase: c.phrase, count, alternatives: c.alts });
  }
  casual.sort((a, b) => b.count - a.count);
  const casualTotal = casual.reduce((s, c) => s + c.count, 0);

  const freq = new Map<string, number>();
  for (const m of text.toLowerCase().matchAll(/[a-z][a-z+#.]{3,}/g)) {
    const w = m[0].replace(/\.+$/, '');
    if (w.length < 4 || IGNORE_REPEAT.has(w)) continue;
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  const startVerbs = new Map<string, number>();
  for (const raw of text.split('\n')) {
    if (!BULLET.test(raw)) continue;
    const first = raw.replace(BULLET, '').trim().split(/\s+/)[0]?.toLowerCase().replace(/[^a-z]/g, '');
    if (first && first.length > 3) startVerbs.set(first, (startVerbs.get(first) ?? 0) + 1);
  }
  const repeatMap = new Map<string, number>();
  for (const [w, n] of freq) if (n >= 4) repeatMap.set(w, n);
  for (const [w, n] of startVerbs) if (n >= 3) repeatMap.set(w, Math.max(repeatMap.get(w) ?? 0, n));
  const repeated: RepeatHit[] = [...repeatMap.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([word, count]) => ({ word, count, alternatives: VERB_SYNONYMS[word] ?? [] }));

  const spelling = issues.filter((i) => i.type === 'spelling').length;
  const grammar = issues.filter((i) => i.type === 'grammar').length;
  const style = issues.filter((i) => i.type === 'style').length;
  return {
    issues: issues.slice(0, 60),
    spelling,
    grammar,
    style,
    casual,
    casualTotal,
    repeated,
    scores: {
      spellingGrammar: clamp(100 - spelling * 10 - grammar * 6 - style * 2),
      language: clamp(100 - casualTotal * 8),
      repetition: clamp(100 - repeated.length * 12),
    },
  };
}

export function writingSuggestions(w: WritingReport): { level: 'good' | 'warning' | 'error'; text: string }[] {
  const out: { level: 'good' | 'warning' | 'error'; text: string }[] = [];
  if (w.spelling) {
    out.push({
      level: 'error',
      text: `${w.spelling} spelling mistake${w.spelling === 1 ? '' : 's'} found: ${w.issues.filter((i) => i.type === 'spelling').slice(0, 5).map((i) => `${i.found} → ${i.suggestion}`).join(', ')}.`,
    });
  }
  if (w.grammar) out.push({ level: 'warning', text: `${w.grammar} grammar or formatting issue${w.grammar === 1 ? '' : 's'} found. See the Writing review section.` });
  if (w.repeated.length) {
    out.push({ level: 'warning', text: `Overused words: ${w.repeated.slice(0, 5).map((r) => `"${r.word}" (${r.count}x)`).join(', ')}. Vary your wording.` });
  }
  if (w.casualTotal) {
    out.push({ level: 'warning', text: `Casual wording found (${w.casualTotal} times). Replace with professional words, e.g. ${w.casual.slice(0, 3).map((c) => `"${c.phrase}" → "${c.alternatives[0]}"`).join(', ')}.` });
  }
  if (!w.spelling && !w.grammar && !w.casualTotal && !w.repeated.length) {
    out.push({ level: 'good', text: 'No spelling, grammar, repetition or casual-language problems detected by the automated checks.' });
  }
  return out;
}

const HEADINGS: [RegExp, string][] = [
  [/^(work experience|professional experience|experience|employment history|work history|employment|career history)$/i, 'WORK EXPERIENCE'],
  [/^(education|academic background|academics|education and training|qualifications|academic qualifications)$/i, 'EDUCATION'],
  [/^(skills|technical skills|key skills|core skills|core competencies|skills summary|technologies)$/i, 'SKILLS'],
  [/^(summary|profile|objective|career objective|professional summary|about me|career summary)$/i, 'PROFESSIONAL SUMMARY'],
  [/^(projects|personal projects|academic projects|key projects)$/i, 'PROJECTS'],
  [/^(certifications?|certificates|licenses and certifications)$/i, 'CERTIFICATIONS'],
];

const GERUND: Record<string, string> = {
  manage: 'managing', build: 'building', develop: 'developing', create: 'creating', design: 'designing',
  implement: 'implementing', improve: 'improving', lead: 'leading', deliver: 'delivering', reduce: 'reducing',
  increase: 'increasing', test: 'testing', deploy: 'deploying', maintain: 'maintaining', optimize: 'optimizing',
  fix: 'resolving', run: 'running', write: 'writing', launch: 'launching', plan: 'planning',
};

// Grammar-safe replacements where the first listed alternative would not fit
const CASUAL_FIX: Record<string, string> = {
  'responsible for': 'accountable for', 'in charge of': 'leading', 'find out': 'determine',
  'took care of': 'managed', 'come up with': 'devise',
};

export function improveResume(text: string, missingKeywords: string[], extraNotes: string[] = []): ImprovedResume {
  const count = { spelling: 0, grammar: 0, language: 0, headings: 0, bullets: 0, sections: 0, pronouns: 0, varied: 0, tense: 0 };
  const det: Record<keyof typeof count, string[]> = { spelling: [], grammar: [], language: [], headings: [], bullets: [], sections: [], pronouns: [], varied: [], tense: [] };
  const hit = (k: keyof typeof count, from?: string, to?: string) => {
    count[k]++;
    if (from !== undefined && det[k].length < 20) det[k].push(`${from} → ${to}`);
  };
  const found = new Set<string>();
  let seenDate = false;
  let currentJob = false;
  const out: string[] = [];

  for (const raw of text.split('\n')) {
    let line = raw.replace(/\s+$/, '');
    if (!line.trim()) { out.push(''); continue; }
    if (/^\s*\[(Review|Add your)[^\]]*\]\s*$/.test(line)) continue; // drop notes left by a previous JobFit pass
    const skipTech = /@|https?:|www\./i.test(line);

    // heading standardisation
    const rangeHits = [...line.matchAll(new RegExp(DATE_RANGE_SRC, 'gi'))];
    const isDateLine = rangeHits.length > 0;
    if (isDateLine) { seenDate = true; currentJob = !!rangeHits[0][7]; }
    if (HEADING_RE.test(line.trim())) seenDate = false;
    const bare = line.trim().replace(/:$/, '');
    const heading = bare.length <= 40 ? HEADINGS.find(([re]) => re.test(bare)) : undefined;
    if (heading) {
      if (line.trim() !== heading[1]) hit('headings', line.trim(), heading[1]);
      found.add(heading[1]);
      out.push(heading[1]);
      continue;
    }

    // spelling + tech casing
    line = line.replace(/[A-Za-z]+/g, (w) => {
      const fix = MISSPELLINGS[w.toLowerCase()];
      if (fix) { const r = matchCase(fix, w); hit('spelling', w, r); return r; }
      const proper = TECH_CASE[w.toLowerCase()];
      if (!skipTech && proper && w !== proper) { hit('spelling', w, proper); return proper; }
      return w;
    });
    // grammar
    line = line.replace(/\b([A-Za-z]+)(\s+\1\b)+/gi, (m, w: string) => { hit('grammar', m, w); return w; });
    line = line.replace(/(?<![\w.'@])i(?![\w.'@])/g, () => { hit('grammar', 'i', 'I'); return 'I'; });
    line = line.replace(/\b(a|an)(\s+)([A-Za-z]+)/gi, (m, art: string, sp: string, word: string) => {
      const fixed = correctArticle(art, word);
      if (!fixed) return m;
      hit('grammar', m, fixed + sp + word);
      return fixed + sp + word;
    });
    line = line.replace(/([a-z]),([A-Za-z])/g, (m, a: string, b: string) => { hit('grammar', m, `${a}, ${b}`); return `${a}, ${b}`; });
    line = line.replace(/(\S) {2,}/g, '$1 ');
    // first-person pronouns: "I led" -> "led", "my team" -> "the team"
    if (!skipTech) {
      line = line.replace(/\bI\s+(?=[a-z])/g, (m) => { hit('pronouns', m.trim(), '(removed)'); return ''; });
      line = line.replace(/\bmy\b/gi, (m) => { hit('pronouns', m, 'the'); return matchCase('the', m); });
    }
    // "helped manage" -> "supported managing"
    line = line.replace(new RegExp(`\\bhelped\\s+(?:to\\s+)?(${Object.keys(GERUND).join('|')})\\b`, 'gi'), (m, v: string) => {
      const r = `supported ${GERUND[v.toLowerCase()]}`;
      hit('language', m, r);
      return r;
    });
    // professional wording
    for (const c of CASUAL) {
      const re = new RegExp(`\\b${escapeRe(c.phrase)}\\b\\s*`, 'gi');
      line = line.replace(re, (m) => {
        const trail = /\s$/.test(m) ? ' ' : '';
        if (c.phrase === 'very' || c.phrase === 'really') { hit('language', m.trim(), '(removed)'); return ''; }
        const r = matchCase(CASUAL_FIX[c.phrase] ?? c.alts[0], m.trim());
        hit('language', m.trim(), r);
        return r + trail;
      });
    }
    // bullets and capitalisation
    const isBullet = BULLET.test(line);
    let body = line.replace(BULLET, '');
    if (!skipTech && /^[a-z]/.test(body) && body.length > 3) { const w1 = body.split(' ')[0]; body = body[0].toUpperCase() + body.slice(1); hit('grammar', w1, body.split(' ')[0]); }
    if (seenDate && !isDateLine) {
      const t = fixTense(body, currentJob);
      if (t) { hit('tense', t.from, t.to); body = t.text; }
    }
    if (isBullet) {
      if (!/^\s*•\s/.test(line)) hit('bullets', line.trim().slice(0, 1), '•');
      line = '• ' + body;
    } else {
      line = body;
    }
    out.push(line);
  }

  let result = out.join('\n').replace(/\n{3,}/g, '\n\n').trim();

  // vary overused words: keep the first use, swap later uses for synonyms
  for (const r of analyzeWriting(result).repeated) {
    if (!r.alternatives.length) continue;
    let seen = 0;
    let idx = 0;
    result = result.replace(new RegExp(`\\b${escapeRe(r.word)}\\b`, 'gi'), (m) => {
      seen++;
      if (seen === 1) return m;
      const alt = matchCase(r.alternatives[idx++ % r.alternatives.length], m);
      hit('varied', m, alt);
      return alt;
    });
  }
  const notes: string[] = [...extraNotes];
  const stillRepeated = analyzeWriting(result).repeated;
  if (stillRepeated.length) {
    notes.push(`these words are still overused, vary your wording: ${stillRepeated.slice(0, 6).map((r) => `${r.word} (${r.count}x)`).join(', ')}`);
  }
  for (const s of ['WORK EXPERIENCE', 'EDUCATION', 'SKILLS']) {
    if (!found.has(s)) {
      notes.push(`add a "${s}" section with a clear heading; none was found`);
    }
  }
  if (missingKeywords.length) {
    notes.push(`add these job-description keywords only if they reflect your real experience: ${missingKeywords.slice(0, 10).join(', ')}`);
  }
  const changes = [
    { label: 'Spelling / casing fixes', count: count.spelling, details: det.spelling },
    { label: 'Grammar fixes', count: count.grammar, details: det.grammar },
    { label: 'Professional word swaps', count: count.language, details: det.language },
    { label: 'First-person wording removed', count: count.pronouns, details: det.pronouns },
    { label: 'Verb tense corrected', count: count.tense, details: det.tense },
    { label: 'Repeated words varied', count: count.varied, details: det.varied },
    { label: 'Headings standardized', count: count.headings, details: det.headings },
    { label: 'Bullets standardized', count: count.bullets, details: det.bullets },
  ].filter((c) => c.count > 0);
  return { text: result, changes, notes: notes.map((n) => n.charAt(0).toUpperCase() + n.slice(1)) };
}
