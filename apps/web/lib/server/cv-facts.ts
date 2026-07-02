import type { LocalProfileDraft } from "@/lib/profile-context";
import { emptyProfileDraft } from "@/lib/profile-context";
import { z } from "zod";

const optionalText = z.string().trim();

export const extractedCvFactsSchema = z.object({
  personal: z.object({
    fullName: optionalText,
    headline: optionalText,
    email: optionalText,
    phone: optionalText,
    address: optionalText
  }),
  education: z.array(
    z.object({
      institution: optionalText,
      degree: optionalText,
      major: optionalText,
      startYear: optionalText,
      endYear: optionalText
    })
  ),
  experiences: z.array(
    z.object({
      company: optionalText,
      role: optionalText,
      description: optionalText,
      startDate: optionalText,
      endDate: optionalText
    })
  ),
  projects: z.array(
    z.object({
      name: optionalText,
      description: optionalText,
      techStack: optionalText,
      role: optionalText
    })
  ),
  skills: z.array(
    z.object({
      name: optionalText,
      category: optionalText
    })
  ),
  warnings: z.array(z.string()).default([]),
  sourceSummary: optionalText.default("")
});

export const cvFactSelectionSchema = z.object({
  personal: z.object({
    fullName: z.boolean().optional(),
    headline: z.boolean().optional(),
    email: z.boolean().optional(),
    phone: z.boolean().optional(),
    address: z.boolean().optional()
  }),
  education: z.array(z.number().int().nonnegative()),
  experiences: z.array(z.number().int().nonnegative()),
  projects: z.array(z.number().int().nonnegative()),
  skills: z.array(z.number().int().nonnegative())
});

export const mergeCvFactsSchema = z.object({
  facts: extractedCvFactsSchema,
  selected: cvFactSelectionSchema
});

export type ExtractedCvFacts = z.infer<typeof extractedCvFactsSchema>;
export type CvFactSelection = z.infer<typeof cvFactSelectionSchema>;

export type DuplicateHints = {
  education: boolean[];
  experiences: boolean[];
  projects: boolean[];
  skills: boolean[];
};

export type MergeSummary = {
  personalUpdated: string[];
  educationAdded: number;
  experiencesAdded: number;
  projectsAdded: number;
  skillsAdded: number;
  duplicatesSkipped: {
    education: number;
    experiences: number;
    projects: number;
    skills: number;
  };
};

function normalizeKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^\w\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasValue(value: string | undefined): value is string {
  return Boolean(value?.trim());
}

function uniquePush<T>(items: T[], item: T, isDuplicate: (candidate: T, incoming: T) => boolean): boolean {
  if (items.some((candidate) => isDuplicate(candidate, item))) {
    return false;
  }

  items.push(item);
  return true;
}

export function buildDuplicateHints(profile: LocalProfileDraft, facts: ExtractedCvFacts): DuplicateHints {
  const existingEducation = new Set(
    profile.education.map((item) => normalizeKey([item.institution, item.degree, item.major].filter(Boolean).join(" ")))
  );
  const existingExperiences = new Set(
    profile.experiences.map((item) => normalizeKey([item.company, item.role].filter(Boolean).join(" ")))
  );
  const existingProjects = new Set(profile.projects.map((item) => normalizeKey(item.name)));
  const existingSkills = new Set(profile.skills.map((item) => normalizeKey(item.name)));

  return {
    education: facts.education.map((item) =>
      existingEducation.has(normalizeKey([item.institution, item.degree, item.major].filter(Boolean).join(" ")))
    ),
    experiences: facts.experiences.map((item) => existingExperiences.has(normalizeKey([item.company, item.role].filter(Boolean).join(" ")))),
    projects: facts.projects.map((item) => existingProjects.has(normalizeKey(item.name))),
    skills: facts.skills.map((item) => existingSkills.has(normalizeKey(item.name)))
  };
}

export function mergeReviewedCvFacts(profile: LocalProfileDraft, facts: ExtractedCvFacts, selected: CvFactSelection) {
  const next: LocalProfileDraft = {
    ...emptyProfileDraft,
    ...profile,
    education: [...profile.education],
    experiences: [...profile.experiences],
    projects: [...profile.projects],
    skills: [...profile.skills]
  };
  const summary: MergeSummary = {
    personalUpdated: [],
    educationAdded: 0,
    experiencesAdded: 0,
    projectsAdded: 0,
    skillsAdded: 0,
    duplicatesSkipped: {
      education: 0,
      experiences: 0,
      projects: 0,
      skills: 0
    }
  };

  for (const key of ["fullName", "headline", "email", "phone", "address"] as const) {
    if (selected.personal[key] && hasValue(facts.personal[key])) {
      next[key] = facts.personal[key].trim();
      summary.personalUpdated.push(key);
    }
  }

  for (const index of selected.education) {
    const item = facts.education[index];
    if (!item || !hasValue(item.institution)) {
      continue;
    }

    const added = uniquePush(
      next.education,
      item,
      (candidate, incoming) =>
        normalizeKey([candidate.institution, candidate.degree, candidate.major].filter(Boolean).join(" ")) ===
        normalizeKey([incoming.institution, incoming.degree, incoming.major].filter(Boolean).join(" "))
    );

    if (added) {
      summary.educationAdded += 1;
    } else {
      summary.duplicatesSkipped.education += 1;
    }
  }

  for (const index of selected.experiences) {
    const item = facts.experiences[index];
    if (!item || !hasValue(item.company) || !hasValue(item.role)) {
      continue;
    }

    const added = uniquePush(
      next.experiences,
      item,
      (candidate, incoming) =>
        normalizeKey([candidate.company, candidate.role].filter(Boolean).join(" ")) ===
        normalizeKey([incoming.company, incoming.role].filter(Boolean).join(" "))
    );

    if (added) {
      summary.experiencesAdded += 1;
    } else {
      summary.duplicatesSkipped.experiences += 1;
    }
  }

  for (const index of selected.projects) {
    const item = facts.projects[index];
    if (!item || !hasValue(item.name)) {
      continue;
    }

    const added = uniquePush(next.projects, item, (candidate, incoming) => normalizeKey(candidate.name) === normalizeKey(incoming.name));

    if (added) {
      summary.projectsAdded += 1;
    } else {
      summary.duplicatesSkipped.projects += 1;
    }
  }

  for (const index of selected.skills) {
    const item = facts.skills[index];
    if (!item || !hasValue(item.name)) {
      continue;
    }

    const added = uniquePush(next.skills, item, (candidate, incoming) => normalizeKey(candidate.name) === normalizeKey(incoming.name));

    if (added) {
      summary.skillsAdded += 1;
    } else {
      summary.duplicatesSkipped.skills += 1;
    }
  }

  return {
    profile: next,
    summary
  };
}
