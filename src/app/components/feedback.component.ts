import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AtsCheckerService } from '../services/ats-checker.service';

@Component({
  selector: 'app-feedback',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="feedback" class="card" aria-labelledby="feedback-title">
      <h2 id="feedback-title"><span class="step" aria-hidden="true">5</span> Feedback</h2>

      @if (ats.result(); as r) {
        <h3>Section check</h3>
        <ul class="section-list">
          @for (s of r.sections; track s.name) {
            <li [class]="s.found ? 'tag tag-good' : 'tag tag-error'">
              <span aria-hidden="true">{{ s.found ? '✔' : '✖' }}</span>
              {{ s.name }}: {{ s.found ? 'found' : 'missing' }}
            </li>
          }
        </ul>

        <h3>Resume quality checks</h3>
        <ul class="q-list">
          @for (q of r.checks; track q.key) {
            <li>
              <div class="bar-head"><strong>{{ q.name }}</strong><span>{{ q.score }} / {{ q.max }}</span></div>
              <div class="bar thin" role="progressbar" [attr.aria-label]="q.name" aria-valuemin="0" [attr.aria-valuemax]="q.max" [attr.aria-valuenow]="q.score">
                <div class="bar-fill" [style.width.%]="(q.score / q.max) * 100" [style.background]="q.score >= q.max ? '#047857' : q.score * 2 > q.max ? '#F97316' : '#B91C1C'"></div>
              </div>
              <p class="muted">{{ q.note }}</p>
              @if (q.details; as ds) {
                @if (ds.length) { <ul class="q-details">@for (d of ds; track $index) { <li>{{ d }}</li> }</ul> }
              }
            </li>
          }
        </ul>

        <h3>Suggestions</h3>
        <ul class="suggestions">
          @for (s of r.suggestions; track s.text) {
            <li [class]="'sugg sugg-' + s.level">
              <span class="sugg-icon" aria-hidden="true">{{ s.level === 'good' ? '✔' : s.level === 'warning' ? '!' : '✖' }}</span>
              <span>
                <span class="visually-hidden">{{ s.level === 'good' ? 'Good: ' : s.level === 'warning' ? 'Warning: ' : 'Missing: ' }}</span>
                {{ s.text }}
              </span>
            </li>
          }
        </ul>

        @if (r.quantifiableExamples.length) {
          <p class="muted">Detected metrics: {{ r.quantifiableExamples.join(' · ') }}</p>
        }

        <p class="legend" aria-hidden="true">
          <span class="tag tag-good">Green: good</span>
          <span class="tag tag-warning">Orange: warning</span>
          <span class="tag tag-error">Red: missing</span>
        </p>
      } @else {
        <p class="muted">Suggestions will appear here after analysis.</p>
      }
    </section>
  `,
})
export class FeedbackComponent {
  readonly ats = inject(AtsCheckerService);
}
