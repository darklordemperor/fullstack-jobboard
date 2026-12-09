// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it } from "vitest";
import { mockPanelApi } from "../../../../../tests/recruitingPanelTest";
import { InterviewChoicePanel } from "./InterviewChoicePanel";

const path = "/api/v1/job-applications/12/times";
const slot = { id: 21, startsAt: "2031-04-07T10:00:00Z", minutes: 30, location: "Room 7" };

it("keeps both entered options after failure and clears them after publishing", async () => {
  const { post } = mockPanelApi(() => []);
  post.mockRejectedValueOnce(new Error("offline"));
  render(<InterviewChoicePanel applicationId={12} employer />);
  await screen.findByText("No times available.");
  fireEvent.click(screen.getByText("Add another time"));
  const times = ["2031-04-07T09:00", "2031-04-07T11:00"];
  for (const [i, value] of times.entries()) {
    fireEvent.change(screen.getByLabelText("Option " + (i + 1)), { target: { value } });
  }
  fireEvent.change(screen.getByLabelText("Meeting location"), { target: { value: "Room 7" } });
  fireEvent.click(screen.getByText("Publish time options"));
  await screen.findByText("The request failed.");
  expect((screen.getByLabelText("Option 2") as HTMLInputElement).value).toBe(times[1]);
  fireEvent.click(screen.getByText("Publish time options"));
  await screen.findByText("Times published.");
  expect(post).toHaveBeenLastCalledWith(path, { times: times.map(time => new Date(time).toISOString()), minutes: 30, location: "Room 7" });
  expect(screen.queryByLabelText("Option 2")).toBeNull();
  expect((screen.getByLabelText("Option 1") as HTMLInputElement).value).toBe("");
});

it("stops the employer adding options at the API limit", async () => {
  mockPanelApi(() => [slot]);
  render(<InterviewChoicePanel applicationId={12} employer />);
  await screen.findByText(/Room 7/);
  const addTime = screen.getByRole("button", { name: "Add another time" }) as HTMLButtonElement;
  for (let i = 1; i < 12; i++) fireEvent.click(addTime);
  expect(addTime.disabled).toBe(true);
  expect(screen.queryByText("Reserve this time")).toBeNull();
});

it("reserves the candidate's chosen slot and reloads availability", async () => {
  let available = true;
  const { post } = mockPanelApi(() => available ? [slot] : []);
  post.mockImplementationOnce(async () => { available = false; return {}; });
  render(<InterviewChoicePanel applicationId={12} employer={false} />);
  expect(screen.queryByText("Publish time options")).toBeNull();
  fireEvent.click(await screen.findByText("Reserve this time"));
  await screen.findByText("Interview reserved.");
  await screen.findByText("No times available.");
  expect(post).toHaveBeenCalledWith(path + "/21", {});
});
