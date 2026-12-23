import { afterEach, expect, it, vi } from "vitest";
import { AxiosError } from "axios";
import { apiClient } from "@/infrastructure/http/apiClient";
import { LaravelRecruiterNoteRepository } from "@/features/applications/infrastructure/http/LaravelRecruiterNoteRepository";
import { LaravelNotificationRepository } from "@/features/notifications/infrastructure/http/LaravelNotificationRepository";
import { NotificationRequestError } from "@/features/notifications/application/errors/NotificationRequestError";
import { InterviewRequestError } from "@/features/interviews/application/errors/InterviewRequestError";
import { EmployerJobRequestError } from "@/features/employer/application/errors/EmployerJobRequestError";
import { validateResumeFile, toResumeUpload } from "@/features/applications/presentation/resumeUpload";
import { readPublicJobSearch, publicJobSearchHref } from "@/features/jobs/presentation/publicJobSearch";

afterEach(() => { vi.restoreAllMocks(); });

it("loads a notes page and obtains CSRF protection before posting to that application", async () => {
  const notes = new LaravelRecruiterNoteRepository();
  const result = { items: [], pagination: { currentPage: 2 } };
  const get = vi.spyOn(apiClient, "get").mockResolvedValue({ data: { data: result } });
  const post = vi.spyOn(apiClient, "post").mockResolvedValue({});
  const signal = new AbortController().signal;
  expect(await notes.list(8, 2, signal)).toEqual(result);
  expect(get).toHaveBeenCalledWith("/api/v1/employer/applications/8/notes", { params: { page: 2 }, signal });
  await notes.add(8, { clientKey: "key-1", body: "Available Friday" });
  expect(get).toHaveBeenLastCalledWith("/sanctum/csrf-cookie");
  expect(get.mock.invocationCallOrder[1]).toBeLessThan(post.mock.invocationCallOrder[0]);
  expect(post).toHaveBeenCalledWith("/api/v1/employer/applications/8/notes", { clientKey: "key-1", body: "Available Friday" });
});

it("translates failed notification requests into a typed error", async () => {
  vi.spyOn(apiClient, "get").mockRejectedValue(new AxiosError("Connection lost"));
  const request = new LaravelNotificationRepository().list();
  await expect(request).rejects.toBeInstanceOf(NotificationRequestError);
  await expect(request).rejects.toThrow("Connection lost");
});

it("retains field validation errors for interview and job forms", () => {
  const errors = { title: ["Required"] };
  expect(new InterviewRequestError("Invalid", 422, errors)).toMatchObject({ status: 422, errors });
  expect(new EmployerJobRequestError("Invalid", 422, errors)).toMatchObject({ status: 422, fieldErrors: errors });
});

it("validates PDF names, MIME and size and preserves upload bytes", async () => {
  const file = new File(["PDF"], "candidate.PDF");
  expect(validateResumeFile(file)).toBeNull();
  expect(validateResumeFile(new File([], "candidate.pdf", { type: "text/plain" }))).toMatch(/PDF/);
  expect(validateResumeFile(new File([], "candidate.txt"))).toMatch(/PDF/);
  expect(validateResumeFile(new File([new Uint8Array(5 * 1024 * 1024 + 1)], "large.pdf"))).toMatch(/5 MB/);
  expect(await toResumeUpload(file)).toEqual({
    fileName: "candidate.PDF", mimeType: "application/pdf", size: 3, bytes: await file.arrayBuffer(),
  });
});

it("retains valid public search filters in pagination and drops invalid values", () => {
  const filters = readPublicJobSearch({ keyword: "  engineer ", salaryCap: "0", employmentType: ["remote", "unknown"] });
  const href = new URL(publicJobSearchHref(filters, 2), "https://example.test");
  expect(Object.fromEntries(href.searchParams)).toEqual({ keyword: "engineer", salaryCap: "0", employmentType: "remote", page: "2" });
  expect(publicJobSearchHref(readPublicJobSearch({ salaryCap: "10000001", page: "-3", sort: "invalid" }), 1)).toBe("/jobs");
});
