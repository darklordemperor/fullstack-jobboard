# Reusable listing templates

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## Can a team reuse a description without reviving an old deadline?

Arun prepares several similar vacancies. A template keeps selected fields to prefill a new draft.

```mermaid
flowchart TD
    A["Save listing fields"] --> B["Check moderation"]
    B --> C["Store reusable fields"]
    B --> D["Reject hidden listing"]
```

## Follow the implementation

[JobListingTemplateController.php · L41–48](<../../backend/app/Http/Controllers/Api/JobListingTemplateController.php#L41-L48>)

```php
        abort_if($listing->moderationHidden, 422, 'A listing hidden by moderation cannot be saved as a template.');

        $this->templates->save($employerId, $name, [
            'title' => $listing->title, 'description' => $listing->description, 'location' => $listing->location,
            'employmentType' => $listing->employmentType->value, 'workMode' => $listing->workMode, 'category' => $listing->category,
            'salaryMinimum' => $listing->salary->minimum, 'salaryMaximum' => $listing->salary->maximum,
            'hiringTarget' => $listing->hiringTarget, 'applicationDeadline' => null, 'screeningQuestions' => $listing->screeningQuestions,
        ]);
```

Hidden listings are blocked. The template includes screening questions and hiring target while explicitly clearing the deadline.

[JobListingTemplateController.php · L24–30](<../../backend/app/Http/Controllers/Api/JobListingTemplateController.php#L24-L30>)

```php
    public function show(Request $request, int $template): JsonResponse
    {
        $draft = $this->templates->draft($this->employer($request), $template);
        abort_if($draft === null, 404);

        return ApiResponse::success($draft)->header('Cache-Control', 'private, no-store');
    }
```

Retrieval checks the employer scope and marks the response private and unsuitable for storage in HTTP caches.

## Failure and recovery

An inaccessible template can return 404. Select the intended workspace and review the new deadline before publishing. The original posting remains separate.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [listing template management preserves the source listing and respects workspace ownership](../../backend/tests/Feature/RecruitingBacklogApiTest.php#L15).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=RecruitingBacklogApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Application deadline days](deadlines.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Company profiles](company-profiles.md) · Next · [Listing visibility](publication.md)
