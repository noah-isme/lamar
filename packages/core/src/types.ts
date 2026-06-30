export type QuestionCategory =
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

export type ConfidenceLevel = "high" | "medium" | "low";

export type SensitivityLevel = "normal" | "sensitive";

export type GeneratedAnswerStatus =
  | "draft_ready"
  | "needs_user_input"
  | "requires_user_review"
  | "approved";

export type AnswerEvidence = {
  sourceType: "profile" | "cv" | "answer_bank" | "job_description" | "manual";
  sourceId?: string;
  summary: string;
};

export type KnowledgeItem = AnswerEvidence & {
  category?: QuestionCategory;
  content: string;
  confidence?: ConfidenceLevel;
};

export type GeneratedAnswer = {
  question: string;
  category: QuestionCategory;
  sensitivity: SensitivityLevel;
  confidence: ConfidenceLevel;
  answer: string;
  status: GeneratedAnswerStatus;
  evidence: AnswerEvidence[];
};
