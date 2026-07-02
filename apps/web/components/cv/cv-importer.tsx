"use client";

import { CheckCircle2, FileText, Save, Upload, WandSparkles } from "lucide-react";
import { useEffect, useMemo, useState } from "react";

type CvDocument = {
  id: string;
  fileName: string;
  rawText: string;
  createdAt: string;
  extractedFacts?: ExtractedCvFacts | null;
  duplicateHints?: DuplicateHints | null;
};

type ExtractedCvFacts = {
  personal: {
    fullName: string;
    headline: string;
    email: string;
    phone: string;
    address: string;
  };
  education: Array<{
    institution: string;
    degree: string;
    major: string;
    startYear: string;
    endYear: string;
  }>;
  experiences: Array<{
    company: string;
    role: string;
    description: string;
    startDate: string;
    endDate: string;
  }>;
  projects: Array<{
    name: string;
    description: string;
    techStack: string;
    role: string;
  }>;
  skills: Array<{
    name: string;
    category: string;
  }>;
  warnings: string[];
  sourceSummary: string;
};

type DuplicateHints = {
  education: boolean[];
  experiences: boolean[];
  projects: boolean[];
  skills: boolean[];
};

type FactSelection = {
  personal: Record<keyof ExtractedCvFacts["personal"], boolean>;
  education: number[];
  experiences: number[];
  projects: number[];
  skills: number[];
};

const emptyFacts: ExtractedCvFacts = {
  personal: {
    fullName: "",
    headline: "",
    email: "",
    phone: "",
    address: ""
  },
  education: [],
  experiences: [],
  projects: [],
  skills: [],
  warnings: [],
  sourceSummary: ""
};

function selectedIndexes<T>(items: T[], duplicates: boolean[] = []) {
  return items.map((_, index) => index).filter((index) => !duplicates[index]);
}

function buildDefaultSelection(facts: ExtractedCvFacts, duplicateHints?: DuplicateHints): FactSelection {
  return {
    personal: {
      fullName: Boolean(facts.personal.fullName.trim()),
      headline: Boolean(facts.personal.headline.trim()),
      email: Boolean(facts.personal.email.trim()),
      phone: Boolean(facts.personal.phone.trim()),
      address: Boolean(facts.personal.address.trim())
    },
    education: selectedIndexes(facts.education, duplicateHints?.education),
    experiences: selectedIndexes(facts.experiences, duplicateHints?.experiences),
    projects: selectedIndexes(facts.projects, duplicateHints?.projects),
    skills: selectedIndexes(facts.skills, duplicateHints?.skills)
  };
}

function toggleIndex(values: number[], index: number) {
  return values.includes(index) ? values.filter((value) => value !== index) : [...values, index].sort((a, b) => a - b);
}

function factsFromDocument(document: CvDocument | null) {
  return document?.extractedFacts ?? null;
}

