"use client";

import { ProfileSharingForm } from "@/features/applications/presentation/components/ProfileSharingForm";
import { ResumeEditor } from "@/features/applications/presentation/components/resume/ResumeEditor";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";

export default function CareerProfilePage() {
  const t = useJobBoardText();
  const user = useAuthStore((state) => state.user);

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <header>
          <h1 className="text-3xl font-bold">{t("Career profile")}</h1>
          <p className="mt-2 text-slate-700">{t("Your career information is private until you choose who can see it. You also decide what to share with each application.")}</p>
        </header>
        <ResumeEditor user={user} />
        <ProfileSharingForm userId={user?.id} />
      </div>
    </main>
  );
}
