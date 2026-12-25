// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ShareJobButton } from "@/features/jobs/presentation/components/ShareJobButton";
import { sharePictureText } from "@/features/jobs/presentation/sharePictureText";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";

const url = `${window.location.origin}/jobs/42`;
const share = vi.fn();
const writeText = vi.fn();

function open({ touch = false, menu = true, clipboard = true, language = "en" as "en" | "th" } = {}) {
  vi.stubGlobal("matchMedia", (query: string) => ({ matches: touch && query === "(pointer: coarse)", addEventListener() {}, removeEventListener() {} }));
  Object.defineProperty(navigator, "share", { configurable: true, value: menu ? share : undefined });
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: clipboard ? { writeText } : undefined });
  render(<JobSearchLanguageProvider language={language}><ShareJobButton listingId={42} title="Engineer" /></JobSearchLanguageProvider>);
  fireEvent.click(screen.getByRole("button", { name: language === "th" ? "แชร์งานนี้" : "Share this job" }));
}

beforeEach(() => { share.mockReset().mockResolvedValue(undefined); writeText.mockReset().mockResolvedValue(undefined); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

it("opens the share menu on a phone", async () => {
  open({ touch: true });
  await vi.waitFor(() => expect(share).toHaveBeenCalledWith({ title: "Engineer", url }));
  expect(writeText).not.toHaveBeenCalled();
});

it("copies the public link on a computer and says so", async () => {
  open();
  expect(await screen.findByText("Link copied")).toBeTruthy();
  expect(writeText).toHaveBeenCalledWith(url);
  expect(share).not.toHaveBeenCalled();
});

it("does nothing more when the share menu is closed", async () => {
  share.mockRejectedValue(Object.assign(new Error("closed"), { name: "AbortError" }));
  open({ touch: true });
  await vi.waitFor(() => expect(share).toHaveBeenCalled());
  await Promise.resolve();
  expect(writeText).not.toHaveBeenCalled();
});

it("copies the link when the share menu fails", async () => {
  share.mockRejectedValue(new Error("not allowed"));
  open({ touch: true });
  expect(await screen.findByText("Link copied")).toBeTruthy();
});

it("shows the link when the browser cannot copy it", async () => {
  open({ clipboard: false });
  expect((await screen.findByLabelText<HTMLInputElement>("Copy this link")).value).toBe(url);
  expect(screen.queryByText("Link copied")).toBeNull();
});

it("is translated", async () => {
  open({ language: "th" });
  expect(await screen.findByText("คัดลอกลิงก์แล้ว")).toBeTruthy();
});

it("prepares text the picture can draw without calling outside sites", () => {
  expect(sharePictureText("  Senior\n Engineer 😀 日本 (฿50k) ", 90)).toBe("Senior Engineer (฿50k)");
  expect(sharePictureText("日本", 90)).toBe("");
  expect(sharePictureText("abcdefghij", 5)).toBe("abcd…");
});

it("uses one ready-made shape for stacked Thai marks", () => {
  expect(sharePictureText("ที่", 90)).toMatch(/^ท[\uE000-\uF8FF]$/);
  expect(sharePictureText("ปั๊ม", 90)).toMatch(/^[\uE000-\uF8FF]ม$/);
  expect(sharePictureText("บัญชี", 90)).toBe("บัญชี");
});
