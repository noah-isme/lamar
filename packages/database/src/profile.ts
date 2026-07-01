import type { Prisma } from "@prisma/client";
import { prisma } from "./client";

export const DEFAULT_PROFILE_ID = "local-profile";

export type ProfileRecord = Prisma.ProfileGetPayload<{
  include: {
    education: true;
    experiences: true;
    skills: true;
    projects: true;
    preferences: true;
  };
}>;

export async function ensureDefaultProfile(): Promise<ProfileRecord> {
  return prisma.profile.upsert({
    where: {
      id: DEFAULT_PROFILE_ID
    },
    create: {
      id: DEFAULT_PROFILE_ID
    },
    update: {},
    include: {
      education: true,
      experiences: true,
      skills: true,
      projects: true,
      preferences: true
    }
  });
}

export async function getDefaultProfile(): Promise<ProfileRecord> {
  return ensureDefaultProfile();
}

export type UpsertProfileInput = {
  fullName: string;
  headline: string;
  email: string;
  phone: string;
  address: string;
  education: Array<{
    institution: string;
    degree: string;
    major: string;
    startYear: string;
    endYear: string;
  }>;
  experiences: Array<{
    company: string;
    role: string;
    description: string;
    startDate: string;
    endDate: string;
  }>;
  projects: Array<{
    name: string;
    description: string;
    techStack: string;
    role: string;
  }>;
  skills: Array<{
    name: string;
    category: string;
  }>;
  availability: string;
  expectedSalary: string;
  relocationPreference: string;
  currentEmployment: string;
  contractStatus: string;
  partTimeStatus: string;
};

function parseYear(value: string): number | null {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  return Number.parseInt(trimmed, 10);
}

function parseDate(value: string): Date | null {
  const trimmed = value.trim();

  if (!trimmed) {
    return null;
  }

  return new Date(`${trimmed}T00:00:00.000Z`);
}

export async function upsertDefaultProfile(input: UpsertProfileInput): Promise<ProfileRecord> {
  await ensureDefaultProfile();

  return prisma.$transaction(async (tx) => {
    await tx.profile.update({
      where: {
        id: DEFAULT_PROFILE_ID
      },
      data: {
        fullName: input.fullName || null,
        headline: input.headline || null,
        email: input.email || null,
        phone: input.phone || null,
        address: input.address || null,
        preferences: {
          upsert: {
            create: {
              expectedSalary: input.expectedSalary || null,
              availability: input.availability || null,
              relocationPreference: input.relocationPreference || null,
              currentEmployment: input.currentEmployment || null,
              contractStatus: input.contractStatus || null,
              partTimeStatus: input.partTimeStatus || null
            },
            update: {
              expectedSalary: input.expectedSalary || null,
              availability: input.availability || null,
              relocationPreference: input.relocationPreference || null,
              currentEmployment: input.currentEmployment || null,
              contractStatus: input.contractStatus || null,
              partTimeStatus: input.partTimeStatus || null
            }
          }
        }
      }
    });

    await tx.skill.deleteMany({
      where: {
        profileId: DEFAULT_PROFILE_ID
      }
    });

    if (input.skills.length > 0) {
      await tx.skill.createMany({
        data: input.skills.map((skill) => ({
          profileId: DEFAULT_PROFILE_ID,
          name: skill.name.trim(),
          category: skill.category.trim() || null
        }))
      });
    }

    await tx.education.deleteMany({
      where: {
        profileId: DEFAULT_PROFILE_ID
      }
    });

    if (input.education.length > 0) {
      await tx.education.createMany({
        data: input.education.map((education) => ({
          profileId: DEFAULT_PROFILE_ID,
          institution: education.institution.trim(),
          degree: education.degree.trim() || null,
          major: education.major.trim() || null,
          startYear: parseYear(education.startYear),
          endYear: parseYear(education.endYear)
        }))
      });
    }

    await tx.experience.deleteMany({
      where: {
        profileId: DEFAULT_PROFILE_ID
      }
    });

    if (input.experiences.length > 0) {
      await tx.experience.createMany({
        data: input.experiences.map((experience) => ({
          profileId: DEFAULT_PROFILE_ID,
          company: experience.company.trim(),
          role: experience.role.trim(),
          description: experience.description.trim() || null,
          startDate: parseDate(experience.startDate),
          endDate: parseDate(experience.endDate)
        }))
      });
    }

    await tx.project.deleteMany({
      where: {
        profileId: DEFAULT_PROFILE_ID
      }
    });

    if (input.projects.length > 0) {
      await tx.project.createMany({
        data: input.projects.map((project) => ({
          profileId: DEFAULT_PROFILE_ID,
          name: project.name.trim(),
          description: project.description.trim() || null,
          techStack: project.techStack.trim() || null,
          role: project.role.trim() || null
        }))
      });
    }

    return tx.profile.findUniqueOrThrow({
      where: {
        id: DEFAULT_PROFILE_ID
      },
      include: {
        education: true,
        experiences: true,
        skills: true,
        projects: true,
        preferences: true
      }
    });
  });
}
