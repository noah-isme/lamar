# AGENTS.md

## Project Name

**LAMAR (Logic Assistant for Matching Application Responses)**

A local-first application that helps users fill repetitive job application documents and answer HR/application questions using a structured personal profile, CV context, reusable answer bank, and AI-assisted drafting.

The first target use case is a `.docx` job applicant form containing:
- personal data fields,
- table-based form layouts,
- checkbox-style fields,
- repeated HR questions,
- long-form written answers,
- company-specific application questions.

This project must be designed for human-reviewed assistance, not blind automation.

---

## 1. Core Problem

The user repeatedly receives application forms in `.docx`, Google Docs, PDF-like layouts, or template documents. Filling them manually is slow because the data is often repeated:

- full name,
- contact information,
- education,
- work experience,
- technical skills,
- project history,
- availability,
- expected salary,
- willingness to relocate,
- legal/health/work-status questions.

The bigger problem is not only filling simple personal data. Many forms contain narrative questions that require context from:
- the user's CV,
- previous answers,
- project experience,
- job description,
- company-specific context,
- personal work preferences.

Copy-pasting manually wastes time and creates inconsistent answers. A browser extension alone is not the best first solution because many forms are not normal HTML forms. Some are `.docx` files opened inside Google Docs, which are difficult to manipulate safely from a browser content script.

---

## 2. Product Goal

Build an application that can:

1. Store a structured applicant profile.
2. Import or parse a CV.
3. Maintain a reusable answer bank for recurring HR/application questions.
4. Read or accept questions from application forms.
5. Generate draft answers based only on available profile/CV/answer-bank data.
6. Classify answers by confidence and sensitivity.
7. Require user review before inserting or exporting answers.
8. Generate a filled `.docx` document from a template or mapped fields.
9. Optionally export the final document to PDF.
10. Later, support browser form filling as a separate extension module.

---

## 3. Non-Goals for the First Version

Do **not** build these in the first MVP:

- fully autonomous browser agent,
- auto-submit application forms,
- automatic login to third-party websites,
- direct Google Docs DOM manipulation,
- multi-website browser automation,
- complex PDF editing,
- storage of passwords, tokens, national ID images, or bank details,
- cloud sync for sensitive data,
- scraping private websites without explicit user action.

The first version must focus on reliable document/question assistance, not flashy automation.

---

## 4. Primary User Flow

### Flow A: Build Personal Profile

1. User opens the app.
2. User creates or updates profile sections:
   - personal information,
   - education,
   - work experience,
   - project experience,
   - technical skills,
   - preferred roles,
   - salary expectation,
   - availability,
   - relocation preference,
   - legal/work-status answers,
   - health-related answers if the user voluntarily adds them.
3. App stores the profile locally or in a local database.

### Flow B: Import CV

1. User uploads a CV file.
2. App extracts text from the CV.
3. App proposes structured data:
   - name,
   - headline,
   - skills,
   - experience,
   - projects,
   - education.
4. User reviews and confirms the extracted data.
5. Confirmed data is saved into the profile/knowledge base.

### Flow C: Answer Application Questions

1. User pastes questions or uploads a `.docx` form.
2. App extracts questions or accepts manually pasted questions.
3. App classifies each question.
4. App searches profile, CV facts, and answer bank.
5. App generates a draft answer.
6. App shows:
   - question,
   - draft answer,
   - source/evidence,
   - confidence level,
   - sensitivity level,
   - editable answer field.
7. User edits or approves each answer.
8. Approved answer can be saved to the answer bank.

### Flow D: Generate Filled Document

1. User uploads a `.docx` template.
2. App detects placeholders or mapped questions.
3. User maps answers to placeholders or document fields.
4. App generates a new `.docx`.
5. Optional: app exports the `.docx` to PDF.

---

## 5. Core Rules for the Agent

Codex must follow these rules when implementing this project.

### 5.1 Human-in-the-Loop Rule

Never auto-submit, auto-send, or finalize sensitive documents without user review.