export function CvImporter() {
  const [documents, setDocuments] = useState<CvDocument[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [selectedDocumentId, setSelectedDocumentId] = useState<string | null>(null);
  const [previewText, setPreviewText] = useState("");
  const [facts, setFacts] = useState<ExtractedCvFacts | null>(null);
  const [duplicateHints, setDuplicateHints] = useState<DuplicateHints | null>(null);
  const [selection, setSelection] = useState<FactSelection>(buildDefaultSelection(emptyFacts));
  const [isLoading, setIsLoading] = useState(true);
  const [isUploading, setIsUploading] = useState(false);
  const [isExtracting, setIsExtracting] = useState(false);
  const [isMerging, setIsMerging] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const selectedDocument = useMemo(
    () => documents.find((document) => document.id === selectedDocumentId) ?? documents[0] ?? null,
    [documents, selectedDocumentId]
  );

  async function loadDocuments() {
    setIsLoading(true);
    setError("");

    try {
      const response = await fetch("/api/cv");

      if (!response.ok) {
        throw new Error("Failed to load CV documents.");
      }

      const data = (await response.json()) as CvDocument[];
      const firstDocument = data[0] ?? null;
      const restoredFacts = factsFromDocument(firstDocument);
      setDocuments(data);
      setSelectedDocumentId(firstDocument?.id ?? null);
      setPreviewText(firstDocument?.rawText ?? "");
      setFacts(restoredFacts);
      setDuplicateHints(firstDocument?.duplicateHints ?? null);
      setSelection(restoredFacts ? buildDefaultSelection(restoredFacts, firstDocument?.duplicateHints ?? undefined) : buildDefaultSelection(emptyFacts));
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Failed to load CV documents.");
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void loadDocuments();
  }, []);

  async function uploadCv() {
    if (!selectedFile) {
      setError("Choose a DOCX file first.");
      return;
    }

    setIsUploading(true);
    setError("");
    setNotice("");

    try {
      const formData = new FormData();
      formData.append("file", selectedFile);

      const response = await fetch("/api/cv", {
        method: "POST",
        body: formData
      });

      if (!response.ok) {
        const errorPayload = (await response.json().catch(() => null)) as { error?: string } | null;
        throw new Error(errorPayload?.error ?? "Failed to import CV.");
      }

      const document = (await response.json()) as CvDocument;
      setDocuments((current) => [document, ...current]);
      setSelectedDocumentId(document.id);
      setPreviewText(document.rawText);
      setFacts(null);
      setDuplicateHints(null);
      setSelection(buildDefaultSelection(emptyFacts));
      setSelectedFile(null);
      setNotice("CV text extracted and saved.");
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : "Failed to import CV.");
    } finally {
      setIsUploading(false);
    }
  }

  async function extractFacts() {
    if (!selectedDocument) {
      setError("Import or select a CV document first.");
      return;
    }

    setIsExtracting(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/cv/extract", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          cvDocumentId: selectedDocument.id
        })
      });

      const payload = (await response.json()) as {
        facts?: ExtractedCvFacts;
        duplicateHints?: DuplicateHints;
        error?: string;
      };

      if (!response.ok || !payload.facts) {
        throw new Error(payload.error ?? "Failed to extract structured facts.");
      }

      setFacts(payload.facts);
      setDuplicateHints(payload.duplicateHints ?? null);
      setSelection(buildDefaultSelection(payload.facts, payload.duplicateHints));
      setDocuments((current) =>
        current.map((document) =>
          document.id === selectedDocument.id
            ? {
                ...document,
                extractedFacts: payload.facts ?? null,
                duplicateHints: payload.duplicateHints ?? null
              }
            : document
        )
      );
      setNotice("Structured facts extracted. Review and edit before merging into profile.");
    } catch (extractError) {
      setError(extractError instanceof Error ? extractError.message : "Failed to extract structured facts.");
    } finally {
      setIsExtracting(false);
    }
  }

  async function mergeFacts() {
    if (!facts) {
      setError("Extract structured facts before merging.");
      return;
    }

    setIsMerging(true);
    setError("");
    setNotice("");

    try {
      const response = await fetch("/api/cv/merge", {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          facts,
          selected: selection
        })
      });

      const payload = (await response.json()) as {
        summary?: {
          personalUpdated: string[];
          educationAdded: number;
          experiencesAdded: number;
          projectsAdded: number;
          skillsAdded: number;
          duplicatesSkipped: {
            education: number;
            experiences: number;
            projects: number;
            skills: number;
          };
        };
        error?: string;
      };

      if (!response.ok || !payload.summary) {
        throw new Error(payload.error ?? "Failed to merge reviewed facts.");
      }

      setNotice(
        `Profile updated: ${payload.summary.personalUpdated.length} personal fields, ${payload.summary.educationAdded} education, ${payload.summary.experiencesAdded} experience, ${payload.summary.projectsAdded} projects, and ${payload.summary.skillsAdded} skills added.`
      );
    } catch (mergeError) {
      setError(mergeError instanceof Error ? mergeError.message : "Failed to merge reviewed facts.");
    } finally {
      setIsMerging(false);
    }
  }

  function updatePersonalField(key: keyof ExtractedCvFacts["personal"], value: string) {
    setFacts((current) =>
      current
        ? {
            ...current,
            personal: {
              ...current.personal,
              [key]: value
            }
          }
        : current
    );
  }

  function updateArrayField<Section extends "education" | "experiences" | "projects" | "skills">(
    section: Section,
    index: number,
    key: keyof ExtractedCvFacts[Section][number],
    value: string
  ) {
    setFacts((current) => {
      if (!current) {
        return current;
      }

      return {
        ...current,
        [section]: current[section].map((item, itemIndex) => (itemIndex === index ? { ...item, [key]: value } : item))
      };
    });
  }

  function chooseDocument(document: CvDocument) {
    const restoredFacts = factsFromDocument(document);
    setSelectedDocumentId(document.id);
    setPreviewText(document.rawText);
    setFacts(restoredFacts);
    setDuplicateHints(document.duplicateHints ?? null);
    setSelection(restoredFacts ? buildDefaultSelection(restoredFacts, document.duplicateHints ?? undefined) : buildDefaultSelection(emptyFacts));
    setError("");
    setNotice(restoredFacts ? "Restored previously extracted facts for review." : "");
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-950">CV</h1>
        <p className="mt-1 text-sm text-slate-600">Upload a DOCX CV, extract raw text, and review it before using it as evidence.</p>
      </div>

      {error ? <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      {notice ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p> : null}

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-end gap-3">
          <label className="block flex-1">
            <span className="text-sm font-medium text-slate-700">CV file</span>
            <input
              type="file"
              accept=".docx,.pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/pdf"
              onChange={(event) => setSelectedFile(event.target.files?.[0] ?? null)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950"
            />
          </label>
          <button
            type="button"
            onClick={uploadCv}
            disabled={isUploading}
            className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300"
          >
            <Upload className="h-4 w-4" aria-hidden="true" />
            {isUploading ? "Importing" : "Import"}
          </button>
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-[340px_1fr]">
        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-950">Saved CV Documents</h2>
          <div className="mt-4 space-y-2">
            {isLoading ? <p className="text-sm text-slate-600">Loading CV documents...</p> : null}
            {!isLoading && documents.length === 0 ? <p className="text-sm text-slate-600">No CV documents imported.</p> : null}
            {documents.map((document) => (
              <button
                key={document.id}
                type="button"
                onClick={() => chooseDocument(document)}
                className={`flex w-full items-start gap-3 rounded-md border px-3 py-3 text-left hover:bg-white ${
                  document.id === selectedDocumentId ? "border-teal-300 bg-teal-50" : "border-slate-200 bg-slate-50"
                }`}
              >
                <FileText className="mt-0.5 h-4 w-4 text-sky-700" aria-hidden="true" />
                <span>
                  <span className="block text-sm font-medium text-slate-950">{document.fileName}</span>
                  <span className="mt-1 block text-xs text-slate-500">{new Date(document.createdAt).toLocaleString()}</span>
                </span>
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-slate-950">Raw Text Preview</h2>
            <button
              type="button"
              onClick={extractFacts}
              disabled={!selectedDocument || isExtracting}
              className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-300 px-3 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:text-slate-400"
            >
              <WandSparkles className="h-4 w-4" aria-hidden="true" />
              {isExtracting ? "Extracting..." : "Extract facts"}
            </button>
          </div>
          <textarea
            value={previewText}
            readOnly
            placeholder="Imported CV text will appear here."
            className="mt-4 min-h-[480px] w-full resize-y rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-800"
          />
        </section>
      </div>

      {facts ? (
        <section className="space-y-4 rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-950">Review Extracted Facts</h2>
              <p className="mt-1 text-sm text-slate-600">
                Edit and select only confirmed facts. Selected duplicate rows are skipped during merge.
              </p>
              {facts.sourceSummary ? <p className="mt-2 text-xs text-slate-500">{facts.sourceSummary}</p> : null}
            </div>
            <button
              type="button"
              onClick={mergeFacts}
              disabled={isMerging}
              className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300"
            >
              <Save className="h-4 w-4" aria-hidden="true" />
              {isMerging ? "Merging..." : "Merge reviewed facts"}
            </button>
          </div>

          {facts.warnings.length > 0 ? (
            <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              {facts.warnings.join(" ")}
            </div>
          ) : null}

          <div className="grid gap-4 lg:grid-cols-2">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Personal</h3>
              <div className="mt-3 grid gap-3">
                {(["fullName", "headline", "email", "phone", "address"] as const).map((key) => (
                  <label key={key} className="grid gap-1">
                    <span className="flex items-center gap-2 text-sm font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={selection.personal[key]}
                        onChange={(event) =>
                          setSelection((current) => ({
                            ...current,
                            personal: {
                              ...current.personal,
                              [key]: event.target.checked
                            }
                          }))
                        }
                      />
                      {key}
                    </span>
                    <input
                      value={facts.personal[key]}
                      onChange={(event) => updatePersonalField(key, event.target.value)}
                      className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Skills</h3>
              <div className="mt-3 space-y-2">
                {facts.skills.length === 0 ? <p className="text-sm text-slate-600">No skills extracted.</p> : null}
                {facts.skills.map((skill, index) => (
                  <div key={`skill-${index}`} className="grid gap-2 rounded-md border border-slate-200 bg-white p-2 sm:grid-cols-[24px_1fr_1fr]">
                    <input
                      type="checkbox"
                      checked={selection.skills.includes(index)}
                      onChange={() => setSelection((current) => ({ ...current, skills: toggleIndex(current.skills, index) }))}
                      aria-label={`Select skill ${skill.name}`}
                    />
                    <input
                      value={skill.name}
                      onChange={(event) => updateArrayField("skills", index, "name", event.target.value)}
                      className="h-9 rounded-md border border-slate-300 px-2 text-sm"
                    />
                    <input
                      value={skill.category}
                      onChange={(event) => updateArrayField("skills", index, "category", event.target.value)}
                      className="h-9 rounded-md border border-slate-300 px-2 text-sm"
                    />
                    {duplicateHints?.skills[index] ? (
                      <span className="sm:col-span-3 inline-flex items-center gap-1 text-xs text-amber-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Possible duplicate in profile
                      </span>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="grid gap-4 xl:grid-cols-3">
            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Education</h3>
              <div className="mt-3 space-y-3">
                {facts.education.length === 0 ? <p className="text-sm text-slate-600">No education extracted.</p> : null}
                {facts.education.map((education, index) => (
                  <div key={`education-${index}`} className="space-y-2 rounded-md border border-slate-200 bg-white p-2">
                    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={selection.education.includes(index)}
                        onChange={() => setSelection((current) => ({ ...current, education: toggleIndex(current.education, index) }))}
                      />
                      Use education {index + 1}
                    </label>
                    <input value={education.institution} onChange={(event) => updateArrayField("education", index, "institution", event.target.value)} className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Institution" />
                    <input value={education.degree} onChange={(event) => updateArrayField("education", index, "degree", event.target.value)} className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Degree" />
                    <input value={education.major} onChange={(event) => updateArrayField("education", index, "major", event.target.value)} className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Major" />
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input value={education.startYear} onChange={(event) => updateArrayField("education", index, "startYear", event.target.value)} className="h-9 rounded-md border border-slate-300 px-2 text-sm" placeholder="Start year" />
                      <input value={education.endYear} onChange={(event) => updateArrayField("education", index, "endYear", event.target.value)} className="h-9 rounded-md border border-slate-300 px-2 text-sm" placeholder="End year" />
                    </div>
                    {duplicateHints?.education[index] ? <p className="text-xs text-amber-700">Possible duplicate in profile.</p> : null}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Experience</h3>
              <div className="mt-3 space-y-3">
                {facts.experiences.length === 0 ? <p className="text-sm text-slate-600">No experience extracted.</p> : null}
                {facts.experiences.map((experience, index) => (
                  <div key={`experience-${index}`} className="space-y-2 rounded-md border border-slate-200 bg-white p-2">
                    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={selection.experiences.includes(index)}
                        onChange={() => setSelection((current) => ({ ...current, experiences: toggleIndex(current.experiences, index) }))}
                      />
                      Use experience {index + 1}
                    </label>
                    <input value={experience.company} onChange={(event) => updateArrayField("experiences", index, "company", event.target.value)} className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Company" />
                    <input value={experience.role} onChange={(event) => updateArrayField("experiences", index, "role", event.target.value)} className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Role" />
                    <textarea value={experience.description} onChange={(event) => updateArrayField("experiences", index, "description", event.target.value)} className="min-h-20 w-full rounded-md border border-slate-300 px-2 py-2 text-sm" placeholder="Description" />
                    {duplicateHints?.experiences[index] ? <p className="text-xs text-amber-700">Possible duplicate in profile.</p> : null}
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Projects</h3>
              <div className="mt-3 space-y-3">
                {facts.projects.length === 0 ? <p className="text-sm text-slate-600">No projects extracted.</p> : null}
                {facts.projects.map((project, index) => (
                  <div key={`project-${index}`} className="space-y-2 rounded-md border border-slate-200 bg-white p-2">
                    <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
                      <input
                        type="checkbox"
                        checked={selection.projects.includes(index)}
                        onChange={() => setSelection((current) => ({ ...current, projects: toggleIndex(current.projects, index) }))}
                      />
                      Use project {index + 1}
                    </label>
                    <input value={project.name} onChange={(event) => updateArrayField("projects", index, "name", event.target.value)} className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Project name" />
                    <input value={project.techStack} onChange={(event) => updateArrayField("projects", index, "techStack", event.target.value)} className="h-9 w-full rounded-md border border-slate-300 px-2 text-sm" placeholder="Tech stack" />
                    <textarea value={project.description} onChange={(event) => updateArrayField("projects", index, "description", event.target.value)} className="min-h-20 w-full rounded-md border border-slate-300 px-2 py-2 text-sm" placeholder="Description" />
                    {duplicateHints?.projects[index] ? <p className="text-xs text-amber-700">Possible duplicate in profile.</p> : null}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}
    </div>
  );
}
