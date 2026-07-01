import { getDefaultProfile, listAnswerBankItems, listCvDocuments } from "@lamar/database";
import { NextResponse } from "next/server";
import { profileRecordToKnowledgeItems } from "@/lib/server/profile-mapping";
import { analyzeSmartDocx, answerBankToKnowledgeItems, cvToKnowledgeItems, enrichSmartFieldSuggestions } from "@/lib/server/smart-docx";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Upload a .docx file to analyze." }, { status: 400 });
    }

    const [analysis, profile, answerBankItems, cvDocuments] = await Promise.all([
      analyzeSmartDocx(file),
      getDefaultProfile(),
      listAnswerBankItems(),
      listCvDocuments()
    ]);

    const context = [
      ...profileRecordToKnowledgeItems(profile),
      ...answerBankToKnowledgeItems(answerBankItems),
      ...cvToKnowledgeItems(cvDocuments)
    ];

    return NextResponse.json({
      blocks: analysis.blocks,
      candidates: enrichSmartFieldSuggestions(analysis.candidates, profile, context),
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
