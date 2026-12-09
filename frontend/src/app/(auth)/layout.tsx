import { JobSearchLanguagePicker } from "@/infrastructure/localization/JobSearchLanguagePicker";
import { readJobSearchLanguageCookie } from "@/infrastructure/localization/readJobSearchLanguageCookie";

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const language = await readJobSearchLanguageCookie();
  return (
    <div className="relative">
      <div className="absolute right-4 top-3 z-10"><JobSearchLanguagePicker language={language} /></div>
      {children}
    </div>
  );
}
