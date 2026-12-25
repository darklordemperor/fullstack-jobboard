// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { AdminEmployerClosures } from "@/features/admin/presentation/components/AdminEmployerClosures";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";

afterEach(cleanup);

it("shows closed employer accounts as monthly totals with the most common reason first", () => {
  render(<AdminEmployerClosures closures={{ total: 1200, months: [
    { month: "2026-12", accounts: 4, reasons: { few_applicants: 1, unspecified: 3 }, teamMembers: 7, feedbackCount: 3, averageScore: 3.7, talentPool: 9, templates: 5, draftListings: 2 },
    { month: "2026-11", accounts: 1, reasons: { later_reason: 1 }, teamMembers: 0, feedbackCount: 0, averageScore: null, talentPool: 0, templates: 0, draftListings: 0 },
  ] }} />);
  expect(screen.getByText(/Closed accounts in all: 1,200/)).toBeTruthy();
  const cells = (name: string) => within(screen.getByRole("row", { name: new RegExp(name) })).getAllByRole("cell").map((cell) => cell.textContent);
  expect(cells("Dec 2026")).toEqual(["4", "No reason given (3), Too few suitable applicants (1)", "7", "3.7 / 5 (3)", "9", "5", "2"]);
  expect(cells("Nov 2026")).toEqual(["1", "later_reason (1)", "0", "–", "0", "0", "0"]);
});

it("says so when no employer closed an account", () => {
  render(<AdminEmployerClosures closures={{ total: 0, months: [] }} />);
  expect(screen.getByText("No employer closed an account in the last six months.")).toBeTruthy();
  expect(screen.queryByRole("table")).toBeNull();
});

it("shows every heading and reason in Thai", () => {
  render(<JobSearchLanguageProvider language="th"><AdminEmployerClosures closures={{ total: 1, months: [
    { month: "2026-12", accounts: 7, reasons: { hiring_complete: 1, few_applicants: 1, not_hiring: 1, other_service: 1, hard_to_use: 1, other: 1, unspecified: 1 }, teamMembers: 1, feedbackCount: 1, averageScore: 4, talentPool: 1, templates: 1, draftListings: 1 },
  ] }} /></JobSearchLanguageProvider>);
  expect(document.body.textContent).not.toMatch(/[A-Za-z]/);
});
