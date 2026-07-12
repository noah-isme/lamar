import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { access, mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { generateDraftAnswer, type ConfidenceLevel, type KnowledgeItem, type QuestionCategory } from "@lamar/core";
import type { getDefaultProfile, listAnswerBankItems, listCvDocuments } from "@lamar/database";

const execFileAsync = promisify(execFile);

export type DocumentLocation = {
  blockType: "table" | "paragraph";
  blockIndex: number;
  rowIndex?: number | null;
  cellIndex?: number | null;
  paragraphIndex?: number | null;
  checkboxIndex?: number | null;
};

export type SmartAnswerTarget = {
  location: DocumentLocation;
  mode: "replace" | "append_after_colon" | "checkbox";
};

export type SmartFieldCandidate = {
  id: string;
  labelText: string;
  normalizedLabel: string;
  category: QuestionCategory | ProfileFieldKey;
  answerTarget: SmartAnswerTarget;
  detectionStrategy:
    | "same_row_next_empty_cell"
    | "next_row_empty_cell"
    | "paragraph_after_colon"
    | "next_empty_paragraph"
    | "checkbox_group"
    | "question_followed_by_blank_row";
  confidence: ConfidenceLevel;
  isSensitive: boolean;
};

export type SmartFieldSuggestionStatus = "ready" | "requires_confirmation" | "needs_user_input" | "skipped";

export type SmartFieldSuggestion = SmartFieldCandidate & {
  suggestedAnswer: string;
  status: SmartFieldSuggestionStatus;
  evidence: Array<{
    sourceType: "profile" | "cv" | "answer_bank" | "job_description" | "manual";
    sourceId?: string;
    summary: string;
  }>;
};

export type SmartFillMapping = {
  id: string;
  answer: string;
  approved: boolean;
  skipped?: boolean;
  answerTarget: SmartAnswerTarget;
};

export type ProfileFieldKey =
  | "positionApplied"
  | "fullName"
  | "birthPlace"
  | "birthDate"
  | "gender"
  | "religion"
  | "maritalStatus"
  | "vehicleOwnership"
  | "drivingLicense"
  | "idNumber"
  | "addressKtp"
  | "addressDomicile"
  | "address"
  | "phone"
  | "email";

const QUESTION_CATEGORIES = new Set<string>([
  "personal_data",
  "education",
  "work_experience",
  "project_experience",
  "technical_skill",
  "availability",
  "salary_expectation",
  "relocation",
  "current_employment",
  "contract_status",
  "part_time_work",
  "legal_history",
  "health_history",
  "company_history",
  "motivation",
  "strength_weakness",
  "reference_contact",
  "other"
]);

const UNSAFE_BULK_SUGGESTION_CATEGORIES = new Set<string>([
  "education",
  "work_experience",
  "project_experience",
  "reference_contact"
]);

type WorkerAnalyzeResult = {
  blocks: unknown[];
  candidates: SmartFieldCandidate[];
};

type WorkerFillResult = {
  filledCount: number;
};

type ProfileRecord = Awaited<ReturnType<typeof getDefaultProfile>>;
type AnswerBankItems = Awaited<ReturnType<typeof listAnswerBankItems>>;
type CvDocuments = Awaited<ReturnType<typeof listCvDocuments>>;

function isQuestionCategory(category: string): category is QuestionCategory {
  return QUESTION_CATEGORIES.has(category);
}

async function resolveWorkerPath() {
  const candidates = [
    path.resolve(process.cwd(), "workers/docx/smart_fields.py"),
    path.resolve(process.cwd(), "../../workers/docx/smart_fields.py")
  ];

  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // Try the next common workspace cwd.
    }
  }

  throw new Error("Smart DOCX worker not found.");
}

async function resolvePythonBin() {
  const configured = process.env.LAMAR_DOCX_PYTHON || "python3";

  if (path.isAbsolute(configured) || !configured.includes(path.sep)) {
    return configured;
  }

  const candidates = [path.resolve(process.cwd(), configured), path.resolve(process.cwd(), "../..", configured)];
  for (const candidate of candidates) {
    try {
      await access(candidate);
      return candidate;
    } catch {
      // Try the next common workspace cwd.
    }
  }

  return configured;
}

async function runWorker<T>(args: string[]): Promise<T> {
  const workerPath = await resolveWorkerPath();

  try {
    const pythonBin = await resolvePythonBin();
    const { stdout } = await execFileAsync(pythonBin, [workerPath, ...args], {
      maxBuffer: 20 * 1024 * 1024
    });
    return JSON.parse(stdout) as T;
  } catch (error) {
    const stderr = typeof error === "object" && error && "stderr" in error ? String(error.stderr) : "";
    const stdout = typeof error === "object" && error && "stdout" in error ? String(error.stdout) : "";
    const details = stderr || stdout || (error instanceof Error ? error.message : "Unknown worker error.");
    throw new Error(details);
  }
}

