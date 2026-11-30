import { ChangeDetectionStrategy, Component, ElementRef, ViewChild, inject, signal } from '@angular/core';
import { AtsCheckerService } from '../services/ats-checker.service';

@Component({
  selector: 'app-resume-upload',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section id="upload" class="card" aria-labelledby="upload-title">
      <h2 id="upload-title"><span class="step" aria-hidden="true">1</span> Upload Resume</h2>
      <p class="muted">Your file is processed in your browser. Nothing is uploaded to a server.</p>

      <div
        class="dropzone"
        [class.dragging]="dragging()"
        (dragover)="onDragOver($event)"
        (dragleave)="dragging.set(false)"
        (drop)="onDrop($event)"
      >
        <input
          #fileInput
          id="resume-file"
          type="file"
          class="file-input" hidden
          accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
          (change)="onFileChange($event)"
          aria-describedby="upload-help"
        />
        <button type="button" class="icon-btn" (click)="openPicker()" aria-label="Browse for a resume file"><svg width="40" height="40" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8">
          <path d="M12 16V4m0 0L7 9m5-5 5 5M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" stroke-linecap="round" stroke-linejoin="round" />
        </svg></button>
        <button type="button" class="btn btn-primary" (click)="openPicker()">Choose a file</button>
        <p id="upload-help">or drag and drop a <strong>.pdf</strong> or <strong>.docx</strong> file here (max 10 MB)</p>
      </div>

      <div role="status" aria-live="polite" class="status">
        @if (ats.parsing()) {
          <span class="spinner" aria-hidden="true"></span> Extracting text…
        } @else if (ats.fileName()) {
          <span class="ok">✅ Loaded <strong>{{ ats.fileName() }}</strong></span>
          <button type="button" class="btn btn-link" (click)="ats.clearResume(); reset()">Remove</button>
        }
      </div>
      @if (ats.parseError()) {
        <p class="alert" role="alert">❌ {{ ats.parseError() }}</p>
      }
    </section>
  `,
})
export class ResumeUploadComponent {
  readonly ats = inject(AtsCheckerService);
  readonly dragging = signal(false);
  @ViewChild('fileInput') fileInput!: ElementRef<HTMLInputElement>;

  onFileChange(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) this.ats.loadFile(file);
    (event.target as HTMLInputElement).value = '';
  }

  onDragOver(e: DragEvent) {
    e.preventDefault();
    this.dragging.set(true);
  }

  onDrop(e: DragEvent) {
    e.preventDefault();
    this.dragging.set(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) this.ats.loadFile(file);
  }

  openPicker() {
    this.fileInput.nativeElement.click();
  }

  reset() {
    if (this.fileInput) this.fileInput.nativeElement.value = '';
  }
}