All AI-generated answers must be editable before export.

### 5.2 No Hallucinated Personal Facts

The app must not invent personal facts.

If there is no source in the profile, CV, or answer bank, mark the answer as:

```txt
Needs user input
```

or:

```txt
Low confidence
```

Do not generate definitive claims such as:
- "I have never been sick,"
- "I have no legal history,"
- "I am not under contract,"
- "I am willing to relocate,"
unless the user has explicitly stored or confirmed that information.

### 5.3 Sensitive Data Gate

Questions related to these categories must require manual confirmation:

- health history,
- legal/police/criminal-related questions,
- marital/family status,
- salary expectation,
- relocation,
- current employment/contract status,
- national ID/passport/SIM/license numbers,
- religion,
- emergency contacts,
- address,
- disability or medical condition.

For sensitive questions:
- generate a cautious draft only when data exists,
- show a warning badge,
- require explicit user approval,
- do not save new sensitive information unless the user confirms.

### 5.4 Evidence-Based Answering

Every generated answer should include internal metadata:

```ts
type AnswerEvidence = {
  sourceType: "profile" | "cv" | "answer_bank" | "job_description" | "manual";
  sourceId?: string;
  summary: string;
};
```

The UI should show a simple user-facing explanation such as:

```txt
Based on: CV project section and saved answer bank.
```

### 5.5 Confidence Levels

Use three confidence levels:

```ts
type ConfidenceLevel = "high" | "medium" | "low";
```

Suggested behavior:

- `high`: answer is directly supported by stored profile or answer bank.
- `medium`: answer is inferred from related CV/profile information.
- `low`: insufficient information, needs user input.

### 5.6 Privacy-First Rule

Default to local-first storage.

Do not send the entire CV/profile to an AI provider if only a small relevant context is needed.

Before calling an AI provider, retrieve only the relevant context for the question.

### 5.7 No Browser Extension in MVP

Do not start with a browser extension. The first implementation is a web app.

The browser extension can be planned later as a separate package:

```txt
apps/extension
```

Initial app:

```txt
apps/web
```

### 5.8 Keep DOCX Layout Stable

For `.docx` generation, prefer placeholder-based templates.

Do not attempt to reconstruct complex Word layouts from scratch unless necessary.

Preferred approach:
- user creates placeholders inside a `.docx`,
- app replaces placeholders,
- app preserves original layout.

---

## 6. Question Classification Logic

Create a classifier that identifies question intent.

Example categories:

```ts
type QuestionCategory =
  | "personal_data"
  | "education"
  | "work_experience"
  | "project_experience"
  | "technical_skill"
  | "availability"
  | "salary_expectation"
  | "relocation"
  | "current_employment"
  | "contract_status"
  | "part_time_work"
  | "legal_history"
  | "health_history"
  | "company_history"
  | "motivation"
  | "strength_weakness"
  | "reference_contact"
  | "other";
```

Example mapping:

```txt
"Have you ever applied to this company before?"
=> company_history

"Are you currently applying to another company?"
=> current_employment

"Are you under contract with your current employer?"
=> contract_status

"Do you have any part-time job?"
=> part_time_work

"Have you ever had serious illness or intensive care?"
=> health_history

"Have you ever dealt with the police?"
=> legal_history

"Are you willing to be assigned outside the city?"
=> relocation

"When can you start working?"
=> availability
```

Sensitive categories:

```ts
const SENSITIVE_CATEGORIES: QuestionCategory[] = [
  "legal_history",
  "health_history",
  "salary_expectation",
  "relocation",
  "current_employment",
  "contract_status",
  "part_time_work",
  "reference_contact",
  "personal_data"
];
```

---

## 7. Answer Generation Logic

The answer-generation pipeline must follow this order:

```txt
Input question
↓
Normalize question
↓
Classify question category
↓
Detect sensitivity
↓
Retrieve relevant profile/CV/answer-bank context
↓
Check if enough data exists
↓
Generate answer draft
↓
Assign confidence
↓
Attach evidence
↓
Show to user for review
↓
Allow edit/approval
↓
Save approved answer if user chooses
```

