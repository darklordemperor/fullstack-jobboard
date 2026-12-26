# Withdrawing an application

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## What happens to a pending interview when Mali leaves the process?

Withdrawal closes an active candidacy at the applicant’s request. The record remains available for history.

```mermaid
flowchart TD
    A["Active application"] --> B["Withdraw inside transaction"]
    B --> C["Cancel pending commitments"]
    B --> D["Reject terminal state"]
```

## Follow the implementation

[JobApplication.php · L87–97](../../backend/app/Domain/JobApplications/Entities/JobApplication.php#L87-L97)

```php
    public function withdraw(DateTimeImmutable $withdrawnAt): self
    {
        if (! in_array($this->status, [
            JobApplicationStatus::Submitted,
            JobApplicationStatus::Reviewing,
            JobApplicationStatus::Shortlisted,
        ], true)) {
            throw new DomainException("Application cannot be withdrawn from {$this->status->value} status.");
        }

        return $this->change($withdrawnAt, JobApplicationStatus::Withdrawn, $this->cancelPendingOffer($withdrawnAt));
```

The domain permits withdrawal from three active stages and cancels any pending offer as part of the change.

[WithdrawJobApplication.php · L33–37](../../backend/app/Application/JobApplications/UseCases/WithdrawJobApplication.php#L33-L37)

```php
            $now = $this->clock->now();
            $withdrawn = $this->applications->save($application->withdraw($now));

            return [$withdrawn, $this->interviews->cancelActive($applicationId, $withdrawn->status, $now)];
        });
```

The operation saves the new state and coordinates interview cancellation within the transaction. Employer notification comes later.

## Failure and recovery

A terminal application cannot be withdrawn. After an uncertain response check both the application and schedule before trying again.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [candidate can withdraw an active application but not another or terminal application](../../backend/tests/Feature/JobApplicationsApiTest.php#L274).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobApplicationsApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Conversation read position](messages.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Application stages](stages.md) · Next · [Duplicate recruiter notes](notes.md)
