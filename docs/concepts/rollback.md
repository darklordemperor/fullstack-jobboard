# Staging rollback

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#verification-and-releases) · Verification and releases

## What happens if an update fails its candidate check?

A release records a pair of image references. The deployment script uses the last successful pair to attempt recovery after a failed update.

```mermaid
flowchart TD
    A["Verify candidate release"] --> B["Checks pass"]
    B --> C["Record image pair"]
    B --> D["Try previous pair on failure"]
```

## Follow the implementation

[deploy-jobboard-staging.sh · L75–80](../../scripts/deploy-jobboard-staging.sh#L75-L80)

```bash
  printf '%s %s\n' "$next_backend" "$next_frontend" > "$current.tmp"
  mv -f "$current.tmp" "$current"
  start_backups
  echo "Staging release passed API, worker, scheduler and candidate checks."
  exit 0
fi
```

After successful checks the script replaces the current reference file with the verified pair.

[deploy-jobboard-staging.sh · L82–88](../../scripts/deploy-jobboard-staging.sh#L82-L88)

```bash
if [[ -f "$current" ]]; then
  read -r old_backend old_frontend < "$current"
  if activate "$old_backend" "$old_frontend" && verify; then
    echo "The previous staging release was restored and passed verification." >&2
  else
    echo "The previous staging release could not be verified after rollback." >&2
  fi
```

With an existing current file it reactivates the prior images and verifies them. A failed verification is reported separately.

## Failure and recovery

A first deployment may have no prior pair. Reverting images does not reverse data changes. Schema compatibility must be reviewed before release.

## What to check

Inspect the success and failure branches of the deployment script and compare scripts/practise-release.sh. Expect both an automatic rollback case and a manual rollback case. Do not target a live server.

Related · [Coverage and dependency checks](quality-gates.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [CI and staging gates](pipeline.md) · Next · [Restoring private documents](restore.md)
