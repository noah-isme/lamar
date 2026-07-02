import { AiProviderError, createAiProvider } from "@lamar/ai";
import { getCvDocument, getDefaultProfile, updateCvDocumentExtractedJson } from "@lamar/database";
import { NextResponse } from "next/server";
import { z } from "zod";
import { buildDuplicateHints, extractedCvFactsSchema } from "@/lib/server/cv-facts";
import { profileRecordToDraft } from "@/lib/server/profile-mapping";

export const runtime = "nodejs";

const extractCvRequestSchema = z.object({
  cvDocumentId: z.string().trim().min(1)
});

function providerErrorStatus(error: AiProviderError) {
  return error.code === "missing_config" || error.code === "invalid_config" ? 400 : 502;
}

export async function POST(request: Request) {
  try {
    const { cvDocumentId } = extractCvRequestSchema.parse(await request.json());
    const [document, profile] = await Promise.all([getCvDocument(cvDocumentId), getDefaultProfile()]);
    const provider = createAiProvider();
    const result = await provider.extractCvFacts({
      rawText: document.rawText
    });
    const facts = extractedCvFactsSchema.parse(result.facts);
    await updateCvDocumentExtractedJson(document.id, facts);

    return NextResponse.json({
      cvDocumentId: document.id,
      facts,
      duplicateHints: buildDuplicateHints(profileRecordToDraft(profile), facts)
    });
  } catch (error) {
    if (error instanceof AiProviderError) {
      return NextResponse.json(
        {
          error: error.message,
          code: error.code
        },
        {
          status: providerErrorStatus(error)
        }
      );
    }

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to extract CV facts."
      },
      { status: 400 }
    );
  }
}
