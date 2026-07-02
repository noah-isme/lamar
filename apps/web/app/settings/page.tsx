import { getAiProviderStatus } from "@lamar/ai";
import { Settings } from "lucide-react";

export default function SettingsPage() {
  const providerStatus = getAiProviderStatus();
  const settings = [
    { label: "AI provider", value: providerStatus.provider },
    { label: "Provider config", value: providerStatus.configured ? "configured" : `missing ${providerStatus.missing.join(", ")}` },
    { label: "AI model", value: providerStatus.model ?? "mock local rules" },
    { label: "Storage mode", value: "local-first" },
    { label: "Telemetry", value: "off" }
  ];

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-950">Settings</h1>
        <p className="mt-1 text-sm text-slate-600">Provider and privacy defaults.</p>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-md bg-slate-100 text-slate-700">
            <Settings className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="grid flex-1 gap-3 sm:grid-cols-3">
            {settings.map((item) => (
              <div key={item.label} className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
                <p className="text-xs text-slate-500">{item.label}</p>
                <p className="mt-1 text-sm font-semibold text-slate-900">{item.value}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
