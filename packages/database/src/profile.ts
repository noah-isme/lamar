import type { Prisma } from "@prisma/client";
import { prisma } from "./client";

export const DEFAULT_PROFILE_ID = "local-profile";

export type ProfileRecord = Prisma.ProfileGetPayload<{
  include: {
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
  skills: string;
  projects: string;
  availability: string;
  expectedSalary: string;
  relocationPreference: string;
  currentEmployment: string;
  contractStatus: string;
  partTimeStatus: string;
};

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

    if (input.skills.trim()) {
      await tx.skill.create({
        data: {
          profileId: DEFAULT_PROFILE_ID,
          name: input.skills.trim(),
          category: "summary"
        }
      });
    }

    await tx.project.deleteMany({
      where: {
        profileId: DEFAULT_PROFILE_ID
      }
    });

    if (input.projects.trim()) {
      await tx.project.create({
        data: {
          profileId: DEFAULT_PROFILE_ID,
          name: "Project summary",
          description: input.projects.trim()
        }
      });
    }

    return tx.profile.findUniqueOrThrow({
      where: {
        id: DEFAULT_PROFILE_ID
      },
      include: {
        skills: true,
        projects: true,
        preferences: true
      }
    });
  });
}
