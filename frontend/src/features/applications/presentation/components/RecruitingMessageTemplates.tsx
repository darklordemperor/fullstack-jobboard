"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

import { useEffect, useState, type FormEvent } from "react";
import { apiClient } from "@/infrastructure/http/apiClient";
import type { components } from "@/infrastructure/http/generated/openapi";

type Template = components["schemas"]["RecruitingMessageTemplate"];
const endpoint = "/api/v1/employer/message-templates";
const control = "min-h-10 rounded-md border border-slate-300 px-2 text-sm disabled:opacity-60";

export function RecruitingMessageTemplates({ body, onSelect }: { body: string; onSelect: (body: string) => void }) {
  const t = useJobBoardText();
  const [items, setItems] = useState<Template[]>([]);
  const [name, setName] = useState("");
  const [selected, setSelected] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "failed">("idle");

  useEffect(() => {
    const abort = new AbortController();
    apiClient.get<{ data: Template[] }>(endpoint, { signal: abort.signal }).then(({ data }) => setItems(data.data)).catch(() => {
      if (!abort.signal.aborted) setStatus("failed");
    });
    return () => abort.abort();
  }, []);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("saving");
    try {
      await apiClient.get("/sanctum/csrf-cookie");
      const { data } = await apiClient.put<{ data: Template }>(endpoint, { name: name.trim(), body: body.trim() });
      setItems((previous) => [...previous.filter((item) => item.id !== data.data.id), data.data]);
      setSelected(String(data.data.id));
      setStatus("saved");
    } catch {
      setStatus("failed");
    }
  }

  return (
    <details className="space-y-3 rounded-md border border-slate-200 p-3 text-sm">
      <summary className="cursor-pointer font-semibold">{t("Message templates")}</summary>
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1">{t("Use a template")}
          <select value={selected} onChange={(event) => setSelected(event.target.value)} className={control}>
            <option value="">{t("Choose a template")}</option>
            {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <button type="button" className={control} disabled={!selected} onClick={() => {
          const template = items.find((item) => String(item.id) === selected);
          if (template) onSelect(template.body);
        }}>{t("Replace message with template")}</button>
      </div>
      <form onSubmit={(event) => void save(event)} className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1">{t("Template name")}
          <input value={name} onChange={(event) => setName(event.target.value)} required maxLength={100} className={control} />
        </label>
        <button type="submit" disabled={status === "saving" || !body.trim() || !name.trim()} className={control}>{t("Save or replace from current message")}</button>
      </form>
      {status === "saved" && <p role="status">{t("Message template saved.")}</p>}
      {status === "failed" && <p role="alert" className="text-rose-800">{t("Message templates could not be loaded or saved.")}</p>}
    </details>
  );
}
