import { getTemplateDocument } from "@lamar/database";
import { notFound } from "next/navigation";
import { TemplateSessionDetail } from "@/components/templates/template-session-detail";

type TemplateDetailPageProps = {
  params: Promise<{
    id: string;
  }>;
};

export default async function TemplateDetailPage({ params }: TemplateDetailPageProps) {
  const { id } = await params;

  try {
    const session = await getTemplateDocument(id);

    return (
      <TemplateSessionDetail
        session={{
          ...session,
          mode: session.mode,
          createdAt: session.createdAt.toISOString(),
          updatedAt: session.updatedAt.toISOString()
        }}
      />
    );
  } catch {
    notFound();
  }
}
