import { createCvDocument, getDefaultProfile, listCvDocuments } from "@lamar/database";
import { CvTextExtractionError, extractCvText } from "@lamar/document";
import { NextResponse } from "next/server";
import { buildDuplicateHints, extractedCvFactsSchema } from "@/lib/server/cv-facts";
import { profileRecordToDraft } from "@/lib/server/profile-mapping";

function parseExtractedFacts(rawJson: string | null) {
  if (!rawJson) {
    return null;
  }

  try {
    const parsed = JSON.parse(rawJson);
    const result = extractedCvFactsSchema.safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export async function GET() {
  const [documents, profile] = await Promise.all([listCvDocuments(), getDefaultProfile()]);
  const profileDraft = profileRecordToDraft(profile);

  return NextResponse.json(
    documents.map((document) => {
      const extractedFacts = parseExtractedFacts(document.extractedJson);

      return {
        ...document,
        extractedFacts,
        duplicateHints: extractedFacts ? buildDuplicateHints(profileDraft, extractedFacts) : null
      };
    })
  );
}

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Upload a DOCX CV file." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const extracted = await extractCvText({
      fileName: file.name,
      bytes
    });
    const document = await createCvDocument({
      fileName: file.name,
      rawText: extracted.rawText
    });

    return NextResponse.json(
      {
        ...document,
        format: extracted.format
      },
      {
        status: 201
      }
    );
  } catch (error) {
    const status = error instanceof CvTextExtractionError ? 400 : 500;

    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to import CV."
      },
      {
        status
      }
    );
  }
}
