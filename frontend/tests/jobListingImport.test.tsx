// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AxiosError, AxiosHeaders } from "axios";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as report from "@/components/ui/reportPeriod";
import type { JobImportRow } from "@/features/employer/infrastructure/http/importJobListings";
import { JobListingImport } from "@/features/employer/presentation/components/JobListingImport";
import { apiClient } from "@/infrastructure/http/apiClient";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";

const row = (changes: Partial<JobImportRow>): JobImportRow => ({
  row: 2, errors: [], duplicate: false, title: "Baker", location: "Bangkok", employmentType: "full_time", workMode: null, category: "Food",
  salaryMinimum: "20000", salaryMaximum: "25000", hiringTarget: null, applicationDeadline: "2027-01-31", ...changes,
});
const answer = (rows: JobImportRow[], saved = 0) => ({ data: { data: { rows, saved } } });
const choose = (label = "Choose CSV file") => fireEvent.change(screen.getByLabelText(label), { target: { files: [new File(["x"], "jobs.csv")] } });
beforeEach(() => { vi.spyOn(apiClient, "get").mockResolvedValue({}); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("shows every job before saving all of them as drafts", async () => {
  const post = vi.spyOn(apiClient, "post").mockResolvedValueOnce(answer([row({}), row({ row: 3, title: "Cook", duplicate: true })])).mockResolvedValueOnce(answer([], 2));
  render(<JobListingImport />);
  choose();
  await screen.findByRole("rowheader", { name: "Baker" });
  expect(screen.getByText("Ready")).toBeTruthy();
  expect(screen.getByText("You already have this job in this location")).toBeTruthy();
  expect((post.mock.calls[0][1] as FormData).has("save")).toBe(false);

  fireEvent.click(screen.getByRole("button", { name: "Save all as drafts" }));
  expect((await screen.findByRole("status")).textContent).toContain("Drafts saved: 2");
  expect((post.mock.calls[1][1] as FormData).get("save")).toBe("1");
});

it("explains what to correct, in Thai too, and offers no saving", async () => {
  vi.spyOn(apiClient, "post").mockResolvedValue(answer([row({ title: null, errors: ["title", "salaryMaximum"] })]));
  render(<JobSearchLanguageProvider language="th"><JobListingImport /></JobSearchLanguageProvider>);
  choose("เลือกไฟล์ CSV");
  expect(await screen.findByText(/ชื่องาน/)).toBeTruthy();
  expect(screen.getByText(/ไม่ต่ำกว่าเงินเดือนต่ำสุด/)).toBeTruthy();
  expect(screen.queryByRole("button", { name: "บันทึกทั้งหมดเป็นฉบับร่าง" })).toBeNull();
});

it("shows why a file was refused", async () => {
  const refused = new AxiosError("Refused");
  refused.response = { status: 422, statusText: "", headers: {}, config: { headers: new AxiosHeaders() }, data: { errors: { file: ["The file has no jobs."] } } };
  vi.spyOn(apiClient, "post").mockRejectedValueOnce(refused).mockRejectedValueOnce(new AxiosError("Offline"));
  render(<JobListingImport />);
  choose();
  expect((await screen.findByRole("alert")).textContent).toBe("The file has no jobs.");
  choose();
  await screen.findByText("The file could not be checked. Please try again.");
});

it("gives a template that Excel opens as UTF-8", () => {
  const save = vi.spyOn(report, "saveCsv").mockReturnValue(undefined);
  render(<JobListingImport />);
  fireEvent.click(screen.getByRole("button", { name: "Download template" }));
  expect(save).toHaveBeenCalledWith(expect.stringMatching(/^\uFEFFTitle,Description,/), "jobs-template.csv");
});
