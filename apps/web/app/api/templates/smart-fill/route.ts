import { getTemplateDocumentFile, updateTemplateDocument } from "@lamar/database";
import { NextResponse } from "next/server";
import { smartFillMappingsSchema } from "@/lib/server/schemas";
import { fillSmartDocx, fillSmartDocxBytes } from "@/lib/server/smart-docx";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const templateId = formData.get("templateId");
    const rawMappings = formData.get("mappings");

    if (!(file instanceof File) && typeof templateId !== "string") {
      return NextResponse.json({ error: "Upload the original .docx file or provide a template session." }, { status: 400 });
    }

    if (typeof rawMappings !== "string") {
      return NextResponse.json({ error: "Approved field mappings are required." }, { status: 400 });
    }

    const mappings = smartFillMappingsSchema.parse(JSON.parse(rawMappings));
    const approvedMappings = mappings.filter((mapping) => mapping.approved && !mapping.skipped && mapping.answer.trim());

    if (approvedMappings.length === 0) {
      return NextResponse.json({ error: "Approve at least one field with an answer before filling." }, { status: 400 });
    }

    const template = typeof templateId === "string" ? await getTemplateDocumentFile(templateId) : null;
    const result = template
      ? await fillSmartDocxBytes(template.fileName, new Uint8Array(template.originalDocx), approvedMappings)
      : await fillSmartDocx(file as File, approvedMappings);
    const outputName = (template?.fileName ?? (file as File).name).replace(/\.docx$/i, "-filled.docx");

    if (template) {
      await updateTemplateDocument(template.id, {
        mappings
      });
    }

    return new NextResponse(new Uint8Array(result.content), {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${outputName}"`,
        "X-Lamar-Filled-Count": result.filledCount.toString()
      }
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to fill DOCX fields."
      },
      { status: 500 }
    );
  }
}
