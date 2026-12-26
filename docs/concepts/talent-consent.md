# Future recruiting consent

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#applications-and-private-data) · Applications and private data

## Can an employer keep contacting a past applicant through the talent pool?

Mali can grant a limited membership for future opportunities. Consent is separate from her original application.

```mermaid
flowchart TD
    A["Candidate reviews consent"] --> B["Choose membership action"]
    B --> C["Renew for 90 days"]
    B --> D["Remove membership"]
```

## Follow the implementation

[TalentConsents.php · L12–16](../../backend/app/Infrastructure/Persistence/Eloquent/TalentConsents.php#L12-L16)

```php
        return DB::table('talent_memberships as m')->join('users as u', 'u.id', '=', 'm.owner_id')
            ->where('candidate_id', $candidate)->where('expires_at', '>', now('UTC'))->orderBy('expires_at')
            ->get(['m.id', 'u.name', 'm.expires_at', 'm.consented_at'])->map(function ($row) {
                $expires = CarbonImmutable::parse($row->expires_at, 'UTC');
                $since = $row->consented_at ? CarbonImmutable::parse($row->consented_at, 'UTC') : $expires->subDays(90);
```

The candidate view includes only active memberships, with a fallback start date for older records.

[TalentConsents.php · L26–34](../../backend/app/Infrastructure/Persistence/Eloquent/TalentConsents.php#L26-L34)

```php
            $row = DB::table('talent_memberships')->where('candidate_id', $candidate)->where('id', $member)->where('expires_at', '>', now('UTC'));
            if (! (clone $row)->lockForUpdate()->first()) {
                return false;
            }
            if ($renew) {
                $row->update(['consented_at' => now('UTC'), 'expires_at' => now('UTC')->addDays(90)]);
            } else {
                $row->delete();
            }
```

A candidate can renew an active membership for ninety days from now or remove it. The query includes the candidate and membership IDs.

## Failure and recovery

Expired consent disappears from active reads before the hourly cleanup. Withdrawing membership does not itself withdraw a job application.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [consents are private, renewable and exported without recruiter notes](../../backend/tests/Feature/TalentConsentTest.php#L10).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=TalentConsentTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Withdrawing an application](withdrawal.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Candidate account closure](closure.md) · Next · [Application stages](stages.md)
