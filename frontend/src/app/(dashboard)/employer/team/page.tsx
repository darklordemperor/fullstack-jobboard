"use client";

import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { ConfirmActionDialog } from "@/components/ui/ConfirmActionDialog";
import { JobBoardIcon } from "@/components/ui/JobBoardIcon";
import { recruitingTeam, type RecruitingMember, type RecruitingPermissions, type RecruitingTeam } from "@/features/employer/infrastructure/http/LaravelRecruitingTeamRepository";
import { useRecruitingWorkspace } from "@/features/employer/presentation/hooks/useRecruitingWorkspace";
import { OnboardingTemplateEditor } from "@/features/employer/presentation/components/OnboardingTemplateEditor";
import { RecruitingActivity } from "@/features/employer/presentation/components/RecruitingActivity";
import { selectRecruitingWorkspace, type RecruitingWorkspaceSelection } from "@/infrastructure/http/recruitingWorkspace";

const panelClass = "space-y-3 rounded-xl border border-slate-200 bg-white p-5";
const primaryButton = "rounded-md bg-emerald-700 px-3 py-2 text-sm font-bold text-white hover:bg-emerald-800 disabled:opacity-60";
const secondaryButton = "rounded-md border border-slate-300 px-3 py-2 text-sm font-bold text-emerald-800 hover:bg-emerald-50 disabled:opacity-60";
const dateFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short" });

const activityLabels: Record<string, string> = {
  "team.invited": "Invited a recruiter", "team.accepted": "Accepted an invitation",
  "team.invitationResent": "Resent an invitation email",
  "team.permissionsChanged": "Changed recruiter permissions", "team.revoked": "Revoked recruiter access",
  "listings.store": "Created a listing", "listings.update": "Updated a listing",
  "listings.duplicate": "Duplicated a listing", "listings.publish": "Published a listing", "listings.close": "Closed a listing",
  "applications.updateStatus": "Changed an application stage", "applications.sendOffer": "Sent a job offer", "applications.contactPerson": "Wrote to a jobseeker",
  "applications.revokeOffer": "Withdrew a job offer", "applications.store": "Scheduled an interview",
  "applications.assignRecruiter": "Changed the assigned recruiter", "applications.approveOffer": "Approved a job offer",
  "applications.returnOffer": "Returned a draft job offer", "applications.resolveOffer": "Reviewed a draft job offer",
  "applications.storeRecruiterNote": "Added a recruiter note",
  "applications.reschedule": "Rescheduled an interview", "applications.resolveReschedule": "Responded to an interview reschedule request",
  "applications.cancel": "Cancelled an interview", "applications.complete": "Completed an interview",
  "applications.noShow": "Recorded an interview no-show",
};

function permissions(fields: FormData): RecruitingPermissions {
  return { manageListings: fields.has("manageListings"), manageApplications: fields.has("manageApplications") };
}

function PermissionFields({ values }: { values: RecruitingPermissions }) {
  const t = useJobBoardText();
  return (
    <fieldset className="flex flex-wrap gap-3 text-sm">
      <legend className="mb-1 font-semibold">{t("Permissions")}</legend>
      <label className="flex items-center gap-2"><input type="checkbox" name="manageListings" defaultChecked={values.manageListings} className="accent-emerald-700" /> {t("Manage listings")}</label>
      <label className="flex items-center gap-2"><input type="checkbox" name="manageApplications" defaultChecked={values.manageApplications} className="accent-emerald-700" /> {t("Manage applications")}</label>
    </fieldset>
  );
}

