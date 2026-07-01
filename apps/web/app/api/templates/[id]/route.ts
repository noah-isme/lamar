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
  const { id } = await context.params;
  const template = await getTemplateDocument(id);
  return NextResponse.json(template);
}

export async function PATCH(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const payload = templateSessionUpdateSchema.parse(await request.json());
  const template = await updateTemplateDocument(id, payload);
  return NextResponse.json(template);
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  await deleteTemplateDocument(id);
  return NextResponse.json({ ok: true });
}
