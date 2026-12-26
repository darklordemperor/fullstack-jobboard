"use client";

import { useEffect, useId, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { thaiProvinces, type ThaiProvince } from "@/features/applications/domain/thaiProvinces";
import { onlineResumes } from "@/features/applications/infrastructure/http/LaravelOnlineResume";
import { useJobBoardText, useJobSearchLanguage } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { monthNames, provinceName, yearName } from "./resumeLabels";

export const inputClass = "mt-1 block w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm font-normal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700";
const provinces = Object.keys(thaiProvinces) as ThaiProvince[];

/** An empty field is saved as null. */
export function textOf(form: FormData, name: string): string | null {
  return String(form.get(name) ?? "").trim() || null;
}
export function monthOf(form: FormData, name: string): string | null {
  const [year, month] = [form.get(`${name}-year`), form.get(`${name}-month`)];
  return year && month ? `${year}-${month}` : null;
}

export function FieldGroup({ title, badge, children }: { title: string; badge: "Must be filled in" | "Recommended" | "Optional"; children: ReactNode }) {
  const t = useJobBoardText();
  return (
    <fieldset className="space-y-4 border-t border-slate-200 pt-5 first:border-0 first:pt-0">
      <legend className="float-left mb-4 w-full font-bold">{t(title)} <SectionBadge>{badge}</SectionBadge></legend>
      <div className="clear-both space-y-4">{children}</div>
    </fieldset>
  );
}

export function SectionBadge({ children }: { children: string }) {
  const t = useJobBoardText();
  return <span className="ml-1 inline-block rounded-full border border-emerald-700 px-2 py-0.5 text-xs font-semibold text-emerald-800">{t(children)}</span>;
}

function Label({ text, required, children }: { text: string; required?: boolean; children: ReactNode }) {
  const t = useJobBoardText();
  return <label className="block text-sm font-semibold">{t(text)}{required && <span aria-hidden="true" className="text-rose-700"> *</span>}{children}</label>;
}

export function TextField({ label, value, ...input }: { label: string; value?: string | null } & Omit<InputHTMLAttributes<HTMLInputElement>, "value">) {
  return <Label text={label} required={input.required}><input {...input} defaultValue={value ?? ""} className={inputClass} /></Label>;
}

export function LongTextField({ label, name, value, limit, placeholder }: { label: string; name: string; value?: string | null; limit: number; placeholder?: string }) {
  const t = useJobBoardText();
  const [length, setLength] = useState(value?.length ?? 0);
  const id = useId();
  return (
    <div>
      <Label text={label}>
        <textarea name={name} rows={4} maxLength={limit} defaultValue={value ?? ""} placeholder={placeholder && t(placeholder)} aria-describedby={id} onChange={(event) => setLength(event.target.value.length)} className={inputClass} />
      </Label>
      <p id={id} className="mt-1 text-right text-xs text-slate-600">{length.toLocaleString("en")}/{limit.toLocaleString("en")}</p>
    </div>
  );
}

export function ChoiceField<Value extends string>({ label, name, value, options, required }: { label: string; name: string; value?: Value | null; options: Record<Value, string>; required?: boolean }) {
  const t = useJobBoardText();
  return (
    <Label text={label} required={required}>
      <select name={name} required={required} defaultValue={value ?? ""} className={inputClass}>
        <option value="">{t("Please choose")}</option>
        {(Object.keys(options) as Value[]).map((option) => <option key={option} value={option}>{t(options[option])}</option>)}
      </select>
    </Label>
  );
}

export function ProvinceOptions({ except = [] }: { except?: ThaiProvince[] }) {
  const language = useJobSearchLanguage();
  const names = provinces.filter((province) => !except.includes(province)).map((province) => ({ province, name: provinceName(language, province) }));
  if (language === "th") names.sort((a, b) => a.name.localeCompare(b.name, "th"));
  return names.map(({ province, name }) => <option key={province} value={province}>{name}</option>);
}

export function ProvinceField({ label, value }: { label: string; value?: ThaiProvince | null }) {
  const t = useJobBoardText();
  return (
    <Label text={label}>
      <select name="province" defaultValue={value ?? ""} className={inputClass}>
        <option value="">{t("Please choose")}</option>
        <ProvinceOptions />
      </select>
    </Label>
  );
}

/** Suggests the fields of open jobs. Any other text is fine too. */
export function JobFieldInput({ label, name, value }: { label: string; name: string; value?: string | null }) {
  const id = useId();
  const [fields, setFields] = useState<string[]>([]);
  useEffect(() => {
    let active = true;
    onlineResumes.jobFields().then((found) => { if (active) setFields(found); }, () => undefined);
    return () => { active = false; };
  }, []);
  return (
    <>
      <TextField label={label} name={name} value={value} maxLength={100} list={id} />
      <datalist id={id}>{fields.map((field) => <option key={field} value={field} />)}</datalist>
    </>
  );
}

export function MonthField({ label, name, value, required }: { label: string; name: string; value?: string | null; required?: boolean }) {
  const t = useJobBoardText();
  const language = useJobSearchLanguage();
  const [year = "", month = ""] = value?.split("-") ?? [];
  const [chosen, setChosen] = useState({ year, month });
  const both = required || chosen.year !== "" || chosen.month !== "";
  const thisYear = new Date().getFullYear();
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{t(label)}{required && <span aria-hidden="true" className="text-rose-700"> *</span>}</legend>
      <div className="grid grid-cols-2 gap-3">
        <select name={`${name}-month`} aria-label={`${t(label)}: ${t("Month")}`} required={both} value={chosen.month} onChange={(event) => setChosen({ ...chosen, month: event.target.value })} className={inputClass}>
          <option value="">{t("Month")}</option>
          {monthNames(language).map((text, index) => <option key={text} value={String(index + 1).padStart(2, "0")}>{text}</option>)}
        </select>
        <select name={`${name}-year`} aria-label={`${t(label)}: ${t("Year")}`} required={both} value={chosen.year} onChange={(event) => setChosen({ ...chosen, year: event.target.value })} className={inputClass}>
          <option value="">{t("Year")}</option>
          {Array.from({ length: thisYear - 1949 }, (_, index) => thisYear - index).map((option) => <option key={option} value={option}>{yearName(language, option)}</option>)}
        </select>
      </div>
    </fieldset>
  );
}
