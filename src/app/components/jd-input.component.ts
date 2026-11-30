import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { AtsCheckerService } from '../services/ats-checker.service';

@Component({
  selector: 'app-jd-input',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="jd" class="card" aria-labelledby="jd-title">
      <h2 id="jd-title"><span class="step" aria-hidden="true">2</span> Job Description <span class="optional">(optional)</span></h2>
      <label for="jd-text" class="field-label">Paste the job description (optional)</label>
      <textarea
        id="jd-text"
        rows="10"
        placeholder="Paste the full job description here…"
        [value]="ats.jobDescription()"
        (input)="ats.jobDescription.set($any($event.target).value)"
        aria-describedby="jd-hint"
      ></textarea>
      <p id="jd-hint" class="muted">{{ wordCount() }} words. Add one for a more accurate, keyword-based score.</p>

      <button type="button" class="btn btn-accent" [disabled]="!ats.canAnalyze()" (click)="analyze()">
        Analyze Resume
      </button>
      @if (hint()) {
        <p class="muted" role="status">{{ hint() }}</p>
      }
    </section>
  `,
})
export class JDInputComponent {
  readonly ats = inject(AtsCheckerService);
  readonly analyzed = output<void>();

  wordCount() {
    return this.ats.jobDescription().split(/\s+/).filter(Boolean).length;
  }

  hint() {
    const noResume = !this.ats.resumeText();
    const noJd = !this.ats.jobDescription().trim();
    return noResume ? 'Upload a resume to enable analysis.' : noJd ? 'No job description added. You can still analyze, but adding one gives a more accurate score.' : '';
  }

  analyze() {
    if (this.ats.analyze()) this.analyzed.emit();
  }
}

