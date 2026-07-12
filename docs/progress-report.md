# LAMAR Progress Report

Last updated: 2026-07-12

## Current Status

LAMAR is now a local-first Next.js application with Prisma/SQLite storage, structured profile management, reusable answer bank, question assistant, CV text import, and DOCX filling workflows.

The strongest working path today is:

1. Build or update the applicant profile.
2. Import CV text as evidence.
3. Maintain reusable answer-bank items.
4. Paste application questions and generate reviewed draft answers.
5. Upload a DOCX application form.
6. Use Smart Field Detection or placeholder filling.
7. Review, edit, approve, and generate a filled DOCX.

The app is still an MVP. It reduces repetitive work, but every generated answer and filled field must still be reviewed by the user.

## Completed Work

### Project Foundation

- Next.js TypeScript app in `apps/web`.
- Prisma + SQLite database in `packages/database`.
- Local-first database setup with `packages/database/prisma/dev.db`.
- Base app shell and navigation.
- Core business logic separated into packages:
  - `packages/core`
  - `packages/document`
  - `packages/ai`
  - `packages/database`

### Profile

- Profile is persisted in Prisma/SQLite.
- Supports structured editing for:
  - personal data
  - education
  - experience
  - projects
  - skills
  - preferences
- Uses Zod and React Hook Form validation.
- Profile data is converted into evidence/context for answer generation.

### Answer Bank

- CRUD UI and API for reusable answers.
- Category field and sensitive flag.
- Search and filters:
  - text query
  - category
  - sensitive-only
- Save-to-bank flow avoids duplicate question entries by updating matching items.

### Question Assistant

- Classifies questions into supported HR/application categories.
- Detects sensitive categories.
- Retrieves evidence from:
  - profile
  - CV documents
  - answer bank
- Generates draft answers without inventing unsupported personal facts.
- Persists draft answers in `GeneratedAnswer`.
- Supports approval flow.
- Supports per-question regeneration.
- Displays evidence more clearly.
- Can save approved answers to answer bank.

### CV Import

- Upload `.docx` CV.
- Extract raw text using `mammoth`.
- Preview raw text before save.
- Store CV text in `CvDocument`.
- Extract structured CV facts through the configured AI provider.
- Review extracted personal data, skills, education, experience, and projects before merge.
- Merge only user-reviewed facts into the local profile.

### Smart DOCX Field Detection

- Python worker in `workers/docx` using `python-docx`.
- Permanent worker setup:
  - `.venv-docx`
  - `workers/docx/requirements.txt`
  - `LAMAR_DOCX_PYTHON`
- Smart detection reads DOCX tables, cells, paragraphs, and checkbox-like fields.
- Detection supports key strategies:
  - same row next empty cell
  - next row empty cell
  - paragraph after colon
  - next empty paragraph
  - checkbox group
  - question followed by blank row
- Results include:
  - label text
  - mapped category/profile field
  - target location
  - detection strategy
  - confidence
  - sensitive marker
- Real applicant form testing was performed with:
  - `FORMULIR DATA PELAMAR BARU 2026.docx`
- Smart detection was tuned after real-form testing:
  - reduced the latest noisy candidate set from 94 to 51 meaningful targets
  - deduplicated physical cells represented multiple times by `python-docx` for merged Word cells
  - filtered header and section-title noise
  - added Indonesian HR question patterns
  - improved phone, birth place/date, relocation, legal, health, and reference detection
  - prioritizes specific HR question intent over generic aliases such as `perusahaan`
- Checkbox review now groups document options into one selectable field for:
  - gender
  - religion
  - marital status
  - vehicle ownership
- Selecting a checkbox option preserves its original DOCX target; only the approved option is checked during fill.
- Checkbox headings are suppressed as text fields when nearby checkbox options exist.
- Structured education/work-history sub-fields no longer receive duplicated full-section CV text as a suggested answer.
- Unsupported fields remain empty with low confidence instead of receiving invented or overly broad content.

### Template Persistence

- Added `TemplateDocument` model.
- Stores:
  - original DOCX bytes
  - mode: `smart` or `placeholder`
  - detected fields JSON
  - mappings JSON
  - placeholders JSON
- User can reopen saved template sessions without re-analyzing the original DOCX.
- Smart fill can now use `templateId` instead of requiring the DOCX upload again.

### Placeholder Filler

- Placeholder workflow added to `/templates`.
- Detects `{{placeholder}}` values from DOCX.
- Saves placeholder values in SQLite.
- Generates filled DOCX from the stored original template.
- Works alongside Smart Field Detection in the same Templates page.

### PDF Export

- Added PDF export endpoint using LibreOffice headless.
- If LibreOffice is missing, the API returns a clear fallback error.
- Current local environment does not have `libreoffice` or `soffice` installed.

### Template Workflow Stabilization

- Added soft archive support for template sessions with `archivedAt`.
- `GET /api/templates` now lists active sessions only.
- `DELETE /api/templates/:id` archives a template session instead of removing the stored DOCX immediately.
- Added `/templates/[id]` detail page for saved smart/placeholder sessions.
- Saved session lists now include open and archive actions.
- Smart fill UI now shows review warnings for:
  - approved sensitive fields
  - approved low-confidence fields
  - pending sensitive fields
  - pending low-confidence fields
  - unmapped fields
  - empty answers
- Smart fill asks for confirmation before generating DOCX with approved sensitive or low-confidence fields.
- Placeholder fill warns before rendering empty placeholder values.
- Placeholder DOCX filling now explicitly uses double-curly delimiters (`{{placeholder}}`) to match the documented template format.

## Verification Completed

### Visual Evidence

