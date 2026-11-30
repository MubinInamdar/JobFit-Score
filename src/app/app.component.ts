import { Component, HostListener, signal } from '@angular/core';
import { ResumeUploadComponent } from './components/resume-upload.component';
import { JDInputComponent } from './components/jd-input.component';
import { ScoreDisplayComponent } from './components/score-display.component';
import { FeedbackComponent } from './components/feedback.component';
import { InsightsComponent } from './components/insights.component';
import { WritingReviewComponent } from './components/writing-review.component';
import { ImprovedResumeComponent } from './components/improved-resume.component';

@Component({
  selector: 'app-root',
  imports: [
    ResumeUploadComponent, JDInputComponent, ScoreDisplayComponent, FeedbackComponent,
    InsightsComponent, WritingReviewComponent, ImprovedResumeComponent,
  ],
  templateUrl: './app.component.html',
})
export class AppComponent {
  readonly nav = [
    { id: 'home', label: 'Home' },
    { id: 'upload', label: 'Upload Resume' },
    { id: 'jd', label: 'JD Input' },
    { id: 'results', label: 'Results' },
    { id: 'improved', label: 'Improved Resume' },
  ];

  readonly year = new Date().getFullYear();
  readonly menuOpen = signal(false);

  toggleMenu() {
    this.menuOpen.update((v) => !v);
    document.body.classList.toggle('menu-lock', this.menuOpen());
  }

  @HostListener('document:keydown.escape')
  closeMenu() {
    if (!this.menuOpen()) return;
    this.menuOpen.set(false);
    document.body.classList.remove('menu-lock');
  }

  @HostListener('window:resize')
  onResize() {
    if (window.innerWidth > 900) this.closeMenu();
  }

  go(event: unknown, id: string) {
    (event as Event | undefined)?.preventDefault?.();
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '-1');
    el.focus({ preventScroll: true });
  }
}
