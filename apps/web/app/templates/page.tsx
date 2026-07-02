import { FileText } from "lucide-react";
import { PlaceholderTemplateFiller } from "@/components/templates/placeholder-template-filler";
import { SmartFieldDetection } from "@/components/templates/smart-field-detection";

const placeholderExamples = ["{{full_name}}", "{{availability_answer}}", "{{gender_male}}", "{{gender_female}}"];

export default function TemplatesPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-950">Templates</h1>
        <p className="mt-1 text-sm text-slate-600">Review, save, and fill DOCX templates with smart detection or placeholders.</p>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-md bg-amber-50 text-amber-700">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-950">Supported placeholders</h2>
            <div className="mt-2 flex flex-wrap gap-2">
              {placeholderExamples.map((placeholder) => (
                <code key={placeholder} className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700">
                  {placeholder}
                </code>
              ))}
            </div>
          </div>
        </div>
      </section>

      <SmartFieldDetection />
      <PlaceholderTemplateFiller />
    </div>
  );
}
