# JobFit Score

*Optimize your resume for ATS Success.*

A fully client-side ATS resume checker built with Angular 19. No backend, no database. Resume parsing (pdf.js for PDF, mammoth for DOCX) and scoring all run in the browser.

## Features
- Upload `.pdf` / `.docx` (drag and drop supported) and preview extracted text
- Paste a job description; keywords are extracted and compared with the resume
- Score out of 100: 60 keyword match, 20 key sections (Work Experience, Education, Skills), 20 quantifiable achievements
- Animated radial gauge, progress bars, matched/missing keywords, suggestions
- WCAG-minded: skip link, labels, focus styles, ARIA roles, reduced-motion support, high-contrast palette

## Structure
- `src/app/services/ats-checker.service.ts` - `AtsCheckerService` (parsing, keywords, scoring)
- `src/app/components/` - `ResumeUploadComponent`, `JDInputComponent`, `ScoreDisplayComponent`, `FeedbackComponent`

## Develop
```bash
npm install
npm start          # http://localhost:4200
```

## Build
```bash
npx ng build --configuration production
```
Output: `dist/jobfit-score` (index.html at the root of that folder).

## Deploy to Vercel
1. Build locally to verify: `ng build --configuration production`.
2. Push the project to GitHub (`git init`, `git add .`, `git commit`, `git remote add origin ...`, `git push`).
3. In Vercel choose **Add New > Project** and import the GitHub repo.
4. Project settings (already provided in `vercel.json`, verify they match):
   - Framework Preset: Angular
   - Build Command: `ng build --configuration production`
   - Output Directory: `dist/jobfit-score`
   - Install Command: `npm install`
5. Deploy. Every push to the main branch redeploys automatically.

`vercel.json` also rewrites all routes to `index.html`.
