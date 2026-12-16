// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";
import Library from "@/app/(dashboard)/jobseeker/resumes/page";
import Profile from "@/app/(dashboard)/jobseeker/career-profile/page";
import { dashboardApi } from "./dashboardTestApi";

afterEach(cleanup);

it.each([
  ["library", Library, "คลังเรซูเม่", "บันทึกในคลัง"],
  ["profile", Profile, "ประวัติการทำงาน", "บันทึกประวัติการทำงาน"],
] as const)("renders Thai page content and controls for %s", async (_name, Page, heading, submit) => {
  dashboardApi();
  render(<JobSearchLanguageProvider language="th"><Page /></JobSearchLanguageProvider>);
  expect(screen.getByRole("heading", { name: heading })).toBeTruthy();
  expect(await screen.findByRole("button", { name: submit })).toBeTruthy();
});