Pseudo-code:

```ts
async function generateDraftAnswer(question: string) {
  const normalized = normalizeQuestion(question);
  const category = classifyQuestion(normalized);
  const isSensitive = isSensitiveCategory(category);

  const context = await retrieveRelevantContext({
    question: normalized,
    category
  });

  if (!context.hasEnoughEvidence) {
    return {
      question,
      category,
      sensitivity: isSensitive ? "sensitive" : "normal",
      confidence: "low",
      answer: "",
      status: "needs_user_input",
      evidence: []
    };
  }

  const draft = await ai.generateAnswer({
    question: normalized,
    category,
    context: context.items,
    instruction: "Answer only using the provided context. Do not invent personal facts."
  });

  return {
    question,
    category,
    sensitivity: isSensitive ? "sensitive" : "normal",
    confidence: context.confidence,
    answer: draft,
    status: isSensitive ? "requires_user_review" : "draft_ready",
    evidence: context.evidence
  };
}
```

---

## 8. Example Safe Default Answers

These are examples only. Do not hard-code as truth unless the user confirms them.

### Company Application History

Question:

```txt
Have you ever applied to this company before? When and for what position?
```

Possible answer if confirmed:

```txt
I have not previously applied to this company.
```

### Current Applications

Question:

```txt
Are you currently applying to other companies? For what position?
```

Possible answer:

```txt
I am currently open to opportunities that match my background in IT, especially roles such as Web Developer, IT Staff, or Software Developer.
```

### Contract Status

Question:

```txt
Are you currently bound by a contract with another company?
```

Possible answer if confirmed:

```txt
I am not currently bound by an employment contract with another company.
```

### Part-Time Work

Question:

```txt
Do you currently have a part-time job? Where and in what role?
```

Possible answer if confirmed:

```txt
I do not currently have a part-time job.
```

### Legal History

Question:

```txt
Have you ever dealt with the police due to a specific action?
```

Possible answer if confirmed:

```txt
I have never dealt with the police due to a specific legal matter.
```

### Relocation

Question:

```txt
If accepted, are you willing to work outside the city?
```

Possible answer:

```txt
I am willing to work outside the city as long as it aligns with the company's needs and the agreed work conditions.
```

### Availability

Question:

```txt
If accepted, when can you start working?
```

Possible answer:

```txt
I can start working as soon as possible after being accepted and completing the required administrative process.
```

---

## 9. Recommended Tech Stack

### Frontend

Use:

```txt
Next.js
TypeScript
Tailwind CSS
shadcn/ui
React Hook Form
Zod
TanStack Query
```

Reason:
- Next.js is suitable for a full-stack MVP.
- TypeScript reduces schema and data-mapping errors.
- Tailwind + shadcn/ui helps build clean forms quickly.
- React Hook Form + Zod are useful for profile forms and validation.
- TanStack Query helps manage server state cleanly.

### Backend

Use:

```txt
Next.js Route Handlers
Prisma
SQLite for local/dev
PostgreSQL later for production
```

Reason:
- SQLite is enough for local-first MVP.
- Prisma makes schema iteration easier.
- PostgreSQL can be adopted later if the app becomes cloud-based.

### AI Provider Layer

Create an abstraction:

```ts
interface AiProvider {
  generateAnswer(input: GenerateAnswerInput): Promise<GenerateAnswerResult>;
  extractCvFacts(input: ExtractCvFactsInput): Promise<ExtractCvFactsResult>;
  classifyQuestion(input: ClassifyQuestionInput): Promise<ClassifyQuestionResult>;
}
```

Initial provider options:

```txt
Gemini API
OpenAI API
Ollama local model
```

The app must not be tightly coupled to one AI vendor.

### Document Processing

Use:

```txt
docxtemplater
pizzip
mammoth
LibreOffice headless
```