async function writeTempFile(prefix: string, fileName: string, bytes: Buffer) {
  const dir = path.join(tmpdir(), "lamar-smart-docx");
  await mkdir(dir, { recursive: true });
  const safeName = fileName.replace(/[^\w.-]/g, "_");
  const filePath = path.join(dir, `${prefix}-${randomUUID()}-${safeName}`);
  await writeFile(filePath, bytes);
  return filePath;
}

async function cleanup(paths: string[]) {
  await Promise.all(
    paths.map(async (target) => {
      try {
        await unlink(target);
      } catch {
        // Temp cleanup best effort only.
      }
    })
  );
}

export async function analyzeSmartDocxBytes(fileName: string, bytes: Uint8Array): Promise<WorkerAnalyzeResult> {
  if (!fileName.toLowerCase().endsWith(".docx")) {
    throw new Error("Only .docx files are supported.");
  }

  const inputPath = await writeTempFile("analyze", fileName, Buffer.from(bytes));

  try {
    return await runWorker<WorkerAnalyzeResult>(["analyze", inputPath]);
  } finally {
    await cleanup([inputPath]);
  }
}

export async function analyzeSmartDocx(file: File): Promise<WorkerAnalyzeResult> {
  return analyzeSmartDocxBytes(file.name, new Uint8Array(await file.arrayBuffer()));
}

export async function fillSmartDocxBytes(fileName: string, bytes: Uint8Array, mappings: SmartFillMapping[]) {
  if (!fileName.toLowerCase().endsWith(".docx")) {
    throw new Error("Only .docx files are supported.");
  }

  const inputPath = await writeTempFile("fill", fileName, Buffer.from(bytes));
  const mappingsPath = await writeTempFile("mappings", "mappings.json", Buffer.from(JSON.stringify(mappings)));
  const outputPath = path.join(tmpdir(), "lamar-smart-docx", `filled-${randomUUID()}-${fileName.replace(/[^\w.-]/g, "_")}`);

  try {
    const result = await runWorker<WorkerFillResult>(["fill", inputPath, outputPath, mappingsPath]);
    const content = await readFile(outputPath);
    return {
      filledCount: result.filledCount,
      content
    };
  } finally {
    await cleanup([inputPath, mappingsPath, outputPath]);
  }
}

export async function fillSmartDocx(file: File, mappings: SmartFillMapping[]) {
  return fillSmartDocxBytes(file.name, new Uint8Array(await file.arrayBuffer()), mappings);
}

function directProfileAnswer(category: SmartFieldCandidate["category"], profile: ProfileRecord): string {
  const preferences = profile.preferences;
  const values: Record<string, string | null | undefined> = {
    fullName: profile.fullName,
    phone: profile.phone,
    email: profile.email,
    address: profile.address,
    addressKtp: profile.address,
    addressDomicile: profile.address,
    availability: preferences?.availability,
    salary_expectation: preferences?.expectedSalary,
    relocation: preferences?.relocationPreference,
    current_employment: preferences?.currentEmployment,
    contract_status: preferences?.contractStatus,
    part_time_work: preferences?.partTimeStatus
  };

  return values[category]?.trim() ?? "";
}

export function answerBankToKnowledgeItems(items: AnswerBankItems): KnowledgeItem[] {
  return items.map((item) => ({
    sourceType: "answer_bank",
    sourceId: item.id,
    category: item.category as QuestionCategory,
    summary: `Saved answer bank item for: ${item.question}`,
    content: item.answer,
    confidence: "high"
  }));
}

export function cvToKnowledgeItems(items: CvDocuments): KnowledgeItem[] {
  return items.map((item) => ({
    sourceType: "cv",
    sourceId: item.id,
    summary: `Extracted CV text from ${item.fileName}.`,
    content: item.rawText,
    confidence: "medium"
  }));
}

export function enrichSmartFieldSuggestions(
  candidates: SmartFieldCandidate[],
  profile: ProfileRecord,
  context: KnowledgeItem[]
): SmartFieldSuggestion[] {
  return candidates.map((candidate) => {
    const directAnswer = directProfileAnswer(candidate.category, profile);
    const shouldGenerateFromContext =
      isQuestionCategory(candidate.category) && !UNSAFE_BULK_SUGGESTION_CATEGORIES.has(candidate.category);
    const generated = directAnswer
      ? {
          answer: directAnswer,
          confidence: "high" as ConfidenceLevel,
          evidence: [
            {
              sourceType: "profile" as const,
              sourceId: profile.id,
              summary: "Direct match from saved profile."
            }
          ]
        }
      : shouldGenerateFromContext
        ? generateDraftAnswer({
          question: candidate.labelText,
          context: context.filter((item) => item.category === candidate.category)
        })
        : {
            answer: "",
            confidence: "low" as ConfidenceLevel,
            evidence: []
          };

    const suggestedAnswer = generated.answer.trim();
    const status: SmartFieldSuggestionStatus = !suggestedAnswer
      ? "needs_user_input"
      : candidate.isSensitive
        ? "requires_confirmation"
        : "ready";

    return {
      ...candidate,
      confidence: suggestedAnswer ? generated.confidence : "low",
      suggestedAnswer,
      status,
      evidence: generated.evidence
    };
  });
}
