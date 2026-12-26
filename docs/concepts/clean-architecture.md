# Backend dependency direction

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#access-and-architecture) · Access and architecture

## Which layer decides whether Mali can apply twice?

A controller translates the browser request into an application operation. The operation asks a repository, an interface for stored records, about prior applications.

```mermaid
flowchart TD
    A["HTTP request"] --> B["SubmitJobApplication"]
    B --> C["Prepare eligible application"]
    B --> D["Reject duplicate"]
```

## Follow the implementation

[JobApplicationController.php · L62–68](../../backend/app/Http/Controllers/Api/JobApplicationController.php#L62-L68)

```php
            $application = $submitJobApplication->execute(new SubmitJobApplicationData(
                jobListingId: $jobListing,
                applicantId: (int) $request->user()->getAuthIdentifier(),
                coverLetter: $request->validated('coverLetter'),
                resume: ResumeHttpFile::upload($request->file('resume')),
                draftResumeRevision: $request->validated('draftResumeRevision'),
                savedResumeId: $request->has('savedResumeId') ? $request->integer('savedResumeId') : null,
```

The route supplies the listing. The authenticated session supplies the applicant. Validated fields are collected in a data object.

[SubmitJobApplication.php · L29–33](../../backend/app/Application/JobApplications/UseCases/SubmitJobApplication.php#L29-L33)

```php
        $this->jobListings->findPublishedById($data->jobListingId) ?? throw new JobListingNotFound;

        if ($this->applications->existsForApplicantAndJob($data->applicantId, $data->jobListingId)) {
            throw new DomainException('You have already applied to this job listing.');
        }
```

The use case checks publication and prior submission before copying files. A separate database constraint protects against competing writes.

## Failure and recovery

The early check alone cannot prevent simultaneous submissions. Keep the unique key when replacing the storage implementation.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [jobseeker can apply once to a published job](../../backend/tests/Feature/JobApplicationsApiTest.php#L22).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=JobApplicationsApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Recruiting workspace permissions](workspace.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Frontend dependencies](frontend-composition.md) · Next · [Backend dependency injection](injection.md)
