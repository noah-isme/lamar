"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Plus, Save, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useFieldArray, useForm, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { emptyProfileDraft, type LocalProfileDraft } from "@/lib/profile-context";
import { profileDraftSchema } from "@/lib/server/schemas";

type TextFieldProps = {
  label: string;
  name: keyof LocalProfileDraft;
  register: UseFormRegister<LocalProfileDraft>;
  textarea?: boolean;
  error?: string;
};

function TextField({ label, name, register, textarea, error }: TextFieldProps) {
  return (
    <label className="block">
      <span className="text-sm font-medium text-slate-700">{label}</span>
      {textarea ? (
        <textarea
          {...register(name)}
          className="mt-1 min-h-24 w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950"
        />
      ) : (
        <input
          {...register(name)}
          className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-950"
        />
      )}
      {error ? <span className="mt-1 block text-xs text-rose-700">{error}</span> : null}
    </label>
  );
}

function sectionTitle(title: string, description: string) {
  return (
    <div>
      <h2 className="text-sm font-semibold text-slate-950">{title}</h2>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </div>
  );
}

export function ProfileEditor() {
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string>("");
  const [savedAt, setSavedAt] = useState<string>("");

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors }
  } = useForm<LocalProfileDraft>({
    resolver: zodResolver(profileDraftSchema),
    defaultValues: emptyProfileDraft
  });

  const education = useFieldArray({ control, name: "education" });
  const experiences = useFieldArray({ control, name: "experiences" });
  const projects = useFieldArray({ control, name: "projects" });
  const skills = useFieldArray({ control, name: "skills" });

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
          reset({ ...emptyProfileDraft, ...data });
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
  }, [reset]);

  async function saveProfile(profile: LocalProfileDraft) {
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
      reset({ ...emptyProfileDraft, ...data });
      setSavedAt(new Date().toLocaleTimeString());
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Failed to save profile.");
    } finally {
      setIsSaving(false);
    }
  }

  const educationErrors = errors.education as FieldErrors<LocalProfileDraft["education"][number]>[] | undefined;
  const experienceErrors = errors.experiences as FieldErrors<LocalProfileDraft["experiences"][number]>[] | undefined;
  const projectErrors = errors.projects as FieldErrors<LocalProfileDraft["projects"][number]>[] | undefined;
  const skillErrors = errors.skills as FieldErrors<LocalProfileDraft["skills"][number]>[] | undefined;

  return (
    <form className="space-y-5" onSubmit={handleSubmit(saveProfile)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-950">Profile</h1>
          <p className="mt-1 text-sm text-slate-600">Confirmed data used by the question assistant.</p>
        </div>
        <button
          type="submit"
          disabled={isLoading || isSaving}
          className="inline-flex h-10 items-center gap-2 rounded-md bg-teal-600 px-4 text-sm font-semibold text-white hover:bg-teal-700 disabled:cursor-not-allowed disabled:bg-slate-300"
        >
          <Save className="h-4 w-4" aria-hidden="true" />
          {isSaving ? "Saving" : "Save"}
        </button>
      </div>

      {isLoading ? <p className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm text-slate-600">Loading saved profile...</p> : null}
      {error ? <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">{error}</p> : null}
      {savedAt ? <p className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Saved at {savedAt}</p> : null}

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        {sectionTitle("Personal", "Basic confirmed contact and identity fields.")}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <TextField label="Full name" name="fullName" register={register} />
          <TextField label="Headline" name="headline" register={register} />
          <TextField label="Email" name="email" register={register} error={errors.email?.message} />
          <TextField label="Phone" name="phone" register={register} />
          <div className="lg:col-span-2">
            <TextField label="Address" name="address" register={register} textarea />
          </div>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          {sectionTitle("Education", "Schools, universities, degrees, and study periods.")}
          <button
            type="button"
            onClick={() => education.append({ institution: "", degree: "", major: "", startYear: "", endYear: "" })}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add
          </button>
        </div>
        <div className="mt-4 space-y-3">
          {education.fields.length === 0 ? <p className="text-sm text-slate-600">No education added.</p> : null}
          {education.fields.map((field, index) => (
            <div key={field.id} className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="grid gap-3 lg:grid-cols-5">
                <label className="block lg:col-span-2">
                  <span className="text-sm font-medium text-slate-700">Institution</span>
                  <input {...register(`education.${index}.institution`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                  {educationErrors?.[index]?.institution?.message ? <span className="text-xs text-rose-700">{educationErrors[index]?.institution?.message}</span> : null}
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Degree</span>
                  <input {...register(`education.${index}.degree`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Major</span>
                  <input {...register(`education.${index}.major`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                </label>
                <button
                  type="button"
                  onClick={() => education.remove(index)}
                  className="mt-6 inline-flex h-10 items-center justify-center gap-2 rounded-md border border-rose-200 bg-white px-3 text-sm font-medium text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  Remove
                </button>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Start year</span>
                  <input {...register(`education.${index}.startYear`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                  {educationErrors?.[index]?.startYear?.message ? <span className="text-xs text-rose-700">{educationErrors[index]?.startYear?.message}</span> : null}
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">End year</span>
                  <input {...register(`education.${index}.endYear`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                  {educationErrors?.[index]?.endYear?.message ? <span className="text-xs text-rose-700">{educationErrors[index]?.endYear?.message}</span> : null}
                </label>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          {sectionTitle("Work Experience", "Companies, roles, descriptions, and work dates.")}
          <button
            type="button"
            onClick={() => experiences.append({ company: "", role: "", description: "", startDate: "", endDate: "" })}
            className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add
          </button>
        </div>
        <div className="mt-4 space-y-3">
          {experiences.fields.length === 0 ? <p className="text-sm text-slate-600">No work experience added.</p> : null}
          {experiences.fields.map((field, index) => (
            <div key={field.id} className="rounded-md border border-slate-200 bg-slate-50 p-3">
              <div className="grid gap-3 lg:grid-cols-[1fr_1fr_120px]">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Company</span>
                  <input {...register(`experiences.${index}.company`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                  {experienceErrors?.[index]?.company?.message ? <span className="text-xs text-rose-700">{experienceErrors[index]?.company?.message}</span> : null}
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Role</span>
                  <input {...register(`experiences.${index}.role`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                  {experienceErrors?.[index]?.role?.message ? <span className="text-xs text-rose-700">{experienceErrors[index]?.role?.message}</span> : null}
                </label>
                <button type="button" onClick={() => experiences.remove(index)} className="mt-6 inline-flex h-10 items-center justify-center rounded-md border border-rose-200 bg-white px-3 text-sm font-medium text-rose-700 hover:bg-rose-50">
                  Remove
                </button>
              </div>
              <label className="mt-3 block">
                <span className="text-sm font-medium text-slate-700">Description</span>
                <textarea {...register(`experiences.${index}.description`)} className="mt-1 min-h-24 w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" />
              </label>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Start date</span>
                  <input type="date" {...register(`experiences.${index}.startDate`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">End date</span>
                  <input type="date" {...register(`experiences.${index}.endDate`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                </label>
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="grid gap-5 xl:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            {sectionTitle("Projects", "Project evidence for narrative application answers.")}
            <button type="button" onClick={() => projects.append({ name: "", description: "", techStack: "", role: "" })} className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </button>
          </div>
          <div className="mt-4 space-y-3">
            {projects.fields.length === 0 ? <p className="text-sm text-slate-600">No projects added.</p> : null}
            {projects.fields.map((field, index) => (
              <div key={field.id} className="rounded-md border border-slate-200 bg-slate-50 p-3">
                <div className="grid gap-3 sm:grid-cols-[1fr_110px]">
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">Name</span>
                    <input {...register(`projects.${index}.name`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                    {projectErrors?.[index]?.name?.message ? <span className="text-xs text-rose-700">{projectErrors[index]?.name?.message}</span> : null}
                  </label>
                  <button type="button" onClick={() => projects.remove(index)} className="mt-6 inline-flex h-10 items-center justify-center rounded-md border border-rose-200 bg-white px-3 text-sm font-medium text-rose-700 hover:bg-rose-50">
                    Remove
                  </button>
                </div>
                <label className="mt-3 block">
                  <span className="text-sm font-medium text-slate-700">Description</span>
                  <textarea {...register(`projects.${index}.description`)} className="mt-1 min-h-24 w-full resize-y rounded-md border border-slate-300 bg-white px-3 py-2 text-sm" />
                </label>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">Tech stack</span>
                    <input {...register(`projects.${index}.techStack`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                  </label>
                  <label className="block">
                    <span className="text-sm font-medium text-slate-700">Role</span>
                    <input {...register(`projects.${index}.role`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                  </label>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            {sectionTitle("Skills", "Technical and role-related skills.")}
            <button type="button" onClick={() => skills.append({ name: "", category: "" })} className="inline-flex h-9 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-slate-700 hover:bg-slate-50">
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add
            </button>
          </div>
          <div className="mt-4 space-y-3">
            {skills.fields.length === 0 ? <p className="text-sm text-slate-600">No skills added.</p> : null}
            {skills.fields.map((field, index) => (
              <div key={field.id} className="grid gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 sm:grid-cols-[1fr_1fr_110px]">
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Skill</span>
                  <input {...register(`skills.${index}.name`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                  {skillErrors?.[index]?.name?.message ? <span className="text-xs text-rose-700">{skillErrors[index]?.name?.message}</span> : null}
                </label>
                <label className="block">
                  <span className="text-sm font-medium text-slate-700">Category</span>
                  <input {...register(`skills.${index}.category`)} className="mt-1 h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm" />
                </label>
                <button type="button" onClick={() => skills.remove(index)} className="mt-6 inline-flex h-10 items-center justify-center rounded-md border border-rose-200 bg-white px-3 text-sm font-medium text-rose-700 hover:bg-rose-50">
                  Remove
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="rounded-lg border border-slate-200 bg-white p-4">
        {sectionTitle("Preferences", "Sensitive preference answers still require review when used in applications.")}
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          <TextField label="Availability" name="availability" register={register} textarea />
          <TextField label="Expected salary" name="expectedSalary" register={register} textarea />
          <TextField label="Relocation preference" name="relocationPreference" register={register} textarea />
          <TextField label="Current employment" name="currentEmployment" register={register} textarea />
          <TextField label="Contract status" name="contractStatus" register={register} textarea />
          <TextField label="Part-time status" name="partTimeStatus" register={register} textarea />
        </div>
      </section>
    </form>
  );
}
