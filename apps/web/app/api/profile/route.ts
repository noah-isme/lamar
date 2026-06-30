import { getDefaultProfile, upsertDefaultProfile } from "@lamar/database";
import { NextResponse } from "next/server";
import { profileRecordToDraft } from "@/lib/server/profile-mapping";
import { profileDraftSchema } from "@/lib/server/schemas";

export async function GET() {
  const profile = await getDefaultProfile();

  return NextResponse.json(profileRecordToDraft(profile));
}

export async function PUT(request: Request) {
  const payload = profileDraftSchema.parse(await request.json());
  const profile = await upsertDefaultProfile(payload);

  return NextResponse.json(profileRecordToDraft(profile));
}