Purpose:
- `docxtemplater`: replace placeholders in `.docx`.
- `pizzip`: read and write `.docx` archives.
- `mammoth`: extract readable text from `.docx`.
- `LibreOffice headless`: optional DOCX to PDF export.

### File Handling

Use:

```txt
uploadthing or local file input for later
native File API for MVP
```

For MVP, prefer local upload and immediate processing.

### Testing

Use:

```txt
Vitest
React Testing Library
Playwright
MSW
```

Test areas:
- question classification,
- sensitive category detection,
- answer generation fallback,
- profile CRUD,
- answer bank matching,
- DOCX placeholder replacement.

---

## 10. Suggested Project Structure

```txt
docanswer-assistant/
├─ AGENTS.md
├─ README.md
├─ package.json
├─ apps/
│  ├─ web/
│  │  ├─ app/
│  │  │  ├─ page.tsx
│  │  │  ├─ profile/
│  │  │  ├─ cv/
│  │  │  ├─ questions/
│  │  │  ├─ templates/
│  │  │  └─ api/
│  │  ├─ components/
│  │  ├─ lib/
│  │  └─ tests/
│  └─ extension/
│     └─ README.md
├─ packages/
│  ├─ core/
│  │  ├─ classification/
│  │  ├─ answer-generation/
│  │  ├─ sensitivity/
│  │  ├─ evidence/
│  │  └─ schemas/
│  ├─ document/
│  │  ├─ docx-extract.ts
│  │  ├─ docx-template.ts
│  │  └─ pdf-export.ts
│  ├─ ai/
│  │  ├─ provider.ts
│  │  ├─ gemini.ts
│  │  ├─ openai.ts
│  │  └─ ollama.ts
│  └─ database/
│     ├─ prisma/
│     └─ seed.ts
└─ docs/
   ├─ product-requirements.md
   ├─ privacy-model.md
   └─ roadmap.md
```

If using a simpler non-monorepo MVP, start with:

```txt
src/
├─ app/
├─ components/
├─ lib/
│  ├─ ai/
│  ├─ classification/
│  ├─ document/
│  ├─ profile/
│  └─ answer-bank/
└─ prisma/
```

Do not over-engineer too early.

---

## 11. Database Models

Use Prisma models similar to this.

```prisma
model Profile {
  id        String   @id @default(cuid())
  fullName  String?
  headline  String?
  email     String?
  phone     String?
  address   String?
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt

  education       Education[]
  experiences     Experience[]
  projects        Project[]
  skills          Skill[]
  preferences     Preference?
  answerBankItems AnswerBankItem[]
  cvDocuments     CvDocument[]
}

model Education {
  id          String   @id @default(cuid())
  profileId   String
  institution String
  degree      String?
  major       String?
  startYear   Int?
  endYear     Int?
  profile     Profile  @relation(fields: [profileId], references: [id])
}

model Experience {
  id          String   @id @default(cuid())
  profileId   String
  company     String
  role        String
  description String?
  startDate   DateTime?
  endDate     DateTime?
  profile     Profile @relation(fields: [profileId], references: [id])
}

model Project {
  id          String   @id @default(cuid())
  profileId   String
  name        String
  description String?
  techStack   String?
  role        String?
  profile     Profile @relation(fields: [profileId], references: [id])
}

model Skill {
  id        String @id @default(cuid())
  profileId String
  name      String
  category  String?
  profile   Profile @relation(fields: [profileId], references: [id])
}

model Preference {
  id                  String @id @default(cuid())
  profileId            String @unique
  expectedSalary        String?
  availability          String?
  relocationPreference  String?
  currentEmployment     String?
  contractStatus        String?
  partTimeStatus        String?
  profile               Profile @relation(fields: [profileId], references: [id])
}

model AnswerBankItem {
  id         String   @id @default(cuid())
  profileId  String
  question   String
  answer     String
  category   String
  isSensitive Boolean @default(false)
  createdAt  DateTime @default(now())
  updatedAt  DateTime @updatedAt
  profile    Profile @relation(fields: [profileId], references: [id])
}

model CvDocument {
  id          String   @id @default(cuid())
  profileId   String
  fileName    String
  rawText     String
  extractedJson Json?
  createdAt   DateTime @default(now())
  profile     Profile @relation(fields: [profileId], references: [id])
}

model GeneratedAnswer {
  id          String   @id @default(cuid())
  question    String
  answer      String
  category    String
  confidence  String
  sensitivity String
  evidenceJson Json?
  approved    Boolean @default(false)
  createdAt   DateTime @default(now())
}
```

