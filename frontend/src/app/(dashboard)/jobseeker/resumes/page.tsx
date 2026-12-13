"use client";

import { PrivateFileScanStatus } from "@/features/applications/presentation/components/PrivateFileScanStatus";

import { useEffect, useState, type FormEvent } from "react";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { manageSavedResumes } from "@/features/applications/composition/applicationDependencies";
import type { SavedResume } from "@/features/applications/domain/entities/SavedResume";
import { toResumeUpload, validateResumeFile } from "@/features/applications/presentation/resumeUpload";

const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" });

export default function ResumeLibraryPage() {
  const [items, setItems] = useState<SavedResume[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [pending, setPending] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<SavedResume | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    manageSavedResumes.list().then((resumes) => {
      if (active) setItems(resumes);
    }).catch(() => {
      if (active) setLoadFailed(true);
    });
    return () => { active = false; };
  }, [reload]);

  useEffect(() => {
    if (loadFailed || !items?.some(({ scanStatus }) => scanStatus === "pending" || scanStatus === "unavailable")) return;
    const timer = window.setTimeout(() => setReload((value) => value + 1), 10_000);
    return () => window.clearTimeout(timer);
  }, [items, loadFailed]);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const file = new FormData(form).get("resume");
    const validation = file instanceof File && file.name ? validateResumeFile(file) : "Choose a PDF file.";
    setNotice(null);
    setError(validation);
    if (validation || !(file instanceof File)) return;
    setPending(true);
    try {
      const resume = await manageSavedResumes.upload(await toResumeUpload(file));
      setItems((current) => [resume, ...(current ?? [])]);
      form.reset();
      setNotice("Resume saved.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The resume could not be saved.");
    } finally {
      setPending(false);
    }
  }

  async function remove() {
    if (!removeTarget) return;
    const target = removeTarget;
    setRemoveTarget(null);
    setPending(true);
    setNotice(null);
    setError(null);
    try {
      await manageSavedResumes.remove(target.id);
      setItems((current) => current?.filter((resume) => resume.id !== target.id) ?? []);
      setNotice("Resume removed from your library.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The resume could not be removed.");
    } finally {
      setPending(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <header>
          <h1 className="text-3xl font-bold">Resume library</h1>
          <p className="mt-2 text-slate-700">Save PDFs privately and choose one when you apply for a role.</p>
        </header>
        {notice ? <p role="status" className="rounded-lg bg-emerald-50 p-3 font-semibold text-emerald-900">{notice}</p> : null}
        {error ? <p role="alert" className="rounded-lg bg-rose-50 p-3 text-rose-900">{error}</p> : null}
        {items === null && !loadFailed ? <p role="status">Loading your resumes…</p> : null}
        {loadFailed ? (
          <div className="rounded-xl border border-slate-200 bg-white p-5">
            <p role="alert">Your library could not be loaded.</p>
            <button type="button" className="mt-2 font-bold text-emerald-800 underline" onClick={() => {
              setLoadFailed(false);
              setReload((value) => value + 1);
            }}>Try again</button>
          </div>
        ) : null}
        {items !== null ? (
          <>
            <form onSubmit={upload} className="space-y-3 rounded-xl border border-slate-200 bg-white p-5">
              <label htmlFor="library-resume" className="block font-bold">Resume PDF</label>
              <input id="library-resume" name="resume" type="file" accept=".pdf,application/pdf" required disabled={pending} aria-describedby="library-resume-help" className="block w-full rounded-md border border-slate-300 px-3 py-2 file:mr-3" />
              <p id="library-resume-help" className="text-sm text-slate-600">Maximum 5 MB.</p>
              <button type="submit" disabled={pending} className="rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60">
                Save to library
              </button>
            </form>
            <section aria-labelledby="saved-resumes" className="rounded-xl border border-slate-200 bg-white p-5">
              <h2 id="saved-resumes" className="text-lg font-bold">Saved resumes</h2>
              {items.length === 0 ? <p className="mt-2 text-sm text-slate-600">You have no saved resumes yet.</p> : (
                <ul className="mt-2 divide-y divide-slate-200">
                  {items.map((resume) => (
                    <li key={resume.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
                      <div className="min-w-0">
                        <p className="font-semibold [overflow-wrap:anywhere]">{resume.originalName}</p>
                        <p className="text-sm text-slate-600">{Math.max(1, Math.round(resume.size / 1024))} KB · <time dateTime={resume.createdAt}>{dateFormat.format(new Date(resume.createdAt))}</time></p>
                      </div>
                      <div className="flex gap-4 text-sm font-bold">
                        <PrivateFileScanStatus status={resume.scanStatus} />
                        {(!resume.scanStatus || ["clean", "legacy"].includes(resume.scanStatus)) && <a href={manageSavedResumes.downloadUrl(resume.id)} className="text-emerald-800 underline">Download</a>}
                        <button type="button" disabled={pending} onClick={() => setRemoveTarget(resume)} className="text-rose-800 underline disabled:opacity-60">Remove</button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        ) : null}
      </div>
      <ConfirmActionDialog
        isOpen={removeTarget !== null}
        title="Remove saved resume?"
        description="Submitted applications and saved drafts keep their own copy."
        confirmLabel="Remove resume"
        onConfirm={remove}
        onCancel={() => setRemoveTarget(null)}
      />
    </main>
  );
}
