import { deleteTemplateDocument, getTemplateDocument, updateTemplateDocument } from "@lamar/database";
import { NextResponse } from "next/server";
import { templateSessionUpdateSchema } from "@/lib/server/schemas";

export const runtime = "nodejs";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function GET(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const template = await getTemplateDocument(id);
    return NextResponse.json(template);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Template session not found."
      },
      { status: 404 }
    );
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    const payload = templateSessionUpdateSchema.parse(await request.json());
    const template = await updateTemplateDocument(id, payload);
    return NextResponse.json(template);
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to update template session."
      },
      { status: 400 }
    );
  }
}

export async function DELETE(_request: Request, context: RouteContext) {
  try {
    const { id } = await context.params;
    await deleteTemplateDocument(id);
    return NextResponse.json({ ok: true, archived: true });
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Failed to archive template session."
      },
      { status: 400 }
    );
  }
}
