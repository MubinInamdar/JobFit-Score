import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { AtsCheckerService, WEIGHTS } from '../services/ats-checker.service';

@Component({
  selector: 'app-score-display',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="results" class="card" aria-labelledby="results-title" tabindex="-1">
      <h2 id="results-title"><span class="step" aria-hidden="true">3</span> ATS Score Result</h2>

      @if (ats.result(); as r) {
        @if (!r.hasJd) {
          <p class="notice" role="status">&#9432; Add the job description to get a more accurate score. This score is based only on resume sections, measurable achievements and writing quality.</p>
        }
        <div class="score-grid">
          <figure class="gauge-wrap">
            <svg viewBox="0 0 220 220" role="img" [attr.aria-label]="'ATS score ' + r.score + ' out of 100, ' + label()">
              <circle cx="110" cy="110" r="90" fill="none" stroke="#E5E7EB" stroke-width="18" />
              <circle
                cx="110" cy="110" r="90" fill="none" [attr.stroke]="color()" stroke-width="18" stroke-linecap="round"
                [attr.stroke-dasharray]="circumference"
                [attr.stroke-dashoffset]="offset()"
                transform="rotate(-90 110 110)"
              />
              <text x="110" y="112" text-anchor="middle" class="gauge-num" fill="#111827">{{ shown() }}</text>
              <text x="110" y="140" text-anchor="middle" class="gauge-sub" fill="#374151">out of 100</text>
            </svg>
            <figcaption class="gauge-label" [style.color]="color()">{{ label() }}</figcaption>
          </figure>

          <div class="bars">
            <div class="bar-row">
              <div class="bar-head"><span>Overall ATS match</span><strong>{{ shown() }}%</strong></div>
              <div class="bar" role="progressbar" aria-label="Overall ATS match" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="r.score">
                <div class="bar-fill" [style.width.%]="shown()" [style.background]="color()"></div>
              </div>
            </div>
            @for (b of breakdown(); track b.name) {
              <div class="bar-row">
                <div class="bar-head"><span>{{ b.name }}</span><span>{{ b.value }} / {{ b.max }}</span></div>
                <div class="bar thin" role="progressbar" [attr.aria-label]="b.name" aria-valuemin="0" [attr.aria-valuemax]="b.max" [attr.aria-valuenow]="b.value">
                  <div class="bar-fill" [style.width.%]="(b.value / b.max) * 100" style="background:#1E3A8A"></div>
                </div>
              </div>
            }
          </div>
        </div>

        @if (r.hasJd) {
        <h3>Keyword match</h3>
        <div class="split-bar" role="img" [attr.aria-label]="r.matched.length + ' matched and ' + r.missing.length + ' missing keywords'">
          <div class="split-ok" [style.flex-grow]="r.matched.length || 0.0001">{{ r.matched.length ? r.matched.length + ' matched' : '' }}</div>
          <div class="split-miss" [style.flex-grow]="r.missing.length || 0.0001">{{ r.missing.length ? r.missing.length + ' missing' : '' }}</div>
        </div>
        <div class="kw-cols">
          <div>
            <h4>✅ Matched keywords</h4>
            <ul class="chips">
              @for (k of r.matched; track k) { <li class="chip chip-ok"><span aria-hidden="true">✅</span> {{ k }}</li> }
              @empty { <li class="muted">None</li> }
            </ul>
          </div>
          <div>
            <h4>❌ Missing keywords</h4>
            <ul class="chips">
              @for (k of r.missing; track k) { <li class="chip chip-miss"><span aria-hidden="true">❌</span> {{ k }}</li> }
              @empty { <li class="muted">None. Nice work!</li> }
            </ul>
          </div>
        </div>
        }
      } @else {
        <p class="muted">Your score will appear here after you upload a resume and press <strong>Analyze Resume</strong>.</p>
      }
    </section>
  `,
})
export class ScoreDisplayComponent {
  readonly ats = inject(AtsCheckerService);
  readonly circumference = 2 * Math.PI * 90;
  readonly shown = signal(0);

  readonly offset = computed(() => this.circumference * (1 - this.shown() / 100));
  readonly color = computed(() => {
    const s = this.ats.result()?.score ?? 0;
    return s >= 75 ? '#047857' : s >= 50 ? '#C2410C' : '#B91C1C';
  });
  readonly label = computed(() => {
    const s = this.ats.result()?.score ?? 0;
    return s >= 75 ? 'Excellent match' : s >= 50 ? 'Needs improvement' : 'Low match';
  });
  readonly breakdown = computed(() => {
    const r = this.ats.result();
    if (!r) return [];
    const rows: { name: string; value: number; max: number }[] = [];
    if (r.hasJd) rows.push({ name: 'Keyword match', value: r.keywordScore, max: WEIGHTS.keywords });
    if (r.titleMax) rows.push({ name: 'Job title match', value: r.titleScore, max: r.titleMax });
    rows.push(
      { name: 'Key sections', value: r.sectionScore, max: WEIGHTS.sections },
      { name: 'Quantifiable achievements', value: r.achievementScore, max: WEIGHTS.achievements },
      { name: 'Writing quality (spelling, grammar, tone, variety)', value: r.writingScore, max: WEIGHTS.writing },
      { name: 'Resume quality (length, summary, dates, tense, clichés, readability, links)', value: r.qualityScore, max: WEIGHTS.quality }
    );
    return rows;
  });

  private raf = 0;

  constructor() {
    effect(() => {
      const target = this.ats.result()?.score ?? 0;
      this.animateTo(target);
    });
  }

  private animateTo(target: number) {
    cancelAnimationFrame(this.raf);
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const from = this.shown();
    if (reduce || from === target) {
      this.shown.set(target);
      return;
    }
    const duration = 1400;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      this.shown.set(Math.round(from + (target - from) * eased));
      if (t < 1) this.raf = requestAnimationFrame(step);
    };
    this.raf = requestAnimationFrame(step);
  }
}

