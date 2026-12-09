import { cookies } from "next/headers";
import { jobSearchLanguageCookie, readJobSearchLanguage } from "./jobSearchLanguage";

export async function readJobSearchLanguageCookie() {
  return readJobSearchLanguage((await cookies()).get(jobSearchLanguageCookie)?.value);
}
