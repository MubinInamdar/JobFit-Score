import { Injectable, computed, signal } from '@angular/core';
import { QualityItem, checkQuality, matchJobTitle } from './quality-checks';
import { ImprovedResume, WritingReport, analyzeWriting, improveResume, writingSuggestions } from './writing-analysis';

export interface SectionCheck {
  name: string;
  found: boolean;
}

export interface Suggestion {
  level: 'good' | 'warning' | 'error';
  text: string;
}

export interface AtsResult {
  hasJd: boolean;
  writing: WritingReport;
  score: number;
  keywordScore: number;
  sectionScore: number;
  achievementScore: number;
  writingScore: number;
  titleScore: number;
  titleMax: number;
  qualityScore: number;
  quality: QualityItem[];
  checks: QualityItem[];
  matched: string[];
  missing: string[];
  sections: SectionCheck[];
  quantifiableCount: number;
  quantifiableExamples: string[];
  suggestions: Suggestion[];
}

const MAX_FILE_BYTES = 10 * 1024 * 1024;
export const WEIGHTS = { keywords: 30, title: 5, sections: 10, achievements: 10, writing: 20, quality: 25 };

const STOP_WORDS = new Set(
  (
    'a about above after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its just me more most my no nor not now of off on once only or other our out over own per same she should so some such than that the their them then there these they this those through to too under until up us very was we were what when where which while who whom why will with would you your ' +
      'able ability etc including include includes must looking join work works working team teams role roles company candidate candidates required requirements requirement responsibilities responsibility preferred plus years year experience strong good great excellent knowledge understanding using use used new will opportunity opportunities ideal responsible within across well like need needs seeking skills skill'
  ).split(/\s+/)
);

const SECTION_PATTERNS: { name: string; pattern: RegExp }[] = [
  {
    name: 'Work Experience',
    pattern: /\b(work experience|professional experience|employment history|work history|experience|employment)\b/i,
  },
  { name: 'Education', pattern: /\b(education|academic|qualifications?|degree|university|college)\b/i },
  { name: 'Skills', pattern: /\b(skills|technical skills|core competencies|competencies|technologies)\b/i },
];

@Injectable({ providedIn: 'root' })
export class AtsCheckerService {
  readonly fileName = signal('');
  readonly resumeText = signal('');
  readonly jobDescription = signal('');
  readonly parsing = signal(false);
  readonly parseError = signal('');
  readonly result = signal<AtsResult | null>(null);
  readonly improved = signal<ImprovedResume | null>(null);
  readonly improvedText = signal('');
  // Job description is optional: only a resume is required.
  readonly canAnalyze = computed(() => this.resumeText().trim().length > 0);

  // ---------- Parsing (client side) ----------

  async loadFile(file: File): Promise<void> {
    this.parseError.set('');
    const lower = file.name.toLowerCase();
    const isPdf = lower.endsWith('.pdf');
    const isDocx = lower.endsWith('.docx');
    if (!isPdf && !isDocx) {
      this.parseError.set('Unsupported file type. Please upload a .pdf or .docx file.');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      this.parseError.set('File is too large. Please upload a file smaller than 10 MB.');
      return;
    }
    this.parsing.set(true);
    try {
      const buffer = await file.arrayBuffer();
      const text = isPdf ? await this.parsePdf(buffer) : await this.parseDocx(buffer);
      const cleaned = text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
      if (!cleaned) {
        this.parseError.set(
          'No text could be extracted. The file may be a scanned image; try a text-based PDF or DOCX.'
        );
        this.resumeText.set('');
        this.fileName.set('');
        return;
      }
      this.fileName.set(file.name);
      this.resumeText.set(cleaned);
      this.result.set(null);
      this.improved.set(null);
    } catch (e) {
      console.error(e);
      this.parseError.set('Could not read this file. It may be corrupted or password protected.');
    } finally {
      this.parsing.set(false);
    }
  }

  clearResume(): void {
    this.fileName.set('');
    this.resumeText.set('');
    this.parseError.set('');
    this.result.set(null);
    this.improved.set(null);
    this.improvedText.set('');
  }

