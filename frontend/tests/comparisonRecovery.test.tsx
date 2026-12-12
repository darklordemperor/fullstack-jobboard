// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SavedJobsComparison } from "@/features/jobs/presentation/components/SavedJobsComparison";

const execute = vi.hoisted(() => vi.fn());
vi.mock("@/features/jobs/composition/jobDependencies", () => ({ getJobListing: { execute } }));
it("retries only the failed column and allows removing a missing job", async () => {
  const job = { id: 1, title: "Developer", employmentType: "contract", salary: { currency: "THB", minimum: 100, maximum: 200 } };
  execute.mockResolvedValueOnce(job).mockRejectedValueOnce(new Error("Offline"))
    .mockRejectedValueOnce({ response: { status: 404 } }).mockResolvedValueOnce({ ...job, id: 2, title: "Designer" });
  const onRemove = vi.fn();
  render(<SavedJobsComparison ids={[1,2,3]} onRemove={onRemove} />);
  fireEvent.click(await screen.findByText("Retry"));
  expect(await screen.findByText("Designer")).toBeTruthy();
  expect(screen.getByText("Developer")).toBeTruthy();
  expect(execute.mock.calls).toEqual([[1],[2],[3],[2]]);
  fireEvent.click(screen.getByText("Remove from comparison"));
  expect(onRemove).toHaveBeenCalledWith(3);
});
