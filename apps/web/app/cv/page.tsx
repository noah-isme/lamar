import { Upload } from "lucide-react";

export default function CvPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-950">CV</h1>
        <p className="mt-1 text-sm text-slate-600">Import and review extracted CV facts.</p>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-md bg-sky-50 text-sky-700">
            <Upload className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-950">Upload queue</h2>
            <p className="text-sm text-slate-600">DOCX text extraction is wired in the document package for the next milestone.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
