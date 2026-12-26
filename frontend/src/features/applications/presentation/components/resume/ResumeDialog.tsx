"use client";

import axios from "axios";
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

export const dialogButton = "rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50 disabled:opacity-60";

export function saveProblem(error: unknown): string {
  const detail = axios.isAxiosError<{ errors?: Record<string, string[]> }>(error) ? error.response?.data : undefined;
  return (detail?.errors && Object.values(detail.errors).flat()[0]) || "Your changes could not be saved. Try again.";
}

interface ResumeDialogProps {
  title: string;
  description?: string;
  onClose: () => void;
  /** Resolves when the change is stored. The window then closes. */
  onSave?: (form: FormData) => Promise<unknown>;
  onRemove?: () => Promise<unknown>;
  children: ReactNode;
}

/** The title and the buttons stay in place while the fields scroll. */
export function ResumeDialog({ title, description, onClose, onSave, onRemove, children }: ResumeDialogProps) {
  const t = useJobBoardText();
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  useEffect(() => { dialog.current?.showModal(); }, []);

  // Closing the window itself moves the focus back to the button that opened it.
  const close = () => dialog.current?.close();

  async function run(change: () => Promise<unknown>) {
    setBusy(true);
    setProblem("");
    try {
      await change();
      close();
    } catch (error) {
      setProblem(saveProblem(error));
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || !onSave) return;
    const form = new FormData(event.currentTarget);
    void run(() => onSave(form));
  }

  return (
    <dialog ref={dialog} aria-labelledby={`${id}-title`} aria-describedby={description ? `${id}-help` : undefined} onClose={onClose}
      className="m-auto max-h-[min(92dvh,48rem)] w-[calc(100%_-_1.5rem)] max-w-xl overflow-hidden rounded-xl border border-slate-200 bg-white p-0 text-slate-950 shadow-xl open:flex open:flex-col">
      <form onSubmit={submit} className="flex min-h-0 flex-col">
        <header className="border-b border-slate-200 py-4 pr-14 pl-5">
          <h2 id={`${id}-title`} className="text-lg font-bold">{title}</h2>
          {description && <p id={`${id}-help`} className="mt-1 text-sm text-slate-600">{description}</p>}
        </header>
        <div className="min-h-0 space-y-6 overflow-y-auto px-5 py-5">{children}</div>
        {problem && <p role="alert" className="px-5 pb-3 text-sm font-semibold text-rose-800">{t(problem)}</p>}
        <footer className="flex flex-wrap items-center gap-3 border-t border-slate-200 px-5 py-4">
          {onRemove && <button type="button" disabled={busy} onClick={() => void run(onRemove)} className="mr-auto text-sm font-bold text-rose-800 underline disabled:opacity-60">{t("Delete this entry")}</button>}
          <button type="button" onClick={close} className={`ml-auto ${dialogButton}`}>{t(onSave ? "Cancel" : "Close")}</button>
          {onSave && <button type="submit" disabled={busy} className="rounded-md bg-emerald-700 px-6 py-2.5 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60">{t(busy ? "Saving…" : "Save")}</button>}
        </footer>
        {/* Last in the page order, so the first field gets the focus. */}
        <button type="button" aria-label={t("Close window")} onClick={close} className="absolute top-3 right-3 grid size-9 place-items-center rounded-md text-xl leading-none hover:bg-slate-100">×</button>
      </form>
    </dialog>
  );
}
