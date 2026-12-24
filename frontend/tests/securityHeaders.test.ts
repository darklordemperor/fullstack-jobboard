import { NextRequest } from "next/server";
import { expect, it } from "vitest";
import { config, proxy } from "@/proxy";
import nextConfig from "../next.config";

const visit = (path: string, cookie = "") => proxy(new NextRequest(`http://localhost:3000${path}`, { headers: cookie ? { cookie } : {} }));
const policyOf = (path: string, cookie?: string) => visit(path, cookie).headers.get("Content-Security-Policy") ?? "";

it("gives every page load its own script nonce", () => {
  const nonce = (policy: string) => /script-src [^;]*'nonce-([^']+)'/.exec(policy)?.[1];
  const [first, second] = [nonce(policyOf("/jobs")), nonce(policyOf("/jobs"))];
  expect(first).toBeTruthy();
  expect(first).not.toBe(second);
});

it("passes the same policy to the page, so its own scripts may run", () => {
  const response = visit("/login");
  expect(response.headers.get("x-middleware-request-content-security-policy")).toBe(response.headers.get("Content-Security-Policy"));
});

it("allows no inline scripts, eval or framing outside development", () => {
  const policy = policyOf("/jobs");
  expect(/script-src ([^;]*)/.exec(policy)?.[1]).not.toMatch(/unsafe/);
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain("object-src 'none'");
});

it("still sends signed-out visitors of private pages to sign in", () => {
  for (const path of ["/admin/users?page=2", "/employer/jobs", "/jobseeker/browse/4", "/dashboard/notifications"]) {
    const target = new URL(visit(path).headers.get("location") ?? "");
    expect([target.pathname, target.searchParams.get("next")]).toEqual(["/login", path]);
    expect(visit(path, "job_board_session=x").headers.get("location")).toBeNull();
  }
  expect(visit("/jobs").headers.get("location")).toBeNull();
});

it("covers pages and leaves files and the API alone", () => {
  const covered = (path: string) => new RegExp(`^${config.matcher[0]}$`).test(path);
  expect(["/", "/jobs/42", "/login", "/admin/users", "/jobs/42/opengraph-image"].filter((path) => !covered(path))).toEqual([]);
  expect(["/api/v1/jobs", "/sanctum/csrf-cookie", "/_next/static/a.js", "/icons/jobboard/bell.svg"].filter(covered)).toEqual([]);
});

it("sends the fixed headers with every response", async () => {
  const [{ source, headers }] = await nextConfig.headers!();
  expect(source).toBe("/:path*");
  expect(Object.fromEntries(headers.map(({ key, value }) => [key, value]))).toMatchObject({
    "X-Content-Type-Options": "nosniff", "X-Frame-Options": "DENY", "Referrer-Policy": "strict-origin-when-cross-origin",
  });
});