export default function RecruitingTeamPage() {
  const t = useJobBoardText();
  const workspace = useRecruitingWorkspace();
  const [team, setTeam] = useState<RecruitingTeam | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [revocation, setRevocation] = useState<RecruitingMember | null>(null);

  useEffect(() => {
    let active = true;
    recruitingTeam.get().then((data) => {
      if (active) setTeam(data);
    }).catch(() => {
      if (active) setLoadFailed(true);
    });
    return () => { active = false; };
  }, [reload]);

  async function mutate(action: () => Promise<void>, message: string) {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await action();
      setNotice(message);
      setTeam(await recruitingTeam.get());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The team could not be updated. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    void mutate(async () => {
      await recruitingTeam.invite({ email: String(fields.get("email")).trim(), ...permissions(fields) });
      form.reset();
    }, "Invitation created. The email is queued and its link is valid for seven days.");
  }

  function switchWorkspace(selected: RecruitingWorkspaceSelection | null) {
    if (selectRecruitingWorkspace(selected)) {
      // Start a fresh document so pending requests and cached dashboard pages cannot retain the old workspace.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/employer/jobs");
    } else {
      setError("This browser could not save your workspace selection.");
    }
  }

  return (
    <main className="min-h-screen bg-slate-50 px-5 py-8 text-slate-950 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-5">
        <header>
          <h1 className="text-3xl font-bold">{t("Recruiting team")}</h1>
          <p className="mt-2 text-slate-700">{t("Manage access to your workspace or open a team you have joined.")}</p>
        </header>
        {notice ? <p role="status" className="rounded-md bg-emerald-50 p-3 font-semibold text-emerald-900">{notice}</p> : null}
        {error ? <p role="alert" className="rounded-md bg-rose-50 p-3 text-rose-900">{error}</p> : null}
        <section aria-labelledby="workspace-options" className={panelClass}>
          <h2 id="workspace-options" className="text-lg font-bold">{t("Workspaces")}</h2>
          {(!workspace || workspace.manageApplications) && <Link href="/employer/workday" className="text-sm font-semibold text-emerald-800 underline">{t("Open recruiter workday")}</Link>}
          <p className="text-sm">{t("Current workspace ·")} {workspace?.ownerName ?? "My workspace"}</p>
          <button type="button" onClick={() => switchWorkspace(null)} className={secondaryButton}>{t("Open my workspace")}</button>
          {team?.workspaces.map((option) => (
            <div key={option.id} className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
              <div>
                <p className="font-semibold">{option.ownerName}</p>
                <p className="text-sm text-slate-600">{[option.manageListings && "Listings", option.manageApplications && "Applications"].filter(Boolean).join(" · ")}</p>
              </div>
              <button type="button" className={secondaryButton} onClick={() => switchWorkspace(option)}>{t("Open")} {option.ownerName} {t("workspace")}</button>
            </div>
          ))}
        </section>
        {!workspace && <OnboardingTemplateEditor />}
        {team === null && !loadFailed ? <LoadingSkeleton label={t("Loading recruiting team…")} shape="rows" /> : null}
        {loadFailed ? (
          <div className={panelClass}>
            <p role="alert">{t("The recruiting team could not be loaded.")}</p>
            <button type="button" className={secondaryButton} onClick={() => { setLoadFailed(false); setReload((value) => value + 1); }}>{t("Try again")}</button>
          </div>
        ) : null}
        {team ? (
          <>
            {team.invitations.length > 0 ? (
              <section aria-labelledby="pending-invitations" className={panelClass}>
                <h2 id="pending-invitations" className="text-lg font-bold">{t("Invitations for you")}</h2>
                {team.invitations.map((invitation) => (
                  <div key={invitation.id} className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p>{invitation.ownerName} {t("invited you to their team.")}</p>
                      <p className="text-sm text-slate-600">{t("Expires")} <time dateTime={invitation.invitationExpiresAt}>{dateFormat.format(new Date(invitation.invitationExpiresAt))}</time></p>
                    </div>
                    <button type="button" disabled={busy} className={primaryButton} onClick={() => void mutate(() => recruitingTeam.accept(invitation.id), "Invitation accepted.")}>{t("Accept invitation")}</button>
                  </div>
                ))}
              </section>
            ) : null}
            <section aria-labelledby="invite-recruiter" className={panelClass}>
              <h2 id="invite-recruiter" className="text-lg font-bold">{t("Invite to my workspace")}</h2>
              <form onSubmit={invite} className="space-y-3">
                <label className="block text-sm font-semibold">
                  {t("Recruiter email")}
                  <input type="email" name="email" required maxLength={255} className="mt-1 block w-full max-w-sm rounded-md border border-slate-300 px-3 py-2" />
                </label>
                <PermissionFields values={{ manageListings: true, manageApplications: true }} />
                <button type="submit" disabled={busy} className={`inline-flex items-center gap-2 ${primaryButton}`}>
                  <JobBoardIcon name="mail" />
                  {t("Invite recruiter")}
                </button>
              </form>
            </section>
            <section aria-labelledby="members" className={panelClass}>
              <h2 id="members" className="text-lg font-bold">{t("My workspace members")}</h2>
              {team.members.length === 0 ? <p className="text-sm text-slate-600">{t("You have no recruiters or invitations yet.")}</p> : null}
              {team.members.map((member) => (
                <article key={`${member.id}-${member.manageListings}-${member.manageApplications}`} className="space-y-2 border-t border-slate-100 pt-3">
                  <p className="font-semibold [overflow-wrap:anywhere]">{member.email} · <span className="capitalize">{member.invitationExpired ? t("expired") : member.status}</span></p>
                  {member.status === "pending" && member.invitationExpiresAt ? (
                    <p className="text-sm text-slate-600">{member.invitationExpired ? t("Expired") : t("Expires")} <time dateTime={member.invitationExpiresAt}>{dateFormat.format(new Date(member.invitationExpiresAt))}</time></p>
                  ) : null}
                  {member.status !== "revoked" ? (
                    <form onSubmit={(event) => {
                      event.preventDefault();
                      const input = permissions(new FormData(event.currentTarget));
                      void mutate(() => recruitingTeam.update(member.id, input), "Permissions updated.");
                    }} className="space-y-2">
                      <PermissionFields values={member} />
                      <div className="flex flex-wrap gap-3">
                        <button type="submit" disabled={busy} className={secondaryButton}>{t("Save permissions")}</button>
                        {member.status === "pending" ? (
                          <button type="button" disabled={busy} className={secondaryButton} onClick={() => void mutate(() => recruitingTeam.resend(member.id), "New invitation email queued.")}>{t("Resend invitation")}</button>
                        ) : null}
                        <button type="button" disabled={busy} onClick={() => setRevocation(member)} className="text-sm font-bold text-rose-800 underline disabled:opacity-60">{t("Revoke access")}</button>
                      </div>
                    </form>
                  ) : null}
                </article>
              ))}
            </section>
            <RecruitingActivity labels={activityLabels} />
          </>
        ) : null}
      </div>
      <ConfirmActionDialog
        isOpen={revocation !== null}
        title={t("Revoke recruiter access?")}
        description={revocation ? `${revocation.email} will lose access to your workspace.` : ""}
        confirmLabel={t("Revoke access")}
        onConfirm={async () => {
          if (!revocation) return;
          const id = revocation.id;
          setRevocation(null);
          await mutate(() => recruitingTeam.revoke(id), "Recruiter access revoked.");
        }}
        onCancel={() => setRevocation(null)}
      />
    </main>
  );
}
