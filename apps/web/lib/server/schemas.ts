import { z } from "zod";

const optionalYearSchema = z
  .string()
  .trim()
  .refine((value) => value === "" || /^\d{4}$/.test(value), "Use a four-digit year.");

export const profileDraftSchema = z.object({
  fullName: z.string(),
  headline: z.string(),
  email: z.string().trim().refine((value) => value === "" || z.string().email().safeParse(value).success, "Use a valid email."),
  phone: z.string(),
  address: z.string(),
  education: z.array(
    z.object({
      institution: z.string().trim().min(1, "Institution is required."),
      degree: z.string(),
      major: z.string(),
      startYear: optionalYearSchema,
      endYear: optionalYearSchema
    })
  ),
  experiences: z.array(
    z.object({
      company: z.string().trim().min(1, "Company is required."),
      role: z.string().trim().min(1, "Role is required."),
      description: z.string(),
      startDate: z.string(),
      endDate: z.string()
    })
  ),
  projects: z.array(
    z.object({
      name: z.string().trim().min(1, "Project name is required."),
      description: z.string(),
      techStack: z.string(),
      role: z.string()
    })
  ),
  skills: z.array(
    z.object({
      name: z.string().trim().min(1, "Skill name is required."),
      category: z.string()
    })
  ),
  availability: z.string(),
  expectedSalary: z.string(),
  relocationPreference: z.string(),
  currentEmployment: z.string(),
  contractStatus: z.string(),
  partTimeStatus: z.string()
});

export const answerBankInputSchema = z.object({
  question: z.string().trim().min(1, "Question is required."),
  answer: z.string().trim().min(1, "Answer is required."),
  category: z.string().trim().min(1, "Category is required."),
  isSensitive: z.boolean()
});

export const generateQuestionsSchema = z.object({
  questions: z.array(z.string().trim().min(1)).min(1)
});

export const approveGeneratedAnswerSchema = z.object({
  id: z.string().optional(),
  question: z.string().trim().min(1),
  answer: z.string(),
  category: z.string().trim().min(1),
  confidence: z.enum(["high", "medium", "low"]),
  sensitivity: z.enum(["normal", "sensitive"]),
  evidence: z.array(
    z.object({
      sourceType: z.enum(["profile", "cv", "answer_bank", "job_description", "manual"]),
      sourceId: z.string().optional(),
      summary: z.string()
    })
  )
});

const smartDocumentLocationSchema = z.object({
  blockType: z.enum(["table", "paragraph"]),
  blockIndex: z.number().int().nonnegative(),
  rowIndex: z.number().int().nonnegative().nullable().optional(),
  cellIndex: z.number().int().nonnegative().nullable().optional(),
  paragraphIndex: z.number().int().nonnegative().nullable().optional(),
  checkboxIndex: z.number().int().nonnegative().nullable().optional()
});

const smartAnswerTargetSchema = z.object({
  location: smartDocumentLocationSchema,
  mode: z.enum(["replace", "append_after_colon", "checkbox"])
});

export const smartFillMappingsSchema = z.array(
  z.object({
    id: z.string().trim().min(1),
    answer: z.string(),
    approved: z.boolean(),
    skipped: z.boolean().optional(),
    answerTarget: smartAnswerTargetSchema
  })
);

export const templateSessionUpdateSchema = z.object({
  detectedFields: z.unknown().optional(),
  mappings: z.unknown().optional(),
  placeholders: z.unknown().optional()
});

export const placeholderValuesSchema = z.record(z.string());
