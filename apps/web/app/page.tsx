import Link from "next/link";
import { ArrowRight, FileCheck2, ShieldCheck, UserRound, WandSparkles } from "lucide-react";

const metrics = [
  { label: "Profile sections", value: "4", tone: "text-teal-700", icon: UserRound },
  { label: "Review states", value: "4", tone: "text-sky-700", icon: FileCheck2 },
  { label: "Sensitive gates", value: "9", tone: "text-rose-700", icon: ShieldCheck },
  { label: "Mock provider", value: "On", tone: "text-amber-700", icon: WandSparkles }
];

const workflow = [
  "Create profile context",
  "Paste application questions",
  "Review draft answers",
  "Fill DOCX placeholders"
];

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-950">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">Human-reviewed application response workspace.</p>
        </div>
        <Link
          href="/questions"
          className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700"
        >
          Open questions
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="rounded-lg border border-slate-200 bg-white p-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium text-slate-600">{metric.label}</p>
              <metric.icon className={`h-5 w-5 ${metric.tone}`} aria-hidden="true" />
            </div>
            <p className="mt-3 text-3xl font-semibold text-slate-950">{metric.value}</p>
          </div>
        ))}
      </section>

      <section className="grid gap-5 lg:grid-cols-[1fr_360px]">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-950">MVP workflow</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {workflow.map((item, index) => (
              <div key={item} className="flex items-center gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-3">
                <span className="grid h-7 w-7 place-items-center rounded-md bg-white text-xs font-semibold text-slate-700">
                  {index + 1}
                </span>
                <span className="text-sm font-medium text-slate-800">{item}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-950">Safety defaults</h2>
          <div className="mt-4 space-y-3 text-sm text-slate-700">
            <p>Missing evidence returns a manual-input state.</p>
            <p>Sensitive categories require review before approval.</p>
            <p>Provider defaults to mock for local development.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