The screenshots below are generated by the browser-driven Gemini E2E flow, not hand-built mockups.

CV facts reviewed and merged into the profile:

![CV profile merge](assets/screenshots/cv-profile-merged.png)

Smart DOCX detection with logical checkbox groups:

![Grouped checkbox review](assets/screenshots/smart-docx-checkbox-review.png)

Approved review state and successful fill result:

![Approved review state](assets/screenshots/smart-docx-approved-review.png)

![Filled result](assets/screenshots/smart-docx-filled-result.png)

Latest verified commands:

```bash
pnpm docx:smoke
pnpm typecheck
pnpm lint
pnpm test
pnpm build
pnpm prisma:deploy
LAMAR_E2E_AI_PROVIDER=gemini pnpm exec playwright test e2e/visual-form-fill-gemini.spec.ts
```

Latest test status:

- Smart DOCX enrichment regression tests passing.
- Smart DOCX representative smoke test passing.
- Real DOCX CLI analyze/fill tested.
- Real DOCX API smart-detect/smart-fill tested.
- Production build passing.
- Browser-driven Gemini visual E2E passing (`1 passed`).

Real DOCX API test results:

- Input: `FORMULIR DATA PELAMAR BARU 2026.docx`
- Smart detection output: 51 deduplicated candidates, with checkbox options consolidated into logical UI groups.
- Session persistence worked.
- Smart fill from `templateId` worked without re-upload.
- Filled output was validated by reading the generated DOCX and checking expected values.

## Important Local Setup

Create `.env` from `.env.example`.

Required for local SQLite:

```env
DATABASE_URL="file:./dev.db"
AI_PROVIDER="mock"
```

Required for Smart DOCX worker:

```env
LAMAR_DOCX_PYTHON=".venv-docx/bin/python"
```

Set up the worker:

```bash
python3 -m venv .venv-docx
.venv-docx/bin/pip install -r workers/docx/requirements.txt
```

Run database migrations:

```bash
pnpm prisma:deploy
```

Run the app:

```bash
pnpm dev
```

## Known Gaps

### Smart Detection Quality

Smart detection is usable on the sample applicant form, but not perfect.

Known limitations:

- repeated education/work-experience rows are detected as fields, but not yet mapped into structured repeatable profile sections
- some low-confidence fields intentionally require manual review
- very complex merged-cell layouts may still need additional heuristics

### Template Workflow

Template sessions are persisted, but workflow can be improved:

- no dedicated detail page per template session yet
- no explicit delete/archive UI for template sessions yet
- no mapping presets per company/form type yet
- no visual DOCX preview; only table-style field preview
- no side-by-side original/filled comparison

### AI Provider

The provider abstraction supports mock, Gemini, OpenAI, and Ollama configuration. Gemini is exercised by the live visual E2E flow.

Remaining work:

- richer safe-context minimization diagnostics
- broader provider error-state coverage
- additional contract tests for every concrete provider

### CV Import

DOCX CV fact extraction and user-reviewed profile merge are implemented.

Remaining work:

- stronger duplicate detection across repeated imports
- PDF CV extraction

### DOCX/PDF

Not done yet:

- installing and validating LibreOffice in the target environment
- user-facing setup checklist for missing LibreOffice
- storing generated output history
- DOCX placeholder mismatch reporting

### Tests

Current tests cover core logic and API basics.

Needed next:

- PDF export fallback test
- Playwright test for `/templates`
- fixture-based test using a sanitized representative DOCX

## Priority Backlog

### P0: Stabilize Template Workflows

1. Add a sanitized, redistributable DOCX fixture for CI.
2. Add deterministic non-live Playwright coverage for `/templates`.
3. Add PDF export fallback test.

### P1: Improve Real Form Accuracy

1. Expand field aliases for Indonesian applicant forms.
2. Add repeatable-section mapping for:
   - education rows
   - courses/training
   - family rows
   - language/software skills
   - work history
   - references
3. Improve merged-cell handling in Python worker.
4. Add confidence scoring based on form section context.

### P2: CV Extraction to Profile

1. Add AI extraction proposal from `CvDocument.rawText`.
2. Show editable structured facts.
3. Allow user to confirm and merge facts into profile.
4. Never auto-save extracted sensitive fields without review.

### P3: Real AI Provider

1. Add provider configuration in Settings.
2. Implement one real provider first.
3. Enforce small-context retrieval per question.
4. Validate AI JSON output with Zod.
5. Add graceful provider-error states.

### P4: PDF Export Readiness

1. Install LibreOffice in the deployment/dev target.
2. Verify `LIBREOFFICE_BIN`.
3. Add automated fallback test.
4. Add user-facing setup message in Settings or Templates.

## Product Rules to Preserve

- Do not invent personal facts.
- Sensitive fields require review.
- Generated answers remain editable.
- No auto-submit behavior.
- Store locally by default.
- Do not send full CV/profile to AI unless necessary.
- Prefer evidence-backed answers over confident unsupported text.
- Preserve DOCX layout; do not rebuild complex forms manually.

## Current Commit Baseline

Recent commits:

- `c021249 feat: persist template filling workflows`
- `7f11f5f feat: add smart DOCX field detection`
- `1c85131 feat: persist question drafts and import CV text`
- `fd58ca8 feat: complete profile and answer bank workflows`
- `116062a feat: scaffold local-first LAMAR MVP`

The private DOCX files used for manual and local E2E testing are intentionally not committed:

```txt
CV_Mohammad_Noor_Wahid_Sushikun.docx
FORMULIR DATA PELAMAR BARU 2026.docx
```

Keep sample applicant forms out of commits unless they are sanitized and explicitly intended as test fixtures.
