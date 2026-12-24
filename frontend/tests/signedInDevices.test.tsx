// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SessionsPage from "@/app/(dashboard)/dashboard/sessions/page";
import { DashboardRoleGuard } from "@/features/auth/presentation/components/DashboardRoleGuard";
import { canAccessDashboardPath } from "@/features/auth/domain/navigation/roleNavigation";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import { JobSearchLanguageProvider } from "@/infrastructure/localization/JobSearchLanguageProvider";

const client = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
const router = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("@/infrastructure/http/apiClient", () => ({ apiClient: client }));
vi.mock("next/navigation", () => ({ usePathname: () => "/admin/dashboard", useRouter: () => router }));

const here = { id: "a".repeat(64), current: true, browser: "Chrome", system: "Windows", ipAddress: "203.0.113.1", lastActiveAt: "2026-12-25T02:00:00Z" };
const phone = { id: "b".repeat(64), current: false, browser: "Safari", system: "iPhone", ipAddress: null, lastActiveAt: "2026-12-24T20:30:00Z" };
const unknown = { id: "c".repeat(64), current: false, browser: null, system: null, ipAddress: null, lastActiveAt: "2026-12-24T01:00:00Z" };

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("signed-in devices", () => {
  let items: object[];
  beforeEach(() => {
    items = [here, phone, unknown];
    client.get.mockImplementation(async (url: string) => (url.endsWith("/auth/sessions") ? { data: { data: { items } } } : { data: null }));
    client.delete.mockImplementation(async (url: string) => {
      items = url.endsWith("/sessions") ? [here] : items.filter((item) => !url.endsWith((item as typeof here).id));
    });
  });

  it("lists each device and never offers to sign out this one", async () => {
    render(<SessionsPage />);
    const rows = await screen.findAllByRole("listitem");
    expect(rows.map((row) => within(row).queryByRole("button") !== null)).toEqual([false, true, true]);
    expect(rows[0].textContent).toContain("This device");
    expect(rows[1].textContent).toMatch(/Safari · iPhone.*25 Dec 2026, 03:30/);
    expect(rows[2].textContent).toContain("Unknown browser · Unknown device");
  });

  it("signs out one device, then all the others", async () => {
    render(<SessionsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Sign out this device: Safari · iPhone" }));
    expect(await screen.findByText("Signed out.")).toBeTruthy();
    expect(client.delete).toHaveBeenLastCalledWith(`/api/v1/auth/sessions/${phone.id}`);
    await vi.waitFor(() => expect(screen.getAllByRole("listitem")).toHaveLength(2));

    fireEvent.click(screen.getByRole("button", { name: "Sign out everywhere else" }));
    expect(await screen.findByText("You are not signed in anywhere else.")).toBeTruthy();
    expect(client.delete).toHaveBeenLastCalledWith("/api/v1/auth/sessions");
  });

  it("explains failures and can load again", async () => {
    client.delete.mockRejectedValueOnce(new Error("offline"));
    client.get.mockRejectedValueOnce(new Error("offline"));
    render(<SessionsPage />);
    expect((await screen.findByRole("alert")).textContent).toBe("Your devices could not be loaded.");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    fireEvent.click(await screen.findByRole("button", { name: /Safari/ }));
    expect((await screen.findByRole("alert")).textContent).toContain("could not be signed out");
  });

  it("is translated and open to every role", async () => {
    render(<JobSearchLanguageProvider language="th"><SessionsPage /></JobSearchLanguageProvider>);
    expect((await screen.findAllByRole("listitem"))[0].textContent).toContain("อุปกรณ์นี้");
    expect(screen.getByRole("heading").textContent).toBe("อุปกรณ์ที่เข้าสู่ระบบอยู่");
    for (const role of ["admin", "employer", "jobseeker"] as const) expect(canAccessDashboardPath(role, "/dashboard/sessions")).toBe(true);
  });
});

describe("admin without two-factor sign-in", () => {
  const admin = { id: 1, name: "Admin", email: "admin@example.com", role: "admin" as const, emailVerified: true, createdAt: "2026-01-01T00:00:00Z" };

  it("sees the setup instead of the admin area, until the recovery codes are saved", async () => {
    const loadUser = vi.fn(async () => { useAuthStore.setState({ user: admin }); return admin; });
    useAuthStore.setState({ user: { ...admin, twoFactorSetupRequired: true }, status: "authenticated", loadUser });
    client.get.mockResolvedValue({ data: { data: { enabled: false, recoveryCodesLeft: 0 } } });
    client.post
      .mockResolvedValueOnce({ data: { data: { secret: "ABCDEFGH", url: "otpauth://totp/x" } } })
      .mockResolvedValueOnce({ data: { data: { recoveryCodes: ["aaaaa-bbbbb"] } } });
    render(<DashboardRoleGuard><p>Private numbers</p></DashboardRoleGuard>);

    expect(screen.getByRole("heading", { name: "Protect your admin account" })).toBeTruthy();
    expect(screen.queryByText("Private numbers")).toBeNull();
    fireEvent.change(await screen.findByLabelText("Password for two-factor sign-in"), { target: { value: "password" } });
    fireEvent.click(screen.getByRole("button", { name: "Set up two-factor sign-in" }));
    fireEvent.change(await screen.findByLabelText("Code from your authenticator app"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Turn on" }));

    // Leaving before the codes are saved would lose them.
    expect(await screen.findByText("aaaaa-bbbbb")).toBeTruthy();
    expect(loadUser).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "I saved the codes" }));
    expect(await screen.findByText("Private numbers")).toBeTruthy();
  });
});
