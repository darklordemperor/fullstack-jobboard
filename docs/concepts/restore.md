# Restoring private documents

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#verification-and-releases) · Verification and releases

## Is a database backup enough to recover a resume?

A resume row points to private file bytes. The recovery drill transfers a database dump and a private archive into a separate stack.

```mermaid
flowchart TD
    A["Collect database and files"] --> B["Restore to scratch stack"]
    B --> C["Check bytes and access"]
    B --> D["Investigate mismatch"]
```

## Follow the implementation

[test-jobboard-recovery.sh · L51–52](../../scripts/test-jobboard-recovery.sh#L51-L52)

```bash
source_stack exec -T mysql sh -ec 'MYSQL_PWD="$MYSQL_PASSWORD" mysqldump --no-tablespaces --single-transaction --set-gtid-purged=OFF -u "$MYSQL_USER" "$MYSQL_DATABASE"' > "$work/database.sql"
source_stack run --rm --no-deps -T laravel-api tar -cf - -C /var/www/html/storage/app private > "$work/private.tar"
```

The source exports a transactional MySQL dump and the private directory. These are separate operations. Coordinate writes for a consistent backup.

[test-jobboard-recovery.sh · L63–64](../../scripts/test-jobboard-recovery.sh#L63-L64)

```bash
read -r actual _ < <(sha256sum "$work/download.pdf")
[[ "$actual" == "$checksum" ]]
```

The drill compares the restored download with the original checksum. It also expects an unrelated user to receive 403.

## Failure and recovery

A matching sample establishes neither complete retention nor recovery time. Keep the original backup protected until both content and access checks pass.

## What to check

Read scripts/test-jobboard-recovery.sh from the target_stack setup through the final status assertion. Expect checksum equality and denial to the other account. This review requires no live restore.

Related · [CI and staging gates](pipeline.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Staging rollback](rollback.md) · Next · [Walkthrough index](../concepts.md#guide-index)
