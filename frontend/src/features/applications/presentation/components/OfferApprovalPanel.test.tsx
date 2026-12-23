// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { mockPanelApi } from "../../../../../tests/recruitingPanelTest";
import { selectRecruitingWorkspace } from "@/infrastructure/http/recruitingWorkspace";
import { OfferApprovalPanel } from "./OfferApprovalPanel";

const path = "/api/v1/employer/applications/31/approval";
const pending = { id: 9, status: "pending", terms: "Engineer role", expiresAt: "2030-04-01", reason: null };

it("sends draft terms and the local deadline as an ISO timestamp", async () => {
  const { post } = mockPanelApi(() => ({ review: null }));
  render(<OfferApprovalPanel applicationId={31} onChanged={vi.fn()} />);
  fireEvent.change(await screen.findByLabelText("Draft offer terms"), { target: { value: "Engineer role" } });
  const deadline = "2030-04-01T12:00";
  fireEvent.change(screen.getByLabelText("Draft deadline"), { target: { value: deadline } });
  fireEvent.click(screen.getByRole("button", { name: "Submit for approval" }));
  await screen.findByText("Draft submitted.");
  expect(post).toHaveBeenCalledWith(path, { terms: "Engineer role", expiresAt: new Date(deadline).toISOString() });
});

it("shows the owner a failed approval and refreshes the parent only after successful retry", async () => {
  const changed = vi.fn();
  const { post } = mockPanelApi(() => ({ review: pending }));
  post.mockRejectedValueOnce({ isAxiosError: true, response: { data: { message: "Review expired" } } });
  render(<OfferApprovalPanel applicationId={31} onChanged={changed} />);
  fireEvent.click(await screen.findByText("Approve and send"));
  await screen.findByText("Review expired");
  expect(changed).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByText("Approve and send"));
  await screen.findByText("Offer sent.");
  expect(post).toHaveBeenLastCalledWith(path + "/9", { decision: "approve" });
  expect(changed).toHaveBeenCalledOnce();
});

it("returns a pending draft to its author with the entered reason", async () => {
  const { post } = mockPanelApi(() => ({ review: pending }));
  render(<OfferApprovalPanel applicationId={31} onChanged={vi.fn()} />);
  fireEvent.change(await screen.findByLabelText("Return reason"), { target: { value: "Clarify start date" } });
  fireEvent.click(screen.getByRole("button", { name: "Return draft" }));
  await screen.findByText("Draft returned.");
  expect(post).toHaveBeenCalledWith(path + "/9", { decision: "return", reason: "Clarify start date" });
});

it("shows the shared-workspace recruiter the pending terms without owner controls", async () => {
  selectRecruitingWorkspace({ ownerId: 8, ownerName: "Owner", manageApplications: true, manageListings: false });
  mockPanelApi(() => ({ review: { ...pending, expiresAt: null } }));
  render(<OfferApprovalPanel applicationId={31} onChanged={vi.fn()} />);
  await screen.findByText("Engineer role");
  expect(screen.queryAllByRole("button")).toHaveLength(0);
});
