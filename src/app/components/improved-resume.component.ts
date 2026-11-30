import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { AtsCheckerService } from '../services/ats-checker.service';
import { buildDocx, buildPdf } from '../services/resume-template';

@Component({
  selector: 'app-improved-resume',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="improved" class="card" aria-labelledby="improved-title">
      <h2 id="improved-title"><span class="step" aria-hidden="true">7</span> ATS-Optimized Resume</h2>
      @if (ats.improved(); as imp) {
        <p class="muted">We applied automatic fixes to your resume text. Review and edit it below, then download. Nothing extra is added to the resume itself; items that need your input are listed separately below.</p>
        <h3>What we changed</h3>
        <div class="change-list">
          @for (c of imp.changes; track c.label) {
            <details class="change">
              <summary><strong>{{ c.label }}</strong> <span class="chip chip-ok">{{ c.count }}</span></summary>
              <ul>@for (d of c.details; track $index) { <li><code>{{ d }}</code></li> }
                @if (c.count > c.details.length) { <li class="muted">…and {{ c.count - c.details.length }} more</li> }</ul>
            </details>
          } @empty { <p class="muted">No automatic changes were needed.</p> }
        </div>
        @if (imp.notes.length) {
          <div class="notice" role="note">
            <strong>To review manually (not added to your resume):</strong>
            <ul>@for (n of imp.notes; track n) { <li>{{ n }}</li> }</ul>
          </div>
        }
        <label for="improved-text" class="field-label">Edit your improved resume</label>
        <textarea id="improved-text" rows="18" [value]="ats.improvedText()" (input)="ats.improvedText.set($any($event.target).value)"></textarea>
        <div class="btn-row">
          <button type="button" class="btn btn-accent" [disabled]="busy()" (click)="downloadPdf()">Download PDF</button>
          <button type="button" class="btn btn-primary" [disabled]="busy()" (click)="downloadDocx()">Download DOCX</button>
          <button type="button" class="btn btn-link" (click)="downloadTxt()">Download .txt</button>
          <button type="button" class="btn btn-link" (click)="ats.improvedText.set(imp.text)">Reset to suggested version</button>
        </div>
        <p class="muted">Both downloads use the JobFit ATS template: one column, standard font (Calibri in DOCX, Helvetica in PDF), name and contact line at the top, clear uppercase section headings, simple bullets, and no tables, images or text boxes. PDFs keep real, selectable text. Re-upload the downloaded file to check the new score.</p>
      } @else if (ats.result()) {
        <div class="offer">
          <p><strong>Want an ATS-friendly version of your resume?</strong></p>
          <p class="muted">We can apply the fixes found above (spelling, grammar, wording, tense, headings) and give you a clean, single-column resume to edit and download as PDF or DOCX.</p>
          <button type="button" class="btn btn-accent" (click)="ats.generateResume()">Generate ATS Friendly Resume</button>
        </div>
      } @else {
        <p class="muted">Analyze your resume first. You can then generate an ATS-friendly version here.</p>
      }
    </section>
  `,
})
export class ImprovedResumeComponent {
  readonly ats = inject(AtsCheckerService);

  readonly busy = signal(false);

  async downloadDocx() {
    await this.run(async () => this.save(await buildDocx(this.ats.improvedText()), this.outName('docx')));
  }

  async downloadPdf() {
    await this.run(async () => this.save(await buildPdf(this.ats.improvedText()), this.outName('pdf')));
  }

  downloadTxt() {
    this.save(new Blob([this.ats.improvedText()], { type: 'text/plain;charset=utf-8' }), this.outName('txt'));
  }

  /** Uploaded file name + -JobFit + extension, e.g. John_CV.pdf -> John_CV-JobFit.pdf. */
  private outName(ext: string): string {
    const base = this.ats.fileName().replace(/\.[^.]+$/, '') || 'Resume';
    return `${base}-JobFit.${ext}`;
  }

  private async run(fn: () => Promise<void>) {
    this.busy.set(true);
    try { await fn(); } finally { this.busy.set(false); }
  }
  private save(blob: Blob, name: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