---

## 12. UI Pages

### `/`

Dashboard:
- profile completion status,
- recent questions,
- recent templates,
- quick action buttons.

### `/profile`

Profile editor:
- personal information,
- education,
- experience,
- projects,
- skills,
- preferences,
- sensitive answers.

### `/cv`

CV import page:
- upload CV,
- extract text,
- preview extracted facts,
- confirm save.

### `/questions`

Question assistant:
- paste questions,
- upload document,
- generate draft answers,
- show confidence,
- show sensitivity warning,
- edit/approve answers.

### `/answer-bank`

Reusable answers:
- list saved Q&A,
- edit answer,
- tag category,
- mark sensitive.

### `/templates`

DOCX template filler:
- upload template,
- detect placeholders,
- map answers,
- generate `.docx`.

### `/settings`

Settings:
- AI provider,
- local/cloud mode,
- privacy options,
- export/import profile data.

---

## 13. UX Rules

### 13.1 Always Show Review State

Each generated answer should have a visible state:

```txt
Draft
Needs user input
Requires review
Approved
```

### 13.2 Use Confidence Badges

Show badges:

```txt
High confidence
Medium confidence
Low confidence
```

### 13.3 Use Sensitivity Badges

Show badges:

```txt
Sensitive
Personal data
Requires confirmation
```

### 13.4 Never Hide Uncertainty

If the app is unsure, say so clearly.

Good:

```txt
No confirmed data found. Please enter your answer manually.
```

Bad:

```txt
I assume you are not currently under contract.
```

### 13.5 Make Editing Fast

Generated answers must appear in editable textareas.

The user should be able to:
- approve,
- edit,
- regenerate,
- save to answer bank,
- copy answer.

---

## 14. AI Prompting Guidelines

### System Instruction for Answer Generation

Use this as the base system prompt for AI calls:

```txt
You are an application form answer assistant.

Generate concise, professional, truthful answers for job application forms.

Rules:
- Use only the provided user profile, CV facts, answer bank, and job context.
- Do not invent personal facts.
- If information is missing, return NEEDS_USER_INPUT.
- For sensitive questions, be cautious and require user review.
- Keep answers formal, clear, and suitable for HR documents.
- Do not include unnecessary explanations in the final answer.
```

### Input Format

```json
{
  "question": "If accepted, when can you start working?",
  "category": "availability",
  "context": [
    {
      "sourceType": "profile",
      "summary": "User prefers to start as soon as possible after administrative process."
    }
  ],
  "language": "en"
}
```

### Output Format

```json
{
  "answer": "I can start working as soon as possible after being accepted and completing the required administrative process.",
  "confidence": "high",
  "requiresUserReview": false,
  "evidence": [
    {
      "sourceType": "profile",
      "summary": "Availability preference from user profile."
    }
  ]
}
```

For Indonesian forms, allow answer language to be Indonesian.

---

## 15. Document Template Rules

### Placeholder Format

Use double curly braces:

```txt
{{full_name}}
{{position_applied}}
{{birth_place}}
{{birth_date}}
{{gender_male}}
{{gender_female}}
{{religion_islam}}
{{marital_single}}
{{availability_answer}}
```

### Checkbox Values

Use text symbols:

```txt
☑
☐
```

Example:

```json
{
  "gender_male": "☑",
  "gender_female": "☐"
}
```

