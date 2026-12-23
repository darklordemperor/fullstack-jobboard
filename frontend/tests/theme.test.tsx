// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { ThemePicker, ThemeProvider } from "@/infrastructure/localization/ThemePicker";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";

afterEach(() => {
  cleanup();
  delete document.documentElement.dataset.theme;
  document.cookie = "board-theme=; Max-Age=0; Path=/";
});

it("keeps the selected palette across header changes and translates the control", () => {
  const renderPicker = (language: "en" | "th") => (
    <ThemeProvider initial="system">
      <JobSearchLanguageProvider language={language}><ThemePicker /></JobSearchLanguageProvider>
    </ThemeProvider>
  );
  const { rerender } = render(renderPicker("en"));
  const select = screen.getByLabelText("Theme");
  for (const theme of ["dark", "system", "light"]) {
    fireEvent.change(select, { target: { value: theme } });
    expect(document.documentElement.dataset.theme).toBe(theme);
    expect(document.cookie).toContain("board-theme=" + theme);
  }
  rerender(renderPicker("th"));
  expect(screen.getByLabelText<HTMLSelectElement>("ธีม").value).toBe("light");
});
