/// <reference types="vite/client" />
import { expect, it, vi } from "vitest";

// Next's compiler supplies these modules during a build.
vi.mock("server-only", () => ({}));
vi.mock("next/font/google", () => ({
  Geist: ({ variable }: { variable: string }) => ({ variable }),
  Geist_Mono: ({ variable }: { variable: string }) => ({ variable }),
  Noto_Sans_Thai: ({ variable }: { variable: string }) => ({ variable }),
}));

const modules = import.meta.glob<Record<string, unknown>>([
  "../src/**/*.{ts,tsx}",
  "!../src/**/*.test.{ts,tsx}",
  "!../src/**/*.d.ts",
]);

// A separate case per module identifies broken imports, including on new routes.
it.each(Object.entries(modules))("loads %s", { timeout: 20_000 }, async (path, load) => {
  const exports = await load();
  if (/\/(page|layout|not-found)\.tsx$/.test(path)) {
    expect(typeof exports.default).toBe("function");
  } else if (path.endsWith("/proxy.ts")) {
    expect(typeof exports.proxy).toBe("function");
  } else {
    expect(exports).toBeDefined();
  }
});
