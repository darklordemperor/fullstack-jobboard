"use client";

import { useState } from "react";
import { onlineResumes } from "@/features/applications/infrastructure/http/LaravelOnlineResume";
import { useJobBoardText } from "@/infrastructure/localization/JobSearchLanguageProvider";
import type { ResumeFormProps } from "./EntryForms";
import { ProfilePicture } from "./ProfilePicture";
import { ResumeDialog, saveProblem } from "./ResumeDialog";

const side = 640;

/** Cuts the middle square out of a photo in the browser, so a large phone photo uploads quickly. */
export async function squarePhoto(file: Blob): Promise<Blob> {
  const picture = await createImageBitmap(file);
  const length = Math.min(picture.width, picture.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = Math.min(side, length);
  canvas.getContext("2d")!.drawImage(picture, (picture.width - length) / 2, (picture.height - length) / 2, length, length, 0, 0, canvas.width, canvas.height);
  picture.close();
  // A white background would show in dark mode, so transparent pictures stay transparent.
  const type = file.type === "image/png" ? "image/png" : "image/jpeg";
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("The picture is empty."))), type, 0.9));
}

export function PhotoForm({ resume, name, onClose, onSaved }: ResumeFormProps & { name: string }) {
  const t = useJobBoardText();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");

  async function run(change: () => ReturnType<typeof onlineResumes.savePhoto>) {
    setBusy(true);
    setProblem("");
    try {
      onSaved(await change());
    } catch (error) {
      setProblem(saveProblem(error));
    } finally {
      setBusy(false);
    }
  }

  async function choose(file: File | undefined) {
    if (!file) return;
    let photo: Blob;
    try {
      photo = await squarePhoto(file);
    } catch {
      setProblem("This picture could not be read. Choose another PNG, JPEG or WebP file.");
      return;
    }
    await run(() => onlineResumes.savePhoto(photo));
  }

  return (
    <ResumeDialog title={t("Profile picture")} description={t("People who can see your profile also see this picture.")} onClose={onClose}>
      <div className="flex flex-col items-center gap-5">
        <ProfilePicture url={resume.photoUrl} name={name} size={200} />
        <div className="flex flex-wrap items-center justify-center gap-4">
          <label className="cursor-pointer rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-emerald-700 hover:bg-emerald-800">
            {t(busy ? "Saving…" : "Upload a picture")}
            <input type="file" accept="image/png,image/jpeg,image/webp" disabled={busy} className="sr-only" onChange={(event) => { void choose(event.target.files?.[0]); event.target.value = ""; }} />
          </label>
          {resume.photoUrl && <button type="button" disabled={busy} onClick={() => void run(() => onlineResumes.removePhoto())} className="text-sm font-bold text-rose-800 underline">{t("Remove the picture")}</button>}
        </div>
        {problem && <p role="alert" className="text-sm font-semibold text-rose-800">{t(problem)}</p>}
      </div>
    </ResumeDialog>
  );
}
