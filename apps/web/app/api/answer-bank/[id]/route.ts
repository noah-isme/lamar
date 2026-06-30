import { classifyQuestion, isSensitiveCategory, type QuestionCategory } from "@lamar/core";
import { deleteAnswerBankItem, updateAnswerBankItem } from "@lamar/database";
import { NextResponse } from "next/server";
import { answerBankInputSchema } from "@/lib/server/schemas";

type RouteContext = {
  params: Promise<{
    id: string;
  }>;
};

export async function PUT(request: Request, context: RouteContext) {
  const { id } = await context.params;
  const parsed = answerBankInputSchema.parse(await request.json());
  const category = (parsed.category || classifyQuestion(parsed.question)) as QuestionCategory;
  const item = await updateAnswerBankItem(id, {
    ...parsed,
    category,
    isSensitive: parsed.isSensitive || isSensitiveCategory(category)
  });

  return NextResponse.json(item);
}

export async function DELETE(_request: Request, context: RouteContext) {
  const { id } = await context.params;
  await deleteAnswerBankItem(id);

  return new NextResponse(null, {
    status: 204
  });
}