## Smart Field Detection Mode

The application must support filling `.docx` forms without requiring placeholders.

Placeholder-based templates are useful only when the user controls the document. However, real company application forms often already contain fixed labels, tables, blank cells, checkbox groups, and question rows. The app must therefore implement a label-based smart detection mode.

### Goal

Detect answer areas from existing document labels and questions.

Examples:

- `NAMA LENGKAP` should map to `profile.fullName`.
- `TEMPAT LAHIR` should map to `profile.birthPlace`.
- `TANGGAL LAHIR` should map to `profile.birthDate`.
- `No. KTP` should map to `profile.idNumber`.
- `BILA DITERIMA, KAPAN ANDA DAPAT MULAI BEKERJA?` should map to the `availability` answer category.

The user should not be forced to manually edit every template and insert placeholders.

### Detection Pipeline

```txt
Upload DOCX
↓
Extract document structure
↓
Detect tables, rows, cells, paragraphs, checkboxes
↓
Find label/question candidates
↓
Find nearby empty answer targets
↓
Map label/question to profile field or answer category
↓
Generate suggested values
↓
Show preview and confidence
↓
Require user approval
↓
Fill document
↓
Export DOCX/PDF
Document Structure Extraction

The app must extract structured blocks, not plain text only.

Suggested model:

type DocumentBlock =
  | TableBlock
  | ParagraphBlock;

type TableBlock = {
  type: "table";
  tableIndex: number;
  rows: TableRow[];
};

type TableRow = {
  rowIndex: number;
  cells: TableCell[];
};

type TableCell = {
  cellIndex: number;
  text: string;
  isEmpty: boolean;
  location: DocumentLocation;
};

type ParagraphBlock = {
  type: "paragraph";
  paragraphIndex: number;
  text: string;
  isEmpty: boolean;
  location: DocumentLocation;
};

type DocumentLocation = {
  blockType: "table" | "paragraph";
  tableIndex?: number;
  rowIndex?: number;
  cellIndex?: number;
  paragraphIndex?: number;
};
Field Candidate Detection

Create field candidates from labels and nearby blanks.

type FieldCandidate = {
  id: string;
  labelText: string;
  normalizedLabel: string;
  category: QuestionCategory | ProfileFieldKey;
  answerTarget: DocumentLocation;
  detectionStrategy:
    | "same_row_next_empty_cell"
    | "next_row_empty_cell"
    | "paragraph_after_colon"
    | "next_empty_paragraph"
    | "checkbox_group"
    | "question_followed_by_blank_row";
  confidence: "high" | "medium" | "low";
  isSensitive: boolean;
};
Detection Strategies

Implement these strategies in order:

Same-row next empty cell
Cell A: NAMA LENGKAP
Cell B: empty
=> fill Cell B
Next-row empty cell
Row 1: Question text
Row 2: empty
=> fill Row 2
Paragraph after colon
Nama Lengkap:
=> append answer after colon
Next empty paragraph
Question paragraph
Empty paragraph
=> fill empty paragraph
Checkbox group
□ LAKI-LAKI
□ PEREMPUAN
=> replace selected option with ☑
Multi-label row
TEMPAT | empty | TANGGAL | empty
=> fill each empty cell based on nearest label
Field Mapping

Use alias-based matching first.

const FIELD_ALIASES = {
  fullName: ["nama lengkap", "nama pelamar", "full name"],
  birthPlace: ["tempat lahir", "place of birth"],
  birthDate: ["tanggal lahir", "tgl lahir", "date of birth"],
  idNumber: ["no ktp", "nomor ktp", "nik", "identity number"],
  addressKtp: ["alamat ktp"],
  addressDomicile: ["alamat domisili"],
  phone: ["no hp", "nomor hp", "phone", "mobile number"],
  email: ["email", "alamat email"],
  availability: [
    "kapan anda dapat mulai bekerja",
    "when can you start working"
  ],
  relocation: [
    "bersediakah anda bertugas keluar kota",
    "bersedia ditempatkan",
    "relocation"
  ],
  legalHistory: [
    "berurusan dengan polisi",
    "legal matter",
    "criminal record"
  ],
  healthHistory: [
    "sakit keras",
    "perawatan intensif",
    "serious illness"
  ]
};

If alias matching fails, use semantic matching through the AI provider, but require preview before filling.

Smart Fill Rules
Do not require placeholders for smart detection mode.
Never fill low-confidence fields automatically.
Always show detected fields before writing to the document.
Sensitive fields must require explicit confirmation.
If no answer target is found, mark the field as unmapped.
If multiple possible targets exist, show alternatives to the user.
Preserve the original document layout as much as possible.
Prefer filling empty cells or empty paragraphs instead of rewriting labels.
Preview Requirement

Before generating the final document, show a mapping table:

Detected Label | Mapped Field | Suggested Answer | Target Location | Confidence | Status

The user must be able to:

approve,
edit answer,
change mapping,
skip field,
save answer to answer bank.
Fallback Behavior

If smart detection fails, offer these fallback options:

manual mapping,
placeholder mode,
copy answer only,
export detected questions without filling the document.
Implementation Recommendation

For .docx structure manipulation, prefer using a document-processing service with python-docx because it can inspect and modify tables, rows, cells, and paragraphs more directly than plain text extraction.

The Next.js app can call an internal API route or local Python worker for document analysis and filling.

Keep this logic separated:

document extraction ≠ field mapping ≠ answer generation ≠ document writing

### DOCX Generation

Use `docxtemplater` and preserve the original layout.

Do not rebuild the form layout manually in HTML unless the user explicitly chooses HTML/PDF mode.

---

## 16. MVP Milestones

### Milestone 1: Project Setup

Tasks:
- create Next.js TypeScript project,
- install Tailwind and shadcn/ui,
- install Prisma with SQLite,
- create base layout,
- create dashboard,
- create profile model and form,
- add basic tests.

Acceptance criteria:
- app runs locally,
- profile can be created and edited,
- data persists in SQLite,
- tests pass.

### Milestone 2: Answer Bank

Tasks:
- create answer bank model,
- add CRUD UI,
- add category field,
- add sensitive flag,
- add search/filter.

Acceptance criteria:
- user can save reusable answers,
- user can search answers by question/category,
- sensitive answers are visibly marked.

### Milestone 3: Question Assistant

Tasks:
- implement question input page,
- implement classifier,
- implement sensitive category detection,
- implement context retrieval,
- implement mock AI provider first,
- display draft answers with confidence and evidence.

Acceptance criteria:
- app can classify common HR questions,
- sensitive questions require review,
- missing data returns needs-user-input,
- no fake personal facts are generated.

### Milestone 4: AI Provider Integration

Tasks:
- create AI provider interface,
- add Gemini/OpenAI/Ollama provider option,
- add environment variable support,
- add safe context minimization.

Acceptance criteria:
- provider can be switched from settings/env,
- AI output follows JSON schema,
- app handles provider errors gracefully.

### Milestone 5: CV Import

Tasks:
- upload CV,
- extract text from `.docx` and PDF if possible,
- use AI to propose structured facts,
- allow user review before saving.

Acceptance criteria:
- CV text can be extracted,
- extracted facts are editable,
- confirmed facts can update profile/project/skill sections.

### Milestone 6: DOCX Template Filling

Tasks:
- upload `.docx` template,
- detect placeholders,
- map profile/answers to placeholders,
- generate filled `.docx`.

Acceptance criteria:
- original layout is preserved,
- placeholders are replaced correctly,
- generated document downloads successfully.

### Milestone 7: PDF Export

Tasks:
- convert generated `.docx` to PDF using LibreOffice headless,
- add fallback if LibreOffice is not available.

Acceptance criteria:
- user can export PDF when LibreOffice is installed,
- app shows helpful setup message when missing.

### Milestone 8: Browser Extension Planning Only

Tasks:
- create design doc for future extension,
- no implementation required yet.

Acceptance criteria:
- document explains how extension will scan HTML forms,
- extension must use preview-before-apply behavior,
- no auto-submit.

---

## 17. Development Commands

Suggested commands:

```bash
pnpm install
pnpm dev
pnpm lint
pnpm test
pnpm build
pnpm prisma migrate dev
pnpm prisma studio
```

If not using pnpm, use npm consistently.

---

## 18. Environment Variables

Example:

```env
DATABASE_URL="file:./dev.db"

