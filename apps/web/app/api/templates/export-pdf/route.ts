import { NextResponse } from "next/server";
import { exportDocxToPdf } from "@/lib/server/document/pdf-export";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "Upload a generated .docx file to export." }, { status: 400 });
    }

    if (!file.name.toLowerCase().endsWith(".docx")) {
      return NextResponse.json({ error: "Only .docx files can be exported to PDF." }, { status: 400 });
    }

    const pdf = await exportDocxToPdf(file.name, new Uint8Array(await file.arrayBuffer()));
    const outputName = file.name.replace(/\.docx$/i, ".pdf");

    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${outputName}"`
      }
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "PDF export unavailable. Install LibreOffice or set LIBREOFFICE_BIN."
      },
      { status: 503 }
    );
  }
}
