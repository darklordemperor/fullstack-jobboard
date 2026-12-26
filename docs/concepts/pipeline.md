# CI and staging gates

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#verification-and-releases) · Verification and releases

## Does pushing a branch deploy the job board?

A push starts validation. Staging publication has an additional explicit gate, so a passing browser suite alone never establishes a deployment.

```mermaid
flowchart TD
    A["Validate branch"] --> B["Evaluate staging conditions"]
    B --> C["Eligible manual release"]
    B --> D["Skip publication"]
```

## Follow the implementation

[ci.yml · L222–229](../../.github/workflows/ci.yml#L222-L229)

```yaml
  e2e:
    name: Browser E2E
    needs:
      - workflow-lint
      - backend
      - frontend
    runs-on: ubuntu-latest
    timeout-minutes: 25
```

Browser tests depend on workflow lint and the two application jobs. Database checks also feed a later staging rehearsal.

[ci.yml · L385–386](../../.github/workflows/ci.yml#L385-L386)

```yaml
    if: github.event_name == 'workflow_dispatch' && github.ref_name == github.event.repository.default_branch && inputs.release_staging && vars.JOBBOARD_STAGING_ENABLED == 'true'
    needs: [staging-gate, recovery-drill, release-practice]
```

Staging images require manual dispatch on the default branch with the release input and enabled repository variable. Recovery and practice must also pass.

## Failure and recovery

Failure artifacts are retained for seven days for the browser job. Restrict trace access. Optional Sonar coverage requires separate owner configuration.

## What to check

Read the workflow_dispatch default and staging-images condition in the workflow. Substitute a push event. Expect publication to be skipped. Do not dispatch a release.

Related · [Restoring private documents](restore.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Coverage and dependency checks](quality-gates.md) · Next · [Staging rollback](rollback.md)
