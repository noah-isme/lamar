import { getDefaultProfile, upsertDefaultProfile } from "@lamar/database";
import { NextResponse } from "next/server";
import { mergeCvFactsSchema, mergeReviewedCvFacts } from "@/lib/server/cv-facts";
import { profileRecordToDraft } from "@/lib/server/profile-mapping";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const payload = mergeCvFactsSchema.parse(await request.json());
    const currentProfile = profileRecordToDraft(await getDefaultProfile());
    const { profile, summary } = mergeReviewedCvFacts(currentProfile, payload.facts, payload.selected);
    const savedProfile = await upsertDefaultProfile(profile);

    return NextResponse.json({
      profile: profileRecordToDraft(savedProfile),
      summary
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to merge reviewed CV facts."
      },
      { status: 400 }
    );
  }
}
