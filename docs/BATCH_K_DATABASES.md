# Batch K database portability

## Initial audit

At `f0e8c20`, local development used MySQL 8.0 and Pest forced in-memory SQLite. Laravel already declared a pgsql connection. The PHP image lacked pdo_pgsql. No conversion of existing data or switch of the default engine is planned.

| Area | Dependency to address |
| --- | --- |
| Infrastructure | Compose, PDO, Redis version installation and database-specific test isolation |
| Schema | Check migrations, down methods, generated identifier lengths, JSON types and foreign keys on a fresh server |
| Invitation and pool reads | MySQL join order and index hints, case-sensitive PostgreSQL LIKE, time and JSON expressions |
| Analytics | TIMESTAMPDIFF or SQLite julianday for elapsed time. Admin monthly grouping already has a PostgreSQL branch |
| Recommendations | MySQL-specific preselection with a portable scoring fallback |
| Incremental totals | MySQL trigger SQL, revision table, transaction snapshot and driver guard |
| Test and benchmark tooling | Forced SQLite configuration, MySQL-only seed SQL, EXPLAIN output, database guard and load runner |

The REST contracts and domain repository interfaces do not require an engine switch.
