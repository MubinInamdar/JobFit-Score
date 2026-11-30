import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AtsCheckerService } from '../services/ats-checker.service';

@Component({
  selector: 'app-writing-review',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="writing" class="card" aria-labelledby="writing-title">
      <h2 id="writing-title"><span class="step" aria-hidden="true">6</span> Writing Review</h2>
      @if (ats.result(); as r) {
        <h3>Spelling, grammar and style</h3>
        @if (r.writing.issues.length) {
          <div class="table-wrap" tabindex="0" role="region" aria-label="Spelling and grammar issues">
            <table>
              <caption class="visually-hidden">Spelling and grammar issues</caption>
              <thead><tr><th scope="col">Type</th><th scope="col">Found</th><th scope="col">Suggestion</th><th scope="col">Where</th></tr></thead>
              <tbody>
                @for (i of r.writing.issues; track $index) {
                  <tr>
                    <td><span [class]="'tag tag-' + (i.type === 'spelling' ? 'error' : i.type === 'grammar' ? 'warning' : 'good')">{{ i.type }}</span></td>
                    <td data-label="Found"><code>{{ i.found }}</code></td>
                    <td data-label="Suggestion">{{ i.suggestion }}</td>
                    <td class="muted">{{ i.context }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        } @else {
          <p class="ok">✅ No spelling or grammar problems detected. Automated checks are limited, so proofread once more.</p>
        }

        <h3>Casual words → professional alternatives</h3>
        @if (r.writing.casual.length) {
          <ul class="alt-list">
            @for (c of r.writing.casual; track c.phrase) {
              <li><span class="chip chip-miss">{{ c.phrase }} ({{ c.count }}x)</span> <span aria-hidden="true">→</span><span class="visually-hidden">replace with</span>
                @for (a of c.alternatives; track a) { <span class="chip chip-ok">{{ a }}</span> }</li>
            }
          </ul>
        } @else {
          <p class="ok">✅ Your wording already sounds professional.</p>
        }

        <h3>Repeated words</h3>
        @if (r.writing.repeated.length) {
          <ul class="alt-list">
            @for (w of r.writing.repeated; track w.word) {
              <li><span class="chip chip-miss">{{ w.word }} ({{ w.count }}x)</span>
                @if (w.alternatives.length) { <span aria-hidden="true">→ try</span><span class="visually-hidden">try</span> @for (a of w.alternatives; track a) { <span class="chip chip-ok">{{ a }}</span> } }
                @else { <span class="muted">Use synonyms or rephrase some of these sentences.</span> }</li>
            }
          </ul>
        } @else {
          <p class="ok">✅ No overused words found.</p>
        }
      } @else {
        <p class="muted">Writing feedback will appear after analysis.</p>
      }
    </section>
  `,
})
export class WritingReviewComponent {
  readonly ats = inject(AtsCheckerService);
}
