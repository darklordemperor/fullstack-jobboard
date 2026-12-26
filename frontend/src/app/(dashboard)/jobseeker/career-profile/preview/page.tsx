"use client";

import { ResumePreview } from "@/features/applications/presentation/components/resume/ResumePreview";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";

export default function ResumePreviewPage() {
  return <ResumePreview user={useAuthStore((state) => state.user)} />;
}
