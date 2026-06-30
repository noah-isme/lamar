import type { KnowledgeItem } from "@lamar/core";

export type LocalProfileDraft = {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  address: string;
  skills: string;
  projects: string;
  availability: string;
  expectedSalary: string;
  relocationPreference: string;
  currentEmployment: string;
  contractStatus: string;
  partTimeStatus: string;
};

export const emptyProfileDraft: LocalProfileDraft = {
  fullName: "",
  headline: "",
  email: "",
  phone: "",
  address: "",
  skills: "",
  projects: "",
  availability: "",
  expectedSalary: "",
  relocationPreference: "",
  currentEmployment: "",
  contractStatus: "",
  partTimeStatus: ""
};

export const LOCAL_PROFILE_STORAGE_KEY = "lamar.profileDraft";

function hasValue(value: string): boolean {
  return value.trim().length > 0;
}

export function profileToKnowledgeItems(profile: LocalProfileDraft): KnowledgeItem[] {
  const items: KnowledgeItem[] = [];

  if ([profile.fullName, profile.email, profile.phone, profile.address].some(hasValue)) {
    items.push({
      sourceType: "profile",
      category: "personal_data",
      summary: "Confirmed personal data from profile draft.",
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

  if (hasValue(profile.skills)) {
    items.push({
      sourceType: "profile",
      category: "technical_skill",
      summary: "Confirmed skills from profile draft.",
      content: profile.skills
    });
  }

  if (hasValue(profile.projects)) {
    items.push({
      sourceType: "profile",
      category: "project_experience",
      summary: "Confirmed project experience from profile draft.",
      content: profile.projects
    });
  }

  if (hasValue(profile.availability)) {
    items.push({
      sourceType: "profile",
      category: "availability",
      summary: "Confirmed availability preference from profile draft.",
      content: profile.availability
    });
  }

  if (hasValue(profile.expectedSalary)) {
    items.push({
      sourceType: "profile",
      category: "salary_expectation",
      summary: "Confirmed salary expectation from profile draft.",
      content: profile.expectedSalary
    });
  }

  if (hasValue(profile.relocationPreference)) {
    items.push({
      sourceType: "profile",
      category: "relocation",
      summary: "Confirmed relocation preference from profile draft.",
      content: profile.relocationPreference
    });
  }

  if (hasValue(profile.currentEmployment)) {
    items.push({
      sourceType: "profile",
      category: "current_employment",
      summary: "Confirmed current employment status from profile draft.",
      content: profile.currentEmployment
    });
  }

  if (hasValue(profile.contractStatus)) {
    items.push({
      sourceType: "profile",
      category: "contract_status",
      summary: "Confirmed contract status from profile draft.",
      content: profile.contractStatus
    });
  }

  if (hasValue(profile.partTimeStatus)) {
    items.push({
      sourceType: "profile",
      category: "part_time_work",
      summary: "Confirmed part-time work status from profile draft.",
      content: profile.partTimeStatus
    });
  }

  return items;
}
