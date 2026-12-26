# Company profiles

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#discovery-and-presentation) · Discovery and presentation

## Why is a company logo missing from a public page?

Arun maintains an employer profile. Visitors should only receive public branding for an eligible employer.

```mermaid
flowchart TD
    A["Request company logo"] --> B["Check public employer"]
    B --> C["Read permitted file"]
    B --> D["Return no logo"]
```

## Follow the implementation

[EloquentCompanyProfileRepository.php · L25–33](<../../backend/app/Infrastructure/Persistence/Eloquent/EloquentCompanyProfileRepository.php#L25-L33>)

```php
    public function findPublic(int $employerId): ?CompanyProfile
    {
        return $this->toEntity(DB::table('company_profiles')
            ->join('users', 'users.id', '=', 'company_profiles.employer_id')
            ->where('company_profiles.employer_id', $employerId)
            ->where('users.role', UserRole::Employer->value)
            ->whereNull('users.suspended_at')
            ->first(['company_profiles.*']));
    }
```

The public read joins users and filters by employer ID, role and suspension. The owner lookup is separate.

[EloquentCompanyProfileRepository.php · L79–87](<../../backend/app/Infrastructure/Persistence/Eloquent/EloquentCompanyProfileRepository.php#L79-L87>)

```php
    public function readPublicLogo(int $employerId): ?CompanyLogo
    {
        $path = $this->findPublic($employerId)?->logoPath;
        if ($path === null) {
            return null;
        }

        $contents = Storage::disk('local')->get($path);
        $mimeType = array_search(pathinfo($path, PATHINFO_EXTENSION), self::LOGO_EXTENSIONS, true);
```

The logo read starts with that public profile. It resolves the file through local storage and checks its extension against known types.

## Failure and recovery

A missing profile or path yields no logo. Check account eligibility before looking for file loss. Protect private storage even when one image is public.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [a verified employer manages a profile and visitors see only that company’s open listings](../../backend/tests/Feature/CompanyProfilesApiTest.php#L9).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=CompanyProfilesApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Listing visibility](publication.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Theme persistence](appearance.md) · Next · [Reusable listing templates](listing-templates.md)
