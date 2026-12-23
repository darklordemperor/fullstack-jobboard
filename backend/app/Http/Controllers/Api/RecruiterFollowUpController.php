<?php

namespace App\Http\Controllers\Api;

use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Infrastructure\Persistence\Eloquent\RecruiterTools;
use App\Support\ApiResponse;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class RecruiterFollowUpController
{
    public function __construct(private readonly RecruiterTools $tools) {}

    public function index(Request $request): JsonResponse
    {
        $scope = $this->scope($request);
        $filter = $request->validate(['application' => 'integer|min:1', 'page' => 'integer|min:1', 'completed' => 'boolean']);
        $application = isset($filter['application']) ? (int) $filter['application'] : null;

        return ApiResponse::success($this->tools->followUps(...$scope, application: $application, completed: $request->boolean('completed'), page: (int) ($filter['page'] ?? 1)))
            ->header('Cache-Control', 'private, no-store');
    }

    public function createFollowUp(Request $request): JsonResponse
    {
        $scope = $this->scope($request);
        $data = $request->validate(['application' => 'required|integer|min:1', 'task' => 'required|string|max:240', 'priority' => 'required|in:normal,high,low', 'dueAt' => 'required|date_format:Y-m-d\\TH:i|after:1970-01-01']);
        $due = CarbonImmutable::parse($data['dueAt'], 'Asia/Bangkok')->utc();
        abort_unless($due->isFuture(), 422);
        $id = $this->tools->createFollowUp(...$scope, application: (int) $data['application'], task: $data['task'], priority: $data['priority'], due: $due);
        abort_if($id === null, 404);

        return ApiResponse::success(['id' => $id]);
    }

    public function completeFollowUp(Request $request, int $task): JsonResponse
    {
        abort_unless($this->tools->completeFollowUp(...$this->scope($request), task: $task), 404);

        return ApiResponse::success(['id' => $task]);
    }

    /** @return array{int, int} Workspace owner and signed-in recruiter. */
    private function scope(Request $request): array
    {
        abort_unless($request->user()->role === 'employer', 403);

        return [RecruitingWorkspaceAccess::employerId($request), (int) $request->user()->id];
    }
}
