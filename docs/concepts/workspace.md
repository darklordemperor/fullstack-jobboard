# Recruiting workspace permissions

[README](../../README.md#learning-guides) · [Walkthrough](../concepts.md#access-and-architecture) · Access and architecture

## Can a recruiter switch to another company by choosing an ID?

A recruiter changes teams. The selected workspace tells the API whose listings to load. The server still needs to verify delegation.

```mermaid
flowchart TD
    A["Select workspace"] --> B["Check delegated area"]
    B --> C["Set effective employer"]
    B --> D["403 forbidden"]
```

## Follow the implementation

[apiClient.ts · L15–20](../../frontend/src/infrastructure/http/apiClient.ts#L15-L20)

```ts
apiClient.interceptors.request.use((config) => {
  const url = config.url ?? "";
  if (/^\/api\/v1\/(?:employer\/(?:job-listings|applications|interviews|workday|message-templates|talent|people)|job-applications)(?:\/|$)/.test(url)) {
    const workspace = parseWorkspace(workspaceSnapshot());
    if (workspace) config.headers.set("X-Recruiting-Workspace", String(workspace.ownerId));
  }
```

The Axios interceptor adds the selected owner to matching requests. Its route list matters when adding a new employer feature.

[RecruitingWorkspaceAccess.php · L48–54](../../backend/app/Http/Middleware/RecruitingWorkspaceAccess.php#L48-L54)

```php
            if ($ownerId !== $actorId) {
                $permissions = $this->teams->permissions($ownerId, $actorId, $write, requireVerifiedOwner: $action === 'publish');
                if (! ($permissions?->allows($area) ?? false)) {
                    return ApiResponse::error('You do not have permission for this recruiting workspace action.', 403);
                }
            }
            $request->attributes->set('recruitingEmployerId', $ownerId);
```

For another owner the middleware checks the area permission and considers verification for publishing before assigning the effective employer.

## Failure and recovery

A denied action returns 403. Switch to a permitted workspace or ask the owner to review membership. Hiding controls in the UI cannot enforce this check.

## What to check

From the repository root, run the isolated suite and expect this case to pass — [a recruiter must accept an invitation and receives only the current workspace permissions](../../backend/tests/Feature/RecruitingTeamApiTest.php#L12).

```sh
docker compose --profile test run --rm backend-test vendor/bin/pest --compact --filter=RecruitingTeamApiTest
```

The default test profile uses in-memory SQLite and synchronous queues.

Related · [Accessible loading states](loading.md) · [Review results](../TASK_LOG.md#documentation-review)

---

Previous · [Backend dependency injection](injection.md) · Next · [Dashboard access](route-guards.md)
