import { beforeEach, describe, expect, it, vi } from "vitest";
import type {
  JobApplication,
  JobApplicationPage,
} from "@/features/applications/domain/entities/JobApplication";
import { LaravelJobApplicationRepository } from "@/features/applications/infrastructure/http/LaravelJobApplicationRepository";

const client = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  patch: vi.fn(),
}));

it.each(["library", "draft"])("preserves %s resume selection and screening answer positions on submission", async source => {
  client.get.mockResolvedValue({});
  client.post.mockResolvedValue({ data: { data: application } });
  await new LaravelJobApplicationRepository().submit(7, {
    coverLetter: application.coverLetter,
    ...(source === "library" ? { savedResumeId: 9 } : { draftResumeRevision: "revision-2" }),
    screeningVersion: "v3", screeningAnswers: ["Yes", null],
    careerProfile: { skills: ["SQL","PHP"], experience: "Five years", portfolioUrl: "https://example.test" },
  });
  const form = client.post.mock.lastCall?.[1] as FormData;
  expect(form.getAll("careerProfile[skills][]")).toEqual(["SQL","PHP"]);
  expect(form.get("careerProfile[experience]")).toBe("Five years");
  expect(form.get("careerProfile[portfolioUrl]")).toBe("https://example.test");
  expect(form.get("screeningAnswers[1]")).toBe("");
  expect(form.get("savedResumeId")).toBe(source === "library" ? "9" : null);
  expect(form.get("draftResumeRevision")).toBe(source === "draft" ? "revision-2" : null);
});

it("sends draft attachment removal with its expected revision and rejects a missing saved draft", async () => {
  client.get.mockResolvedValue({});
  client.post.mockResolvedValue({ data: { data: null } });
  await expect(new LaravelJobApplicationRepository().saveDraft(7, {
    coverLetter: "", expectedRevision: "v4", removeResume: true, careerProfile: { skills: [], experience: null, portfolioUrl: null },
  })).rejects.toThrow("The draft could not be saved.");
  const form = client.post.mock.lastCall?.[1] as FormData;
  expect(form.get("expectedRevision")).toBe("v4");
  expect(form.get("removeResume")).toBe("1");
  expect(form.has("careerProfile[portfolioUrl]")).toBe(false);
});

vi.mock("@/infrastructure/http/apiClient", () => ({ apiClient: client }));

const application: JobApplication = {
  id: 3,
  jobListing: { id: 7, title: "Backend Engineer" },
  hiringTargetReached: false,
  applicant: { id: 8, name: "Jane Candidate", email: "jane@example.com" },
  coverLetter: "I have relevant experience building reliable backend services and working across product teams.",
  resume: { available: true, originalName: "jane-resume.pdf", size: 2048 },
  status: "submitted",
  offer: null,
  statusChangedAt: "2026-10-29T00:00:00.000000Z",
  withdrawnAt: null,
  appliedAt: "2026-10-29T00:00:00.000000Z",
  updatedAt: "2026-10-29T00:00:00.000000Z",
};

const page: JobApplicationPage = {
  items: [application],
  pagination: { currentPage: 1, perPage: 10, lastPage: 1, total: 1 },
  counts: {
    total: 1,
    submitted: 1,
    reviewing: 0,
    shortlisted: 0,
    rejected: 0,
    hired: 0,
    withdrawn: 0,
  },
};

const envelope = <T>(data: T) => ({ data: { success: true, data, message: "OK", errors: null } });

