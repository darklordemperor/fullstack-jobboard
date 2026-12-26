# Resume ownership and cleanup

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#applications-and-private-data) · Applications and private data

## Does changing a saved resume replace an earlier submission?

Mali selects a library PDF. The submitted resume needs its own copy so later library changes do not silently rewrite the application.

```mermaid
flowchart TD
    A["Choose library resume"] --> B["Copy then write application"]
    B --> C["Keep submitted copy"]
    B --> D["Attempt file cleanup"]
```

## Follow the implementation

[SubmitJobApplication.php · L35–39](../../backend/app/Application/JobApplications/UseCases/SubmitJobApplication.php#L35-L39)

```php
        $resume = match (true) {
            $data->savedResumeId !== null => $this->savedResumes->copy($data->applicantId, $data->savedResumeId),
            $data->resume !== null => $this->resumeStorage->store($data->applicantId, $data->resume),
            default => null,
        };
```

The use case distinguishes a saved resume from a new upload. It uses the authenticated applicant when copying the file.

[SubmitJobApplication.php · L68–74](../../backend/app/Application/JobApplications/UseCases/SubmitJobApplication.php#L68-L74)

```php
        } catch (Throwable $exception) {
            if ($resume !== null) {
                $this->resumeStorage->delete($resume->path);
            }

            throw $exception;
        }
```

If the locked operation throws, the use case tries to remove the prepared file and passes the error back.

## Failure and recovery

Database rollback cannot undo a file write. A storage failure can leave cleanup work. Check private file maintenance before assuming an unused copy is gone.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [a library PDF stays private and applications and drafts retain independent copies](../../backend/tests/Feature/SavedResumeApiTest.php#L10).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=SavedResumeApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Application timeline](timeline.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Submitting once](submission.md) · Next · [PDF quarantine](file-scanning.md)
