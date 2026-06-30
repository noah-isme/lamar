"use client";

import { Save } from "lucide-react";
import { useEffect, useState } from "react";
import { emptyProfileDraft, type LocalProfileDraft } from "@/lib/profile-context";

const fieldGroups: Array<{
  title: string;
  fields: Array<{ key: keyof LocalProfileDraft; label: string; type?: "input" | "textarea" }>;
}> = [
  {
    title: "Personal",
    fields: [
      { key: "fullName", label: "Full name" },
      { key: "headline", label: "Headline" },
      { key: "email", label: "Email" },
      { key: "phone", label: "Phone" },
      { key: "address", label: "Address", type: "textarea" }
    ]
  },
  {
    title: "Experience",
    fields: [
      { key: "skills", label: "Technical skills", type: "textarea" },
      { key: "projects", label: "Projects", type: "textarea" }
    ]
  },
  {
    title: "Preferences",
    fields: [
      { key: "availability", label: "Availability", type: "textarea" },
      { key: "expectedSalary", label: "Expected salary", type: "textarea" },
      { key: "relocationPreference", label: "Relocation preference", type: "textarea" },
      { key: "currentEmployment", label: "Current employment", type: "textarea" },
      { key: "contractStatus", label: "Contract status", type: "textarea" },
      { key: "partTimeStatus", label: "Part-time status", type: "textarea" }
    ]
  }
];

export function ProfileEditor() {
  const [profile, setProfile] = useState<LocalProfileDraft>(emptyProfileDraft);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string>("");
  const [savedAt, setSavedAt] = useState<string>("");

  useEffect(() => {
    let isMounted = true;

    async function loadProfile() {
      try {
        const response = await fetch("/api/profile");

        if (!response.ok) {
          throw new Error("Failed to load profile.");
        }

        const data = (await response.json()) as LocalProfileDraft;

        if (isMounted) {
          setProfile({ ...emptyProfileDraft, ...data });
          setError("");
        }
      } catch (loadError) {
        if (isMounted) {
          setError(loadError instanceof Error ? loadError.message : "Failed to load profile.");
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    void loadProfile();

    return () => {
      isMounted = false;
    };
  }, []);

  function updateField(key: keyof LocalProfileDraft, value: string) {
    setProfile((current) => ({ ...current, [key]: value }));
  }

  async function saveProfile() {
    setIsSaving(true);
    setError("");

    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(profile)
      });

      if (!response.ok) {
        throw new Error("Failed to save profile.");
      }

      const data = (await response.json()) as LocalProfileDraft;
      setProfile({ ...emptyProfileDraft, ...data });
      setSavedAt(new Date().toLocaleTimeString());
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to save profile.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-950">Profile</h1>
          <p className="mt-1 text-sm text-slate-600">Confirmed data used by the question assistant.</p>
        </div>
        <button
          type="button"
          onClick={saveProfile}
          disabled={isLoading || isSaving}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          {isSaving ? "Saving" : "Save"}
        </button>
      </div>

      {isLoading ? <p className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">Loading saved profile...</p> : null}
      {error ? <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      {savedAt ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Saved at {savedAt}</p> : null}

      <div className="grid gap-5 xl:grid-cols-3">
        {fieldGroups.map((group) => (
          <section key={group.title} className="rounded-lg border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-semibold text-slate-950">{group.title}</h2>
            <div className="mt-4 space-y-4">
              {group.fields.map((field) => (
                <label key={field.key} className="block">
                  <span className="text-sm font-medium text-slate-700">{field.label}</span>
                  {field.type === "textarea" ? (
                    <textarea
                      value={profile[field.key]}
                      onChange={(event) => updateField(field.key, event.target.value)}
                      className="mt-1 min-h-24 w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950"
                    />
                  ) : (
                    <input
                      value={profile[field.key]}
                      onChange={(event) => updateField(field.key, event.target.value)}
                      className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-950"
                    />
                  )}
                </label>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
