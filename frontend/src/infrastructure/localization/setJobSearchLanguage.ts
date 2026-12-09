"use server";

import { cookies } from "next/headers";
import { jobSearchLanguageCookie } from "./jobSearchLanguage";

export async function setJobSearchLanguage(formData: FormData) {
  const language = formData.get("language");
  if (language !== "en" && language !== "th") return;

  (await cookies()).set(jobSearchLanguageCookie, language, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}
