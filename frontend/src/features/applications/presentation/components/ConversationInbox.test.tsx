// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { apiClient } from "@/infrastructure/http/apiClient";
import { deferred, mockPanelApi } from "../../../../../tests/recruitingPanelTest";
import { ConversationInbox } from "./ConversationInbox";

const path = "/api/v1/job-applications/inbox";
const thread = { applicationId: 9, jobTitle: "Designer", participant: "Sam", preview: "Interview details", unreadCount: 2 };

it("paginates, opens the role-specific conversation, and resets the page for unread results", async () => {
  const { get } = mockPanelApi(() => ({ items: [thread], lastPage: 2 }));
  render(<ConversationInbox role="employer" />);
  const link = await screen.findByRole("link", { name: /Interview details/ });
  expect(link.closest("section")?.className).toContain("text-slate-900");
  expect(link.getAttribute("href")).toBe("/employer/applications/9#application-messages");
  expect(link.textContent).toContain("2 Unread");
  expect((screen.getByText("Previous") as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByText("Next"));
  await screen.findByText("Previous");
  expect(get).toHaveBeenLastCalledWith(path, { params: { page: 2, unread: 0 } });
  expect((screen.getByText("Next") as HTMLButtonElement).disabled).toBe(true);
  fireEvent.click(screen.getByText("Previous"));
  await screen.findByText("Next");
  fireEvent.click(screen.getByText("Next"));
  await screen.findByText("Previous");
  get.mockResolvedValueOnce({ data: { data: { items: [], lastPage: 1 } } });
  fireEvent.click(screen.getByLabelText("Unread only"));
  await screen.findByText("No unread messages.");
  expect(get).toHaveBeenLastCalledWith(path, { params: { page: 1, unread: 1 } });
});

it("retries a failed inbox request and hides the unread badge on read conversations", async () => {
  const { get } = mockPanelApi(() => ({ items: [{ ...thread, unreadCount: 0 }], lastPage: 1 }));
  get.mockRejectedValueOnce(new Error("offline"));
  render(<ConversationInbox role="jobseeker" />);
  fireEvent.click(await screen.findByText("Retry"));
  const link = await screen.findByRole("link");
  expect(link.getAttribute("href")).toBe("/jobseeker/applications/9#application-messages");
  expect(link.textContent).not.toContain("Unread");
  expect(screen.queryByText("Next")).toBeNull();
});

it.each(["resolve", "reject"])("ignores a stale %s after switching the filter", async (outcome) => {
  const { get } = mockPanelApi(() => ({ items: [], lastPage: 1 }));
  const oldRequest = deferred<Awaited<ReturnType<typeof apiClient.get>>>();
  get.mockReturnValueOnce(oldRequest.promise);
  render(<ConversationInbox role="jobseeker" />);
  expect(screen.getByRole("status").textContent).toContain("Loading");
  fireEvent.click(screen.getByLabelText("Unread only"));
  await screen.findByText("No unread messages.");
  await act(async () => {
    if (outcome === "resolve") {
      oldRequest.resolve({ data: { data: { items: [thread], lastPage: 1 } } } as Awaited<ReturnType<typeof apiClient.get>>);
    } else {
      oldRequest.reject(new Error("old request"));
    }
  });
  expect(screen.queryByRole("link")).toBeNull();
  expect(screen.queryByText("Retry")).toBeNull();
  expect(screen.getByText("No unread messages.")).toBeTruthy();
});
