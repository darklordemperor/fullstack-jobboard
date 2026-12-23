// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { LoginForm } from "@/features/auth/presentation/components/LoginForm";
import { RegisterForm } from "@/features/auth/presentation/components/RegisterForm";
import { PasswordRecoveryForm } from "@/features/auth/presentation/components/PasswordRecoveryForm";
import { VerifyEmailForm } from "@/features/auth/presentation/components/VerifyEmailForm";
import { EmailVerificationBanner } from "@/features/auth/presentation/components/EmailVerificationBanner";
import { AccountSettingsDialog } from "@/features/auth/presentation/components/AccountSettingsDialog";
import { AuthRequestError } from "@/features/auth/application/errors/AuthRequestError";
import { useAuthStore } from "@/features/auth/presentation/store/authStore";
import TeamInvitationPage from "@/app/team-invitation/page";
import { dashboardApi } from "./dashboardTestApi";

const user = { id: 2, role: "employer" as const, name: "Recruiter", email: "hr@example.test", emailVerified: true, createdAt: "2026-10-01" };
afterEach(() => {
  cleanup(); vi.restoreAllMocks(); useAuthStore.setState(useAuthStore.getInitialState());
  window.sessionStorage.clear(); window.history.replaceState(null, "", "/");
});
function fill(label: string | RegExp, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
function submit() {
  fireEvent.submit(document.querySelector("form")!);
}

it.each(["login", "register"])("validates the %s form locally and shows field errors returned by the API", async mode => {
  const requests = dashboardApi({ failWrites: true });
  render(mode === "login" ? <LoginForm /> : <RegisterForm />);
  submit();
  await waitFor(() => expect(document.body.textContent).toMatch(/valid email|email.*required/i));
  expect(requests).toHaveLength(0);
  if (mode === "register") {
    fill(/^Name/, "Test User"); fill(/^Confirm password/i, "Candidate123456!");
  }
  fill(/^Email/i, "user@example.test");
  fill(/^Password/i, "Candidate123456!");
  submit();
  await screen.findByText("Email unavailable");
  expect(requests.some(r => r.url.endsWith("/auth/" + mode))).toBe(true);
});

it.each([false, true])("requests a password reset with API rejection=%s", async failWrites => {
  dashboardApi({ failWrites });
  render(<PasswordRecoveryForm mode="request" />);
  fill("Email", "user@example.test"); submit();
  await screen.findByText(failWrites ? /Change rejected/ : /receive a reset link/);
});

it("rejects incomplete reset links and mismatched passwords before submitting valid credentials", async () => {
  const requests = dashboardApi();
  const view = render(<PasswordRecoveryForm mode="reset" />);
  await screen.findByRole("alert");
  view.unmount();
  window.history.replaceState(null, "", "/reset-password#email=user%40example.test&token=abc");
  render(<PasswordRecoveryForm mode="reset" />);
  fill(/^New password$/i,"StrongPassword123!"); submit();
  await screen.findByText("The passwords must match.");
  fill(/^Confirm new password$/i,"StrongPassword123!"); submit();
  await screen.findByText(/Password changed/);
  expect(requests.at(-1)?.body).toMatchObject({ email: "user@example.test", token: "abc" });
});

it.each(["missing", "invalid", "valid"])("handles a %s verification link", async variant => {
  dashboardApi();
  const path = "/api/v1/auth/verify-email/1/" + "a".repeat(64) + "?expires=9999999999&signature=" + "b".repeat(64);
  if (variant !== "missing") window.location.hash = new URLSearchParams({ verification: variant === "valid" ? path : "/invalid" }).toString();
  render(<VerifyEmailForm />);
  if (variant !== "missing") fireEvent.click(screen.getByRole("button", { name: /Verify email address/ }));
  await screen.findByText(variant === "valid" ? /Email address verified/ : /could not be used/);
});

it.each([false, true])("resends a verification link with API rejection=%s", async failWrites => {
  dashboardApi({ failWrites });
  useAuthStore.setState({ user: { ...user, emailVerified: false }, status: "authenticated" });
  render(<EmailVerificationBanner />);
  fireEvent.click(screen.getByRole("button", { name: /resend/i }));
  await screen.findByText(failWrites ? /Unable to send another/ : /Check your inbox/);
});

it.each([false, true])("saves account settings with validation failure=%s", async failure => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  const save = vi.fn().mockResolvedValue(user);
  if (failure) save.mockRejectedValue(new AuthRequestError("Invalid email", 422, { email: ["Email already used"] }));
  render(<AccountSettingsDialog isOpen user={user} onClose={vi.fn()} onUpdateProfile={save} />);
  fill("Full name", "New Name"); fill(/^Email/i, "new@example.test"); submit();
  await screen.findByText(failure ? /Email already used/ : /Account profile updated/);
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ name: "New Name", email: "new@example.test" }));
});

it.each(["missing", "guest", "candidate", "accepted", "failed"])("handles the %s team invitation state", async state => {
  dashboardApi({ failWrites: state === "failed" });
  if (state !== "missing") window.location.hash = "token=" + "b".repeat(64);
  useAuthStore.setState(state === "guest" ? { user: null, status: "guest" } :
    { user: { ...user, role: state === "candidate" ? "jobseeker" : "employer" }, status: "authenticated" });
  render(<TeamInvitationPage />);
  if (state === "missing") await screen.findByText(/Open the link from your invitation email/);
  else if (state === "guest") expect(screen.getByRole("link", { name: "Sign in" }).getAttribute("href")).toContain("next=");
  else if (state === "candidate") expect(screen.queryByRole("button", { name: "Accept invitation" })).toBeNull();
  else {
    fireEvent.click(screen.getByRole("button", { name: "Accept invitation" }));
    await screen.findByText(state === "failed" ? /Change rejected/ : /Invitation accepted\./);
  }
});

it("keeps candidate settings usable after field and connection errors",async()=>{
  HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  HTMLDialogElement.prototype.close=function(){this.open=false;};
  const save=vi.fn().mockRejectedValueOnce(new AuthRequestError("Check fields",422,{name:["Missing name"],currentPassword:["Wrong password"],newPassword:["Too short"]}))
    .mockRejectedValueOnce(new Error("Disconnected")).mockRejectedValueOnce(null);
  const props={user:{...user,role:"jobseeker" as const},onClose:vi.fn(),onUpdateProfile:save};
  const view=render(<AccountSettingsDialog isOpen {...props}/>);
  submit(); await screen.findByText("Missing name");
  screen.getByText("Wrong password"); screen.getByText("Too short");
  submit(); await screen.findByText("Disconnected");
  submit(); await screen.findByText("Could not update your account profile.");
  const dialog=document.querySelector("dialog")!;
  fireEvent.pointerUp(dialog,{clientX:10});
  fireEvent.pointerDown(dialog,{clientX:10}); fireEvent.pointerUp(dialog,{clientX:10});
  view.rerender(<AccountSettingsDialog isOpen={false} {...props}/>);
  expect(dialog.open).toBe(false);
});
