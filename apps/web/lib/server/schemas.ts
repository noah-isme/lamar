import { z } from "zod";

export const profileDraftSchema = z.object({
  fullName: z.string(),
  headline: z.string(),
  email: z.string(),
  phone: z.string(),
  address: z.string(),
  skills: z.string(),
  projects: z.string(),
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
