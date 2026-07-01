import { createTemplateDocument, getDefaultProfile, listAnswerBankItems, listCvDocuments } from "@lamar/database";
import { NextResponse } from "next/server";
import { profileRecordToKnowledgeItems } from "@/lib/server/profile-mapping";
import { analyzeSmartDocxBytes, answerBankToKnowledgeItems, cvToKnowledgeItems, enrichSmartFieldSuggestions } from "@/lib/server/smart-docx";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Upload a .docx file to analyze." }, { status: 400 });
    }

    const bytes = new Uint8Array(await file.arrayBuffer());
    const [analysis, profile, answerBankItems, cvDocuments] = await Promise.all([
      analyzeSmartDocxBytes(file.name, bytes),
      getDefaultProfile(),
      listAnswerBankItems(),
      listCvDocuments()
    ]);

    const context = [
      ...profileRecordToKnowledgeItems(profile),
      ...answerBankToKnowledgeItems(answerBankItems),
      ...cvToKnowledgeItems(cvDocuments)
    ];

    const candidates = enrichSmartFieldSuggestions(analysis.candidates, profile, context);
    const mappings = candidates.map((candidate) => ({
      id: candidate.id,
      answer: candidate.suggestedAnswer,
      approved: false,
      skipped: false,
      answerTarget: candidate.answerTarget
    }));
    const template = await createTemplateDocument({
      fileName: file.name,
      mode: "smart",
      originalDocx: bytes,
      detectedFields: candidates,
      mappings
    });

    return NextResponse.json({
      templateId: template.id,
      blocks: analysis.blocks,
      candidates,
      mappings,
      contextCount: context.length
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to analyze DOCX fields."
      },
      { status: 500 }
    );
  }
}
