"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createEmployerJob } from "@/features/employer/composition/employerDependencies";
import { jobListingTemplates, type JobListingTemplate } from "@/features/employer/infrastructure/http/LaravelJobListingTemplates";
import { EmployerJobForm } from "@/features/employer/presentation/components/EmployerJobForm";
import type { EmployerJobFormValues } from "@/features/employer/presentation/schemas/employerJobSchema";

export default function NewEmployerJobPage() {
  const t = useJobBoardText();
  const router = useRouter();
  const [templates, setTemplates] = useState<JobListingTemplate[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [initial, setInitial] = useState<{ values: EmployerJobFormValues; revision: number }>();
  const [templateError, setTemplateError] = useState(false);
  const [loadingTemplate, setLoadingTemplate] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    jobListingTemplates.list(controller.signal).then(setTemplates).catch(() => {
      if (!controller.signal.aborted) setTemplateError(true);
    });
    return () => controller.abort();
  }, []);

  async function loadTemplateDraft() {
    setLoadingTemplate(true);
    setTemplateError(false);
    try {
      const values = await jobListingTemplates.draft(Number(templateId));
      setInitial((previous) => ({ values, revision: (previous?.revision ?? 0) + 1 }));
    } catch {
      setTemplateError(true);
    } finally {
      setLoadingTemplate(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-4xl">
        <Link href="/employer/jobs" className="text-sm font-bold text-emerald-700 hover:text-emerald-800">
          {t("← Back to job listings")}
        </Link>

        <header className="mt-5 rounded-xl bg-slate-950 px-6 py-8 text-white sm:px-8">
          <p className="text-sm font-semibold text-emerald-300">{t("Employer Portal")}</p>
          <h1 className="mt-2 text-3xl font-bold">{t("Create a job listing")}</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">
            {t("Save the opening as a draft first. You can review and publish it from the jobs dashboard.")}
          </p>
        </header>

        <section className="mt-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <Link href="/employer/jobs/templates" className="mb-4 inline-block text-sm font-semibold text-emerald-800 underline">{t("Manage job listing templates")}</Link>
          {templates.length > 0 && (
            <fieldset disabled={loadingTemplate} className="mb-6 flex flex-wrap items-end gap-3 border-b border-slate-200 pb-5">
              <label className="grid gap-1 text-sm font-semibold">
                {t("Job listing template")}
                <select className="min-h-11 rounded-md border border-slate-300 px-3" value={templateId} onChange={(event) => setTemplateId(event.target.value)}>
                  <option value="">{t("Choose a template")}</option>
                  {templates.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                </select>
              </label>
              <button type="button" disabled={!templateId} onClick={() => void loadTemplateDraft()} className="min-h-11 rounded-md border border-slate-300 px-3 text-sm font-bold disabled:opacity-60">
                {t("Replace form with template")}
              </button>
            </fieldset>
          )}
          {templateError && <p role="alert" className="mb-4 text-sm text-rose-800">{t("Job listing templates could not be loaded.")}</p>}
          <EmployerJobForm
            key={initial?.revision ?? 0}
            defaultValues={initial?.values}
            submitLabel={t("Save draft")}
            onSubmit={async (values) => {
              await createEmployerJob.execute(values);
              router.replace("/employer/jobs");
            }}
          />
        </section>
      </div>
    </main>
  );
}