AI_PROVIDER="mock"
GEMINI_API_KEY=""
OPENAI_API_KEY=""
OLLAMA_BASE_URL="http://localhost:11434"
```

Rules:
- default provider must be `mock`,
- never require a paid AI key for initial local development,
- never commit real API keys.

---

## 19. Testing Requirements

Implement tests for:

### Classification

- legal question => `legal_history`
- health question => `health_history`
- availability question => `availability`
- relocation question => `relocation`
- skill question => `technical_skill`

### Sensitivity

- legal and health must be sensitive,
- availability may require review depending on user preference,
- technical skill is usually not sensitive.

### Answer Generation

- missing context returns `needs_user_input`,
- answer bank match returns high confidence,
- CV-derived answer returns medium/high confidence depending on match,
- sensitive answer requires review.

### DOCX Replacement

- placeholders are detected,
- values are replaced,
- checkbox values work,
- output file is created.

---

## 20. Coding Standards

- Use TypeScript strictly.
- Use Zod schemas for AI output validation.
- Keep business logic outside React components.
- Keep AI provider code isolated in `lib/ai` or `packages/ai`.
- Do not mix document parsing logic with UI components.
- Use small, testable functions.
- Prefer explicit status values over booleans when state can grow.
- Add comments only where logic is non-obvious.
- Avoid premature abstraction, but keep clear boundaries.

---

## 21. Error Handling

The app must handle:

- unsupported file type,
- failed document parsing,
- missing AI API key,
- invalid AI JSON response,
- empty profile,
- no evidence found,
- DOCX placeholder mismatch,
- PDF export dependency missing.

User-facing errors should be clear and actionable.

Example:

```txt
No matching profile data found for this question. Please write the answer manually or add this information to your profile.
```

---

## 22. Security and Privacy

- Keep profile data local by default.
- Do not log full CV text in production logs.
- Do not expose API keys to the client.
- Do not send unnecessary profile fields to AI providers.
- Allow user to export and delete all stored data.
- Mark sensitive fields clearly.
- Do not store sensitive answers silently.
- Do not enable telemetry by default.

---

## 23. Future Extension Module

Only after the web app works, build a browser extension.

Future extension flow:

```txt
User opens online form
↓
Extension scans visible input fields
↓
Extension sends field labels to local app
↓
Local app suggests values
↓
User reviews suggestions
↓
User clicks Apply
↓
Extension fills fields
↓
User submits manually
```

Rules:
- no auto-submit,
- no password field filling,
- no hidden field manipulation,
- no background submission,
- preview required.

---

## 24. Definition of Done for MVP

The MVP is complete when:

1. User can create a profile.
2. User can add projects, skills, and preferences.
3. User can save reusable answer-bank items.
4. User can paste application questions.
5. App generates draft answers with category, confidence, sensitivity, and evidence.
6. Sensitive or unsupported questions require manual confirmation.
7. User can edit and approve answers.
8. User can fill a `.docx` template with approved data.
9. Generated `.docx` can be downloaded.
10. Tests cover the main logic.

---

## 25. Important Implementation Reminder

This app is not an autonomous agent that makes decisions for the user.

It is a careful assistant that reduces repetitive work while keeping the user in control.

When in doubt, choose:
- transparency over automation,
- review over auto-fill,
- local-first over cloud-first,
- evidence over assumption,
- simple reliable workflow over complex agent behavior.
