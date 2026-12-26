# Coverage and dependency checks

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#verification-and-releases) · Verification and releases

## Can the frontend tests pass while CI fails?

A change can meet the coverage minimums yet fail a dependency check. Each gate measures a different property.

```mermaid
flowchart TD
    A["Frontend checks"] --> B["Compare independent thresholds"]
    B --> C["Continue if both pass"]
    B --> D["Investigate failing gate"]
```

## Follow the implementation

[vitest.config.mts · L15–18](../../frontend/vitest.config.mts#L15-L18)

```ts
      thresholds: {
        lines: 90,
        branches: 85,
      },
```

Vitest requires ninety percent of lines and eighty-five percent of branches. An untested branch can still exist at these thresholds.

[ci.yml · L152–156](../../.github/workflows/ci.yml#L152-L156)

```yaml
      - name: Audit production dependencies
        run: npm audit --omit=dev --audit-level=low

      - name: Audit build and test dependencies
        run: npm audit --include=dev --audit-level=high
```

The production audit fails from low severity upward. The full dependency audit uses high severity. A moderate finding can therefore produce different exit codes.

## Failure and recovery

Check which command failed and review the lockfile advisory before proposing an upgrade. A passing threshold does not mean zero findings.

## What to check

From frontend run npm run test:coverage and the two audit commands shown above. Compare exit codes and the severity totals. Registry advice can change over time.

Related · [Staging rollback](rollback.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Automated accessibility checks](accessibility.md) · Next · [CI and staging gates](pipeline.md)
