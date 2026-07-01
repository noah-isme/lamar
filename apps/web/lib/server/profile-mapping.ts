import type { ProfileRecord } from "@lamar/database";
import type { KnowledgeItem } from "@lamar/core";
import type { LocalProfileDraft } from "@/lib/profile-context";

function valueOrEmpty(value: string | null | undefined): string {
  return value ?? "";
}

function hasValue(value: string | null | undefined): boolean {
  return valueOrEmpty(value).trim().length > 0;
}

function formatDate(value: Date | null): string {
  return value ? value.toISOString().slice(0, 10) : "";
}

export function profileRecordToDraft(profile: ProfileRecord): LocalProfileDraft {
  return {
    fullName: valueOrEmpty(profile.fullName),
    headline: valueOrEmpty(profile.headline),
    email: valueOrEmpty(profile.email),
    phone: valueOrEmpty(profile.phone),
    address: valueOrEmpty(profile.address),
    education: profile.education.map((education) => ({
      institution: education.institution,
      degree: valueOrEmpty(education.degree),
      major: valueOrEmpty(education.major),
      startYear: education.startYear?.toString() ?? "",
      endYear: education.endYear?.toString() ?? ""
    })),
    experiences: profile.experiences.map((experience) => ({
      company: experience.company,
      role: experience.role,
      description: valueOrEmpty(experience.description),
      startDate: formatDate(experience.startDate),
      endDate: formatDate(experience.endDate)
    })),
    projects: profile.projects.map((project) => ({
      name: project.name,
      description: valueOrEmpty(project.description),
      techStack: valueOrEmpty(project.techStack),
      role: valueOrEmpty(project.role)
    })),
    skills: profile.skills.map((skill) => ({
      name: skill.name,
      category: valueOrEmpty(skill.category)
    })),
    availability: valueOrEmpty(profile.preferences?.availability),
    expectedSalary: valueOrEmpty(profile.preferences?.expectedSalary),
    relocationPreference: valueOrEmpty(profile.preferences?.relocationPreference),
    currentEmployment: valueOrEmpty(profile.preferences?.currentEmployment),
    contractStatus: valueOrEmpty(profile.preferences?.contractStatus),
    partTimeStatus: valueOrEmpty(profile.preferences?.partTimeStatus)
  };
}

export function profileRecordToKnowledgeItems(profile: ProfileRecord): KnowledgeItem[] {
  const items: KnowledgeItem[] = [];

  if ([profile.fullName, profile.email, profile.phone, profile.address].some(hasValue)) {
    items.push({
      sourceType: "profile",
      sourceId: profile.id,
      category: "personal_data",
      summary: "Confirmed personal data from saved profile.",
      content: [
        profile.fullName && `Full name: ${profile.fullName}`,
        profile.email && `Email: ${profile.email}`,
        profile.phone && `Phone: ${profile.phone}`,
        profile.address && `Address: ${profile.address}`
      ]
        .filter(Boolean)
        .join("\n")
    });
  }

  if (profile.skills.length > 0) {
    items.push({
      sourceType: "profile",
      sourceId: profile.id,
      category: "technical_skill",
      summary: "Confirmed skills from saved profile.",
      content: profile.skills.map((skill) => skill.name).join("\n")
    });
  }

  if (profile.education.length > 0) {
    items.push({
      sourceType: "profile",
      sourceId: profile.id,
      category: "education",
      summary: "Confirmed education from saved profile.",
      content: profile.education
        .map((education) =>
          [
            education.institution,
            education.degree,
            education.major,
            education.startYear?.toString(),
            education.endYear?.toString()
          ]
            .filter(Boolean)
            .join(" - ")
        )
        .join("\n")
    });
  }

  if (profile.experiences.length > 0) {
    items.push({
      sourceType: "profile",
      sourceId: profile.id,
      category: "work_experience",
      summary: "Confirmed work experience from saved profile.",
      content: profile.experiences
        .map((experience) =>
          [
            experience.company,
            experience.role,
            experience.description,
            experience.startDate?.toISOString().slice(0, 10),
            experience.endDate?.toISOString().slice(0, 10)
          ]
            .filter(Boolean)
            .join("\n")
        )
        .join("\n\n")
    });
  }

  if (profile.projects.length > 0) {
    items.push({
      sourceType: "profile",
      sourceId: profile.id,
      category: "project_experience",
      summary: "Confirmed project experience from saved profile.",
      content: profile.projects
        .map((project) => [project.name, project.description, project.techStack, project.role].filter(Boolean).join("\n"))
        .join("\n\n")
    });
  }

  const preferences = profile.preferences;

  if (preferences?.availability) {
    items.push({
      sourceType: "profile",
      sourceId: preferences.id,
      category: "availability",
      summary: "Confirmed availability preference from saved profile.",
      content: preferences.availability
    });
  }

  if (preferences?.expectedSalary) {
    items.push({
      sourceType: "profile",
      sourceId: preferences.id,
      category: "salary_expectation",
      summary: "Confirmed salary expectation from saved profile.",
      content: preferences.expectedSalary
    });
  }

  if (preferences?.relocationPreference) {
    items.push({
      sourceType: "profile",
      sourceId: preferences.id,
      category: "relocation",
      summary: "Confirmed relocation preference from saved profile.",
      content: preferences.relocationPreference
    });
  }

  if (preferences?.currentEmployment) {
    items.push({
      sourceType: "profile",
      sourceId: preferences.id,
      category: "current_employment",
      summary: "Confirmed current employment status from saved profile.",
      content: preferences.currentEmployment
    });
  }

  if (preferences?.contractStatus) {
    items.push({
      sourceType: "profile",
      sourceId: preferences.id,
      category: "contract_status",
      summary: "Confirmed contract status from saved profile.",
      content: preferences.contractStatus
    });
  }

  if (preferences?.partTimeStatus) {
    items.push({
      sourceType: "profile",
      sourceId: preferences.id,
      category: "part_time_work",
      summary: "Confirmed part-time work status from saved profile.",
      content: preferences.partTimeStatus
    });
  }

  return items;
}