  private async parsePdf(buffer: ArrayBuffer): Promise<string> {
    const pdfjs = await import('pdfjs-dist');
    pdfjs.GlobalWorkerOptions.workerSrc = 'pdf.worker.min.mjs';
    const pdf = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise;
    const pages: string[] = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      // Read items in page order (top to bottom, left to right), not file order:
      // bullets and right-aligned dates are often stored separately in the PDF.
      const items = (content.items as any[])
        .filter((it) => 'str' in it && it.str !== '')
        .map((it) => ({ s: it.str as string, x: it.transform[4] as number, y: it.transform[5] as number, w: (it.width ?? 0) as number, size: Math.abs(it.transform[0]) || 10 }))
        .sort((a, b) => b.y - a.y);
      const rows: { y: number; items: typeof items }[] = [];
      for (const it of items) {
        const row = rows.find((r) => Math.abs(r.y - it.y) <= it.size * 0.45);
        if (row) row.items.push(it);
        else rows.push({ y: it.y, items: [it] });
      }
      rows.sort((a, b) => b.y - a.y);
      const lines: string[] = [];
      for (const row of rows) {
        row.items.sort((a, b) => a.x - b.x);
        let line = '';
        let lastEnd = 0;
        for (const it of row.items) {
          if (line && !/^\s/.test(it.s) && !/\s$/.test(line) && it.x - lastEnd > it.size * 0.18) line += ' ';
          line += it.s;
          lastEnd = it.x + it.w;
        }
        if (line.trim()) lines.push(line.trim().replace(/^[•●▪◦]\s*(?=\S)/, '• ').replace(/^[•●▪◦]$/, ''));
      }
      pages.push(this.reflow(lines));
    }
    return pages.join('\n\n');
  }

  /** Re-join visually wrapped lines (PDF) into the sentences/bullets they belong to. */
  private reflow(lines: string[]): string {
    const bullet = /^[•\-*▪●◦–]\s*/;
    const out: string[] = [];
    for (const l of lines) {
      if (!l) { out.push(''); continue; }
      const prev = out.length ? out[out.length - 1] : '';
      const isHeading = /^[A-Z][A-Z &/]{2,40}:?$/.test(l);
      const prevHeading = /^[A-Z][A-Z &/]{2,40}:?$/.test(prev);
      const continuation =
        prev && !bullet.test(l) && !isHeading && !prevHeading &&
        (/^[a-z(]/.test(l) || /[,;&/(-]$/.test(prev) || /\b(and|or|with|to|of|in|for|the|a|an)$/i.test(prev)) &&
        !/[.!?:]$/.test(prev);
      if (continuation) {
        out[out.length - 1] = /[a-z]-$/.test(prev) ? prev.slice(0, -1) + l : prev + ' ' + l;
      } else {
        out.push(l);
      }
    }
    return out.join('\n');
  }

  private async parseDocx(buffer: ArrayBuffer): Promise<string> {
    const mod: any = await import('mammoth');
    const api = mod.extractRawText ? mod : mod.default;
    const res = await api.extractRawText({ arrayBuffer: buffer });
    return res.value as string;
  }

  // ---------- Analysis ----------

  analyze(): AtsResult | null {
    const resume = this.resumeText();
    const jd = this.jobDescription();
    if (!resume.trim()) return null;
    const hasJd = jd.trim().length > 0;

    const keywords = hasJd ? this.extractKeywords(jd) : [];
    const resumeNorm = this.normalize(resume);
    const matched: string[] = [];
    const missing: string[] = [];
    for (const k of keywords) {
      (this.containsKeyword(resumeNorm, k) ? matched : missing).push(k);
    }
    const keywordRatio = keywords.length ? matched.length / keywords.length : 0;
    const keywordScore = Math.round(keywordRatio * WEIGHTS.keywords);

    const sections = SECTION_PATTERNS.map((s) => ({ name: s.name, found: this.hasSection(resume, s.pattern) }));
    const sectionScore = Math.round(
      (sections.filter((s) => s.found).length / sections.length) * WEIGHTS.sections
    );

    const quant = this.findQuantifiable(resume);
    const achievementScore = Math.round(Math.min(quant.count / 5, 1) * WEIGHTS.achievements);

    // Writing quality: spelling & grammar (10), professional tone (6), word variety (4)
    const writing = analyzeWriting(resume);
    const writingScore = Math.round(
      (writing.scores.spellingGrammar / 100) * 10 + (writing.scores.language / 100) * 6 + (writing.scores.repetition / 100) * 4
    );

    // Resume quality: length, summary, dates, tense, buzzwords, readability, links
    const quality = checkQuality(resume);
    const qualityScore = quality.reduce((a, q) => a + q.score, 0);

    // Job title match (only when a JD with a detectable title is given)
    const title = hasJd ? matchJobTitle(jd, resume) : null;
    const titleMax = title?.title ? title.max : 0;
    const titleScore = title?.title ? title.score : 0;
    const titleItem: QualityItem | null = title?.title ? { key: 'title', name: 'Job title match', score: title.score, max: title.max, note: title.note } : null;

    // Score = points earned / points available, so missing JD data never penalises the resume.
    const earned = (hasJd ? keywordScore : 0) + titleScore + sectionScore + achievementScore + writingScore + qualityScore;
    const possible = (hasJd ? WEIGHTS.keywords : 0) + titleMax + WEIGHTS.sections + WEIGHTS.achievements + WEIGHTS.writing + WEIGHTS.quality;
    const score = Math.min(100, Math.round((earned / possible) * 100));

    const extra: Suggestion[] = [];
    for (const q of [...(titleItem ? [titleItem] : []), ...quality]) {
      if (q.score < q.max) extra.push({ level: q.score * 2 <= q.max ? 'error' : 'warning', text: `${q.name}: ${q.note}${q.details?.length ? ' ' + q.details.slice(0, 3).join(' ') : ''}` });
    }

    const result: AtsResult = {
      hasJd,
      writing,
      score,
      keywordScore,
      sectionScore,
      achievementScore,
      writingScore,
      titleScore,
      titleMax,
      qualityScore,
      quality,
      checks: [...(titleItem ? [titleItem] : []), ...quality],
      matched,
      missing,
      sections,
      quantifiableCount: quant.count,
      quantifiableExamples: quant.examples,
      suggestions: [
        ...this.buildSuggestions(hasJd, keywordRatio, matched, missing, sections, quant.count, resume),
        ...writingSuggestions(writing),
        ...extra,
      ],
    };
    this.result.set(result);
    const notes: string[] = [];
    if (!/[\w.+-]+@[\w-]+\.[\w.]+/.test(resume)) notes.push('add your email and phone number as plain text at the top');
    if (quant.count < 5) notes.push('add measurable results (numbers, percentages, team sizes) to your bullets');
    for (const q of quality) {
      if (q.score < q.max && ['summary', 'dates', 'buzzwords', 'links', 'length'].includes(q.key)) notes.push(q.name.toLowerCase() + ': ' + q.note);
    }
    if (titleItem && titleItem.score < titleItem.max) notes.push(titleItem.note);
    // The ATS-friendly resume is generated only when the user asks for it.
    this.pending = { missing, notes };
    this.improved.set(null);
    this.improvedText.set('');
    return result;
  }

  private pending: { missing: string[]; notes: string[] } = { missing: [], notes: [] };

  /** Builds the ATS-friendly resume from the last analysis. Called when the user clicks "Generate". */
  generateResume(): void {
    const resume = this.resumeText();
    if (!resume.trim() || !this.result()) return;
    const improved = improveResume(resume, this.pending.missing, [...this.pending.notes]);
    const tenseAfter = checkQuality(improved.text).find((x) => x.key === 'tense');
    if (tenseAfter && tenseAfter.score < tenseAfter.max) improved.notes.push('Verb tense: ' + tenseAfter.note);
    this.improved.set(improved);
    this.improvedText.set(improved.text);
  }

  private normalize(text: string): string {
    return ' ' + text.toLowerCase().replace(/[^a-z0-9+#.\s/-]/g, ' ').replace(/\s+/g, ' ') + ' ';
  }

  private tokenize(text: string): string[] {
    const matches = text.toLowerCase().match(/[a-z][a-z0-9+#]*(?:[.\-/][a-z0-9+#]+)*/g) ?? [];
    return matches.map((m) => m.replace(/[.\-/]+$/, ''));
  }

  extractKeywords(jd: string, limit = 20): string[] {
    const tokens = this.tokenize(jd);
    const freq = new Map<string, { count: number; first: number }>();
    const add = (term: string, pos: number) => {
      const e = freq.get(term);
      if (e) e.count++;
      else freq.set(term, { count: 1, first: pos });
    };
    const isKeyword = (t: string) => t.length > 1 && !STOP_WORDS.has(t) && !/^\d+$/.test(t);

    tokens.forEach((t, i) => {
      if (isKeyword(t)) add(t, i);
    });
    // bigrams made of two keyword tokens, kept only when repeated
    for (let i = 0; i < tokens.length - 1; i++) {
      if (isKeyword(tokens[i]) && isKeyword(tokens[i + 1])) add(`${tokens[i]} ${tokens[i + 1]}`, i);
    }
    const entries = [...freq.entries()];
    const bigrams = entries.filter(([k, v]) => k.includes(' ') && v.count >= 2);
    const uni = entries.filter(([k]) => !k.includes(' '));
    // drop unigrams already covered by a chosen bigram with equal frequency
    const covered = new Set<string>();
    for (const [bg, v] of bigrams) {
      for (const part of bg.split(' ')) {
        if ((freq.get(part)?.count ?? 0) <= v.count) covered.add(part);
      }
    }
    const pool = [...bigrams, ...uni.filter(([k]) => !covered.has(k))];
    pool.sort((a, b) => b[1].count - a[1].count || a[1].first - b[1].first);
    return pool.slice(0, limit).map(([k]) => k);
  }

  private stem(word: string): string {
    return word.length > 4 ? word.replace(/(ing|ed|es|s)$/, '') : word;
  }

  private containsKeyword(resumeNorm: string, keyword: string): boolean {
    const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const parts = keyword.split(' ');
    const pattern = parts.map((p) => esc(this.stem(p)) + '[a-z]{0,4}').join('[\\s-]+');
    return new RegExp(`(?<![a-z0-9+#])${pattern}(?![a-z0-9+#])`, 'i').test(resumeNorm);
  }

  private hasSection(text: string, pattern: RegExp): boolean {
    // Prefer heading-like lines (short lines); fall back to presence in text.
    const lines = text.split(/\n/).map((l) => l.trim()).filter(Boolean);
    const heading = lines.some((l) => l.length <= 40 && pattern.test(l));
    return heading || pattern.test(text);
  }

  private findQuantifiable(text: string): { count: number; examples: string[] } {
    const re =
      /(?:[$€£₹]\s?\d[\d,.]*\s?(?:k|m|b|million|billion|lakhs?|crores?)?)|(?:\b\d[\d,.]*\s?(?:%|percent|x\b|k\b|m\b|\+))|(?:\b\d{2,}[\d,.]*\s+(?:users|customers|clients|projects|members|people|engineers|employees|requests|transactions|applications|systems|teams|hours|days|reduction|increase|improvement))/gi;
    const found = text.match(re) ?? [];
    const unique = [...new Set(found.map((f) => f.trim()))];
    return { count: unique.length, examples: unique.slice(0, 5) };
  }

  private buildSuggestions(
    hasJd: boolean,
    ratio: number,
    matched: string[],
    missing: string[],
    sections: SectionCheck[],
    quantCount: number,
    resume: string
  ): Suggestion[] {
    const out: Suggestion[] = [];
    const pct = Math.round(ratio * 100);
    if (!hasJd) {
      out.push({
        level: 'warning',
        text: 'Add a job description to get a more accurate score. This score only reflects resume sections, measurable achievements and writing quality.',
      });
    } else if (ratio >= 0.7) {
      out.push({ level: 'good', text: `Strong keyword alignment: ${pct}% of job description keywords appear in your resume.` });
    } else if (ratio >= 0.4) {
      out.push({
        level: 'warning',
        text: `Moderate keyword match (${pct}%). Work these missing terms in naturally where truthful: ${missing.slice(0, 6).join(', ')}.`,
      });
    } else {
      out.push({
        level: 'error',
        text: `Low keyword match (${pct}%). Tailor your resume to this role, especially: ${missing.slice(0, 8).join(', ')}.`,
      });
    }
    for (const s of sections) {
      if (!s.found) {
        out.push({
          level: 'error',
          text: `Missing section: add a clearly labelled "${s.name}" heading so ATS parsers can find it.`,
        });
      }
    }
    if (quantCount === 0) {
      out.push({
        level: 'error',
        text: 'No quantifiable achievements found. Add numbers, e.g. "Reduced load time by 35%" or "Led a team of 8".',
      });
    } else if (quantCount < 5) {
      out.push({
        level: 'warning',
        text: `Only ${quantCount} quantifiable achievement${quantCount === 1 ? '' : 's'} found. Aim for 5 or more metrics across your Work Experience.`,
      });
    } else {
      out.push({ level: 'good', text: `Great use of metrics: ${quantCount} quantifiable achievements detected.` });
    }
    const words = resume.split(/\s+/).filter(Boolean).length;
    if (words < 250) {
      out.push({ level: 'warning', text: `Your resume is short (${words} words). Add detail on roles, projects and impact.` });
    } else if (words > 1200) {
      out.push({ level: 'warning', text: `Your resume is long (${words} words). Consider trimming to 1-2 pages.` });
    }
    if (!/[\w.+-]+@[\w-]+\.[\w.]+/.test(resume)) {
      out.push({ level: 'warning', text: 'No email address detected. Include contact details in plain text, not in images or headers.' });
    }
    if (hasJd && matched.length && ratio >= 0.7 && sections.every((s) => s.found) && quantCount >= 5) {
      out.push({ level: 'good', text: 'Your resume is well optimized for this job. Proofread and submit with confidence.' });
    }
    return out;
  }
}
