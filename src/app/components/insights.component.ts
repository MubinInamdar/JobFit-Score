import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AtsCheckerService, WEIGHTS } from '../services/ats-checker.service';

@Component({
  selector: 'app-insights',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="insights" class="card" aria-labelledby="insights-title">
      <h2 id="insights-title"><span class="step" aria-hidden="true">4</span> Visual Insights</h2>

      @if (radar(); as rd) {
        <div class="charts-grid">
          <figure class="chart">
            <figcaption><h3>Resume strength radar</h3></figcaption>
            <svg class="radar-svg" viewBox="-120 -10 540 320" role="img" [attr.aria-label]="'Radar chart. ' + rd.summary">
              @for (ring of rd.rings; track $index) {
                <polygon [attr.points]="ring" fill="none" stroke="#D1D5DB" stroke-width="1" />
              }
              @for (s of rd.spokes; track s.label) {
                <line x1="150" y1="150" [attr.x2]="s.ex" [attr.y2]="s.ey" stroke="#D1D5DB" />
              }
              <polygon class="radar-area" [attr.points]="rd.poly" fill="rgba(30,58,138,.25)" stroke="#1E3A8A" stroke-width="2.5" />
              @for (s of rd.spokes; track s.label) {
                <circle [attr.cx]="s.px" [attr.cy]="s.py" r="4.5" fill="#F97316" stroke="#fff" stroke-width="1.5" />
                <text [attr.x]="s.lx" [attr.y]="s.ly" [attr.text-anchor]="s.anchor" font-size="12" fill="#111827" font-weight="600">{{ s.label }} {{ s.value }}%</text>
              }
            </svg>
            <ul class="radar-legend">
              @for (s of rd.spokes; track s.label) { <li><span>{{ s.label }}</span> <strong>{{ s.value }}%</strong></li> }
            </ul>
          </figure>

          @if (kw(); as k) {
            <figure class="chart">
              <figcaption><h3>Keyword coverage</h3></figcaption>
              <svg viewBox="0 0 200 200" role="img" [attr.aria-label]="k.matched + ' of ' + k.total + ' job keywords found, ' + k.pct + ' percent'">
                <circle cx="100" cy="100" r="70" fill="none" stroke="#B91C1C" stroke-width="24" />
                <circle class="donut-arc" cx="100" cy="100" r="70" fill="none" stroke="#047857" stroke-width="24"
                  [attr.stroke-dasharray]="k.arc + ' ' + C" transform="rotate(-90 100 100)" />
                <text x="100" y="105" text-anchor="middle" font-size="34" font-weight="800" fill="#111827">{{ k.pct }}%</text>
                <text x="100" y="126" text-anchor="middle" font-size="12" fill="#374151">keywords found</text>
              </svg>
              <p class="legend-inline"><span class="dot dot-ok"></span> {{ k.matched }} matched <span class="dot dot-bad"></span> {{ k.total - k.matched }} missing</p>
            </figure>
          }
        </div>

        <div class="charts-grid">
          <div class="chart">
            <h3>Issues found by category</h3>
            @for (b of issueBars(); track b.label) {
              <div class="hbar">
                <span class="hbar-label">{{ b.label }}</span>
                <div class="hbar-track"><div class="hbar-fill" [style.width.%]="b.pct" [style.background]="b.color"></div></div>
                <strong class="hbar-val">{{ b.count }}</strong>
              </div>
            }
          </div>

          <div class="chart">
            <h3>Most repeated words</h3>
            @for (b of repeatBars(); track b.label) {
              <div class="hbar">
                <span class="hbar-label">{{ b.label }}</span>
                <div class="hbar-track"><div class="hbar-fill" [style.width.%]="b.pct" [style.background]="b.count >= 6 ? '#B91C1C' : '#F97316'"></div></div>
                <strong class="hbar-val">{{ b.count }}x</strong>
              </div>
            } @empty {
              <p class="muted">No words are overused. Good variety.</p>
            }
          </div>
        </div>

        <div class="chart">
          <h3>Quality scores</h3>
          <p class="muted">Each bar is a 0-100 summary: your overall ATS score, the resume quality checks, and the three writing scores. Green is 75 or more, orange is 50-74 and red is below 50.</p>
          @for (b of qualityBars(); track b.label) {
            <div class="hbar">
              <span class="hbar-label">{{ b.label }}</span>
              <div class="hbar-track" role="progressbar" [attr.aria-label]="b.label" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="b.count">
                <div class="hbar-fill" [style.width.%]="b.count" [style.background]="b.count >= 75 ? '#047857' : b.count >= 50 ? '#F97316' : '#B91C1C'"></div>
              </div>
              <strong class="hbar-val">{{ b.count }}</strong>
            </div>
          }
        </div>
      } @else {
        <p class="muted">Charts will appear after analysis.</p>
      }
    </section>
  `,
})
export class InsightsComponent {
  readonly ats = inject(AtsCheckerService);
  readonly C = 2 * Math.PI * 70;

  readonly radar = computed(() => {
    const r = this.ats.result();
    if (!r) return null;
    const axes: { label: string; value: number }[] = [];
    if (r.hasJd) axes.push({ label: 'Keywords', value: Math.round((r.keywordScore / WEIGHTS.keywords) * 100) });
    axes.push(
      { label: 'Sections', value: Math.round((r.sectionScore / WEIGHTS.sections) * 100) },
      { label: 'Achievements', value: Math.round((r.achievementScore / WEIGHTS.achievements) * 100) },
      { label: 'Resume quality', value: Math.round((r.qualityScore / WEIGHTS.quality) * 100) },
      { label: 'Spelling & grammar', value: r.writing.scores.spellingGrammar },
      { label: 'Professional tone', value: r.writing.scores.language },
      { label: 'Word variety', value: r.writing.scores.repetition }
    );
    const n = axes.length;
    const pt = (i: number, v: number, rad = 100) => {
      const a = -Math.PI / 2 + (2 * Math.PI * i) / n;
      return { x: 150 + ((rad * v) / 100) * Math.cos(a), y: 150 + ((rad * v) / 100) * Math.sin(a), cos: Math.cos(a) };
    };
    const f = (p: { x: number; y: number }) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
    const rings = [25, 50, 75, 100].map((v) => axes.map((_, i) => f(pt(i, v))).join(' '));
    const poly = axes.map((a, i) => f(pt(i, a.value))).join(' ');
    const spokes = axes.map((a, i) => {
      const p = pt(i, a.value);
      const e = pt(i, 100);
      const l = pt(i, 100, 120);
      return {
        label: a.label, value: a.value, px: p.x, py: p.y, ex: e.x, ey: e.y, lx: l.x, ly: l.y + 4,
        anchor: l.cos > 0.2 ? 'start' : l.cos < -0.2 ? 'end' : 'middle',
      };
    });
    return { rings, poly, spokes, summary: axes.map((a) => `${a.label} ${a.value} percent`).join(', ') };
  });

  readonly kw = computed(() => {
    const r = this.ats.result();
    if (!r || !r.hasJd) return null;
    const total = r.matched.length + r.missing.length;
    if (!total) return null;
    return { matched: r.matched.length, total, pct: Math.round((r.matched.length / total) * 100), arc: (r.matched.length / total) * this.C };
  });

  readonly issueBars = computed(() => {
    const w = this.ats.result()?.writing;
    if (!w) return [];
    const rows = [
      { label: 'Spelling', count: w.spelling, color: '#B91C1C' },
      { label: 'Grammar', count: w.grammar, color: '#F97316' },
      { label: 'Style / casing', count: w.style, color: '#1E3A8A' },
      { label: 'Casual wording', count: w.casualTotal, color: '#9A3412' },
      { label: 'Overused words', count: w.repeated.length, color: '#6B21A8' },
    ];
    const max = Math.max(1, ...rows.map((x) => x.count));
    return rows.map((x) => ({ ...x, pct: (x.count / max) * 100 }));
  });

  readonly repeatBars = computed(() => {
    const w = this.ats.result()?.writing;
    if (!w) return [];
    const max = Math.max(1, ...w.repeated.map((x) => x.count));
    return w.repeated.slice(0, 8).map((x) => ({ label: x.word, count: x.count, pct: (x.count / max) * 100 }));
  });

  readonly qualityBars = computed(() => {
    const r = this.ats.result();
    if (!r) return [];
    const rows = [
      { label: 'Overall ATS score', count: r.score },
      { label: 'Resume quality', count: Math.round((r.qualityScore / WEIGHTS.quality) * 100) },
      { label: 'Spelling & grammar', count: r.writing.scores.spellingGrammar },
      { label: 'Professional tone', count: r.writing.scores.language },
      { label: 'Word variety', count: r.writing.scores.repetition },
    ];
    return rows.map((x) => ({ ...x }));
  });
}
