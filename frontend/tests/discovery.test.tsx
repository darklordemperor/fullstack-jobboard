// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Deadline } from "@/features/jobs/presentation/components/Deadline";

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.useRealTimers(); });

it("changes the badge at Bangkok midnight, including an expired listing", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2027-01-01T16:59:30Z"));
  const view = render(<Deadline date="2027-01-01" language="en" />);
  expect(screen.getByText("Closes today")).toBeTruthy();
  view.rerender(<Deadline date="2027-01-03" language="en" />);
  expect(screen.getByText("Days left: 2")).toBeTruthy();
  view.rerender(<Deadline date="2027-01-12" language="th" />);
  expect(screen.getByText(/11/)).toBeTruthy();
  view.rerender(<Deadline date="2026-12-31" language="en" />);
  expect(view.container.textContent).toBe("");
});
