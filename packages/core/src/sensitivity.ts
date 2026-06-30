import type { QuestionCategory } from "./types";

export const SENSITIVE_CATEGORIES: readonly QuestionCategory[] = [
  "legal_history",
  "health_history",
  "salary_expectation",
  "relocation",
  "current_employment",
  "contract_status",
  "part_time_work",
  "reference_contact",
  "personal_data"
] as const;

export function isSensitiveCategory(category: QuestionCategory): boolean {
  return SENSITIVE_CATEGORIES.includes(category);
}