describe("LaravelJobApplicationRepository", () => {
  beforeEach(() => vi.resetAllMocks());

  it("loads the CSRF cookie and submits multipart application data", async () => {
    client.get.mockResolvedValueOnce({});
    client.post.mockResolvedValueOnce(envelope(application));
    const input = {
      coverLetter: application.coverLetter,
      resume: {
        fileName: "jane-resume.pdf",
        mimeType: "application/pdf",
        size: 4,
        bytes: new Uint8Array([37, 80, 68, 70]).buffer,
      },
    };

    await expect(new LaravelJobApplicationRepository().submit(7, input)).resolves.toEqual(application);
    expect(client.get).toHaveBeenCalledWith("/sanctum/csrf-cookie");
    expect(client.post).toHaveBeenCalledWith(
      "/api/v1/job-listings/7/applications",
      expect.any(FormData),
      { headers: { "Content-Type": "multipart/form-data" } },
    );

    const payload = client.post.mock.calls[0][1] as FormData;
    expect(payload.get("coverLetter")).toBe(application.coverLetter);
    const resume = payload.get("resume");
    expect(resume).toBeInstanceOf(Blob);
    expect((resume as Blob).size).toBe(4);
    expect((resume as File).name).toBe("jane-resume.pdf");
  });

  it("maps employer filters to the review endpoint", async () => {
    client.get.mockResolvedValueOnce(envelope(page));
    const filters = {
      status: "submitted" as const,
      search: "Jane",
      page: 1,
      perPage: 10,
    };

    await expect(new LaravelJobApplicationRepository().listForEmployerJob(7, filters)).resolves.toEqual(page);
    expect(client.get).toHaveBeenCalledWith("/api/v1/employer/job-listings/7/applications", {
      params: filters,
    });
  });

  it("maps applicant filters to the candidate history endpoint", async () => {
    client.get.mockResolvedValueOnce(envelope(page));
    const filters = {
      status: "submitted" as const,
      search: "Backend",
      page: 1,
      perPage: 10,
    };

    await expect(new LaravelJobApplicationRepository().listForApplicant(filters)).resolves.toEqual(
      page,
    );
    expect(client.get).toHaveBeenCalledWith("/api/v1/jobseeker/applications", {
      params: filters,
    });
  });

  it("maps status changes to the lifecycle endpoint", async () => {
    client.get.mockResolvedValueOnce({});
    client.patch.mockResolvedValueOnce(envelope({ ...application, status: "reviewing" }));

    await new LaravelJobApplicationRepository().updateStatus(3, "reviewing");
    expect(client.patch).toHaveBeenCalledWith("/api/v1/employer/applications/3/status", {
      status: "reviewing",
    });
  });

  it("maps withdrawals and private resume downloads", async () => {
    client.get.mockResolvedValueOnce({});
    client.patch.mockResolvedValueOnce(envelope({ ...application, status: "withdrawn" }));
    const repository = new LaravelJobApplicationRepository();

    await repository.withdraw(3);

    expect(client.patch).toHaveBeenCalledWith("/api/v1/jobseeker/applications/3/withdraw");
    expect(repository.resumeDownloadUrl(3)).toBe("/api/v1/job-applications/3/resume");
  });

  it("maps send and response to the role-specific offer endpoints", async () => {
    const offer = { id: "a".repeat(32), terms: "Start date to be agreed.", status: "pending", sentAt: application.updatedAt, resolvedAt: null, expiresAt: "2026-11-05T00:00:00.000Z" };
    const offeredApplication = { ...application, status: "shortlisted", offer };
    const accepted = { ...offeredApplication, status: "hired", offer: { ...offer, status: "accepted", resolvedAt: application.updatedAt } };
    client.get.mockResolvedValue({});
    client.post.mockResolvedValue(envelope(offeredApplication));
    client.patch.mockResolvedValue(envelope(accepted));
    const repository = new LaravelJobApplicationRepository();

    await expect(repository.sendOffer(3, offer.terms, offer.expiresAt)).resolves.toEqual(offeredApplication);
    await expect(repository.respondToOffer(3, offer.id, "accept")).resolves.toEqual(accepted);
    expect(client.get).toHaveBeenCalledTimes(2);
    expect(client.post).toHaveBeenCalledWith("/api/v1/employer/applications/3/offers", { terms: offer.terms, expiresAt: offer.expiresAt });
    expect(client.patch).toHaveBeenCalledWith(`/api/v1/jobseeker/applications/3/offers/${offer.id}`, { decision: "accept" });
  });

  it("loads paginated offer versions and protects withdrawal with CSRF", async () => {
    const revoked = { ...application, offer: { id: "b".repeat(32), terms: "Previous terms", status: "revoked", sentAt: application.appliedAt, resolvedAt: application.updatedAt, expiresAt: null } };
    const history = { items: [revoked.offer], pagination: { currentPage: 2, perPage: 10, lastPage: 2, total: 11 } };
    client.get.mockResolvedValueOnce(envelope(history)).mockResolvedValueOnce({});
    client.patch.mockResolvedValueOnce(envelope(revoked));
    const repository = new LaravelJobApplicationRepository();

    await expect(repository.listOffers(3, 2)).resolves.toEqual(history);
    await expect(repository.revokeOffer(3, revoked.offer.id)).resolves.toEqual(revoked);
    expect(client.get).toHaveBeenNthCalledWith(1, "/api/v1/job-applications/3/offers", { params: { page: 2 } });
    expect(client.get).toHaveBeenNthCalledWith(2, "/sanctum/csrf-cookie");
    expect(client.patch).toHaveBeenCalledWith(`/api/v1/employer/applications/3/offers/${revoked.offer.id}/revoke`);
  });
});
