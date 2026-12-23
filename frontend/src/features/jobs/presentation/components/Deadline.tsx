"use client";

import { useEffect, useState } from "react";
import { jobSearchText } from "@/infrastructure/localization/jobSearchMessages";
import type { JobSearchLanguage } from "@/infrastructure/localization/jobSearchLanguage";

export function Deadline({ date, language }: { date: string; language: JobSearchLanguage }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const days = Math.floor((Date.parse(date + "T23:59:59.999+07:00") - now) / 86400000);
  if (days < 0) return null;
  return <span className={days <= 3 ? "rounded bg-amber-100 px-2 py-1 font-bold text-amber-950" : "text-slate-600"}>
    {days === 0 ? jobSearchText(language, "Closes today") : jobSearchText(language, "Days left") + ": " + days}
  </span>;
}
