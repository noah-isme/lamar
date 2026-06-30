import { z } from "zod";

export const answerEvidenceSchema = z.object({
  sourceType: z.enum(["profile", "cv", "answer_bank", "job_description", "manual"]),
  sourceId: z.string().optional(),
  summary: z.string().min(1)
});

export const aiGeneratedAnswerSchema = z.object({
  answer: z.string(),
  confidence: z.enum(["high", "medium", "low"]),
  requiresUserReview: z.boolean(),
  evidence: z.array(answerEvidenceSchema)
});

export type AiGeneratedAnswerOutput = z.infer<typeof aiGeneratedAnswerSchema>;
