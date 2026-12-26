# Candidate account closure

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#applications-and-private-data) · Applications and private data

## Can Mali close her account before finishing onboarding?

Closing a candidate account retires the identity and clears sensitive application fields while retaining business records. It has prerequisites.

```mermaid
flowchart TD
    A["Request closure"] --> B["Verify identity and unfinished work"]
    B --> C["Clear fields and queue purge"]
    B --> D["Keep account pending"]
```

## Follow the implementation

[EloquentCandidateAccountClosure.php · L36–44](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentCandidateAccountClosure.php#L36-L44)

```php
            $user = User::query()->lockForUpdate()->findOrFail($candidate);
            if ($user->role !== 'jobseeker' || $user->closed_at || ! Hash::check($password, $user->password)) {
                return 'password';
            }
            $applications = DB::table('job_applications')->where('applicant_id', $candidate);
            $preview = $this->preview($candidate);
            if ($preview['openApplications'] || $preview['incompleteOnboarding']) {
                return 'pending';
            }
```

The transaction checks a locked jobseeker record and password, then blocks open applications or incomplete onboarding.

[EloquentCandidateAccountClosure.php · L46–50](../../backend/app/Infrastructure/Persistence/Eloquent/EloquentCandidateAccountClosure.php#L46-L50)

```php
            $this->queueResumePurges($applications, $candidate);
            $applications->update([
                'cover_letter' => '', 'career_profile' => null, 'screening_responses' => null,
                'resume_path' => null, 'resume_original_name' => null, 'resume_mime_type' => null, 'resume_size' => null,
            ]);
```

Resume cleanup is queued before paths and application content are cleared. The scheduled purge processes files separately.

## Failure and recovery

Pending work must be resolved first. A completed closure does not imply immediate physical deletion of every file or removal of backups.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [closing a candidate account blocks active applications and later redacts the record and queues resume removal](../../backend/tests/Feature/RecruitingBacklogApiTest.php#L65).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=RecruitingBacklogApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Application stages](stages.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Personal data export](data-export.md) · Next · [Future recruiting consent](talent-consent.md)
