"use client";

import { useState } from "react";
import type { ActivityColumn } from "@/features/admin/presentation/activityReport";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";

/** The smallest of 1, 2 or 5 times a power of ten that is at least the value. */
function roundUp(value: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(1, value)));
  return [1, 2, 5, 10].map((step) => step * power).find((step) => step >= value)!;
}

export function ActivityChart({ label, columns }: Readonly<{ label: string; columns: ActivityColumn[] }>) {
  const t = useJobBoardText();
  const locale = useJobSearchLanguage() === "th" ? "th-TH" : "en-US";
  const [pointed, point] = useState<number>();
  const dates = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const numbers = new Intl.NumberFormat(locale);
  const name = (column: ActivityColumn) => column.from === column.to
    ? dates.format(new Date(column.from))
    : dates.formatRange(new Date(column.from), new Date(column.to));
  const top = roundUp(Math.max(...columns.map((column) => column.value)));
  const selected = pointed === undefined ? undefined : columns[pointed];

  return (
    <div>
      <div className="relative mt-4 h-56 pl-12" onPointerLeave={() => point(undefined)}>
        {[1, 0.5, 0].map((share) => (
          <div key={share} aria-hidden="true" className="absolute right-0 left-0 border-t border-slate-200" style={{ bottom: `${share * 100}%` }}>
            <span className="absolute left-0 -translate-y-1/2 bg-white pr-2 text-xs text-slate-500 tabular-nums">{numbers.format(share * top)}</span>
          </div>
        ))}
        <div role="img" aria-label={`${label}. ${name(columns[0])} – ${name(columns[columns.length - 1])}`} className="relative flex h-full items-end">
          {columns.map((column, index) => (
            <div key={column.from} onPointerEnter={() => point(index)} className={`flex h-full min-w-0 flex-1 items-end justify-center px-px ${pointed === index ? "bg-slate-100" : ""}`}>
              <div className="w-full max-w-6 rounded-t bg-emerald-600" style={{ height: `${(100 * column.value) / top}%` }} />
            </div>
          ))}
        </div>
        {selected && (
          <p aria-hidden="true" className="pointer-events-none absolute top-0 z-10 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm whitespace-nowrap shadow-lg"
            style={pointed! < columns.length / 2 ? { right: 0 } : { left: "3rem" }}>
            <strong className="block text-slate-950">{numbers.format(selected.value)}</strong>
            <span className="text-slate-600">{name(selected)}</span>
          </p>
        )}
      </div>
      <div aria-hidden="true" className="mt-2 flex justify-between pl-12 text-xs text-slate-500">
        <span>{dates.format(new Date(columns[0].from))}</span>
        <span>{dates.format(new Date(columns[columns.length - 1].to))}</span>
      </div>
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-semibold text-emerald-800">{t("Show as a table")}</summary>
        <div className="mt-2 max-h-80 overflow-auto" tabIndex={0} role="region" aria-label={label}>
          <table className="w-full text-left">
            <thead><tr><th className="p-2">{t("Date")}</th><th className="p-2">{label}</th></tr></thead>
            <tbody>
              {columns.map((column) => (
                <tr key={column.from} className="border-t border-slate-100"><th className="p-2 font-normal">{name(column)}</th><td className="p-2 tabular-nums">{numbers.format(column.value)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  );
}
