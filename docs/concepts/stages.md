# Application stages

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#recruiting-decisions) · Recruiting decisions

## Must every applicant pass through Reviewing?

An employer can move a new application directly to the shortlist. Each stage restricts the employer’s next choices.

```mermaid
flowchart TD
    A["Submitted"] --> B["Employer reviews"]
    B --> C["Shortlist for next steps"]
    B --> D["Reject"]
```

## Follow the implementation

[JobApplication.php · L64–73](../../backend/app/Domain/JobApplications/Entities/JobApplication.php#L64-L73)

```php
        $allowedTransitions = match ($this->status) {
            JobApplicationStatus::Submitted => [
                JobApplicationStatus::Reviewing,
                JobApplicationStatus::Shortlisted,
                JobApplicationStatus::Rejected,
            ],
            JobApplicationStatus::Reviewing => [
                JobApplicationStatus::Shortlisted,
                JobApplicationStatus::Rejected,
            ],
```

Submitted allows review, shortlist or rejection. Reviewing narrows the choices.

[JobApplication.php · L74–78](../../backend/app/Domain/JobApplications/Entities/JobApplication.php#L74-L78)

```php
            JobApplicationStatus::Shortlisted => [
                JobApplicationStatus::Rejected,
            ],
            JobApplicationStatus::Rejected, JobApplicationStatus::Hired, JobApplicationStatus::Withdrawn => [],
        };
```

Shortlisted permits rejection in this operation. Terminal stages expose no further employer transitions. Hiring comes from offer acceptance.

## Failure and recovery

An outdated control can request an invalid move. Reload the applicant before choosing a new stage. A recruiter cannot simply set Hired here.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [application follows the review lifecycle](../../backend/tests/Unit/JobApplicationDomainTest.php#L28).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobApplicationDomainTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Duplicate recruiter notes](notes.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Future recruiting consent](talent-consent.md) · Next · [Withdrawing an application](withdrawal.md)
