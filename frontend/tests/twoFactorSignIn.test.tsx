// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError, type AxiosResponse } from "axios";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthRequestError } from "@/features/auth/application/errors/AuthRequestError";
import { LoginForm } from "@/features/auth/presentation/components/LoginForm";
import { TwoFactorSettings } from "@/features/auth/presentation/components/TwoFactorSettings";

const client = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), delete: vi.fn() }));
const login = vi.hoisted(() => vi.fn());
vi.mock("@/infrastructure/http/apiClient", () => ({ apiClient: client }));
vi.mock("@/features/auth/presentation/hooks/useAuth", () => ({ useAuth: () => ({ login }) }));
vi.mock("@/infrastructure/localization/setJobSearchLanguage", () => ({ setJobSearchLanguage: vi.fn() }));

const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const rejected = (errors: Record<string, string[]>, status = 422) =>
  new AxiosError("failed", undefined, undefined, undefined, { status, data: { errors } } as AxiosResponse);

beforeEach(() => vi.resetAllMocks());
afterEach(cleanup);

describe("sign-in form", () => {
  it("asks for a code only when the account needs one and sends it with the password", async () => {
    login
      .mockRejectedValueOnce(new AuthRequestError("Enter the code", 422, { twoFactorCode: ["Enter the code from your authenticator app."] }))
      .mockRejectedValueOnce(new AuthRequestError("Not valid", 422, { twoFactorCode: ["That code is not valid. Wait for a new code and try again."] }))
      .mockReturnValue(new Promise(() => {}));
    render(<LoginForm />);
    expect(screen.queryByLabelText("Authenticator or recovery code")).toBeNull();

    type("Email", "employer@example.com");
    type("Password", "password");
    press("Sign in");
    const code = await screen.findByLabelText("Authenticator or recovery code");
    await waitFor(() => expect(document.activeElement).toBe(code));
    expect(screen.queryByRole("alert")).toBeNull();

    type("Authenticator or recovery code", "111111");
    press("Sign in");
    expect((await screen.findByRole("alert")).textContent).toContain("not valid");
    expect(login).toHaveBeenLastCalledWith("employer@example.com", "password", "111111");

    type("Authenticator or recovery code", "222222");
    press("Sign in");
    await waitFor(() => expect(login).toHaveBeenLastCalledWith("employer@example.com", "password", "222222"));
  });
});

describe("two-factor settings", () => {
  const status = (enabled: boolean, recoveryCodesLeft = 0) => ({ data: { data: { enabled, recoveryCodesLeft } } });

  it("shows the key, then the recovery codes once", async () => {
    client.get.mockResolvedValue(status(false));
    client.post
      .mockResolvedValueOnce({ data: { data: { secret: "ABCDEFGH", url: "otpauth://totp/x" } } })
      .mockRejectedValueOnce(rejected({ code: ["That code is not valid. Wait for a new code and try again."] }))
      .mockResolvedValueOnce({ data: { data: { recoveryCodes: ["aaaaa-bbbbb", "ccccc-ddddd"] } } });
    render(<TwoFactorSettings />);

    await screen.findByRole("button", { name: "Set up two-factor sign-in" });
    type("Password for two-factor sign-in", "password");
    press("Set up two-factor sign-in");
    expect(await screen.findByText("ABCD EFGH")).toBeTruthy();

    type("Code from your authenticator app", "111111");
    press("Turn on");
    expect((await screen.findByRole("alert")).textContent).toContain("not valid");
    type("Code from your authenticator app", "222222");
    press("Turn on");
    expect(await screen.findByText("aaaaa-bbbbb")).toBeTruthy();
    expect(client.post).toHaveBeenLastCalledWith("/api/v1/auth/two-factor/confirm", { code: "222222" });

    press("I saved the codes");
    expect(screen.queryByText("aaaaa-bbbbb")).toBeNull();
    expect(screen.getByText(/Recovery codes left: 2/)).toBeTruthy();
  });

  it("needs the password and a code to turn off", async () => {
    client.get.mockResolvedValue(status(true, 8));
    client.delete.mockRejectedValueOnce(rejected({}, 429)).mockResolvedValueOnce({});
    render(<TwoFactorSettings />);

    await screen.findByRole("button", { name: "Turn off" });
    for (const attempt of [1, 2]) {
      type("Password for two-factor sign-in", "password");
      type("Authenticator or recovery code", "123456");
      press("Turn off");
      if (attempt === 1) expect((await screen.findByRole("alert")).textContent).toContain("Too many attempts");
    }
    await screen.findByRole("button", { name: "Set up two-factor sign-in" });
    expect(client.delete).toHaveBeenLastCalledWith("/api/v1/auth/two-factor", { data: { currentPassword: "password", code: "123456" } });
  });

  it("reports a failed load and an unexpected error", async () => {
    client.get.mockRejectedValueOnce(new Error("offline"));
    const { unmount } = render(<TwoFactorSettings />);
    expect((await screen.findByRole("alert")).textContent).toContain("could not be loaded");
    unmount();

    client.get.mockResolvedValue(status(false));
    client.post.mockRejectedValueOnce(new Error("offline"));
    render(<TwoFactorSettings />);
    await screen.findByRole("button", { name: "Set up two-factor sign-in" });
    type("Password for two-factor sign-in", "password");
    press("Set up two-factor sign-in");
    expect((await screen.findByRole("alert")).textContent).toContain("could not be updated");
  });
});
