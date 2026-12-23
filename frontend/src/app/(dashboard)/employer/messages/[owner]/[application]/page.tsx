"use client";

import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { use, useEffect, useState } from "react";
import { recruitingTeam } from "@/features/employer/infrastructure/http/LaravelRecruitingTeamRepository";
import { selectRecruitingWorkspace } from "@/infrastructure/http/recruitingWorkspace";

export default function AssignedMessagePage({ params }: { params: Promise<{owner: string; application: string}> }) {
  const t = useJobBoardText();
  const { owner, application } = use(params);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    recruitingTeam.get().then(team => {
      if (!active) return;
      const membership = team.workspaces.find(item => item.ownerId === Number(owner) && item.manageApplications);
      if (!membership || !/^\d+$/.test(application) || !selectRecruitingWorkspace(membership)) return setFailed(true);
      const view = new URLSearchParams(window.location.search).get("view");
      const fragment = view === "follow-ups" ? "#follow-ups" : view === "application" ? "" : "#application-messages";
      window.location.replace(`/employer/applications/${application}${fragment}`);
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [owner, application]);
  return <p role="status">{failed ? t("This conversation is unavailable in this workspace.") : t("Opening conversation…")}</p>;
}
