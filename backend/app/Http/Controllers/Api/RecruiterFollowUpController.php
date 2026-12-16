<?php

namespace App\Http\Controllers\Api;

use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Support\ApiResponse;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class RecruiterFollowUpController
{
    private function scope(Request $request): array
    {
        abort_unless($request->user()->role === 'employer', 403);

        return ['owner_id' => RecruitingWorkspaceAccess::employerId($request), 'recruiter_id' => $request->user()->id];
    }

    public function index(Request $request): JsonResponse
    {
        $query = DB::table('recruiter_follow_ups')->where($this->scope($request));
        $filter = $request->validate(['application' => 'integer|min:1', 'page' => 'integer|min:1', 'completed' => 'boolean']);
        if (isset($filter['application'])) {
            $query->where('application_id', $filter['application']);
        }
        $query->whereNull('completed_at', 'and', $request->boolean('completed'));
        $page = $query->orderBy('due_at')->orderBy('id')->paginate(20);
        $items = $page->getCollection()->map(fn ($r) => ['id' => $r->id, 'task' => $r->task, 'priority' => $r->priority, 'application' => $r->application_id, 'dueAt' => CarbonImmutable::parse($r->due_at, 'UTC')->toISOString(), 'completedAt' => $r->completed_at ? CarbonImmutable::parse($r->completed_at, 'UTC')->toISOString() : null]);

        return ApiResponse::success(['items' => $items, 'lastPage' => $page->lastPage()])->header('Cache-Control', 'private, no-store');
    }

    public function createFollowUp(Request $request): JsonResponse
    {
        $scope = $this->scope($request);
        $data = $request->validate(['application' => 'required|integer|min:1', 'task' => 'required|string|max:240', 'priority' => 'required|in:normal,high,low', 'dueAt' => 'required|date_format:Y-m-d\\TH:i|after:1970-01-01']);
        $due = CarbonImmutable::parse($data['dueAt'], 'Asia/Bangkok')->utc();
        abort_unless($due->isFuture(), 422);
        abort_unless(DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')->where('a.id', $data['application'])->where('j.employer_id', $scope['owner_id'])->exists(), 404);
        $id = DB::table('recruiter_follow_ups')->insertGetId($scope + ['application_id' => $data['application'], 'task' => $data['task'], 'priority' => $data['priority'], 'due_at' => $due]);

        return ApiResponse::success(['id' => $id]);
    }

    public function completeFollowUp(Request $request, int $task): JsonResponse
    {
        $row = DB::table('recruiter_follow_ups')->where($this->scope($request))->where('id', $task);
        abort_unless((clone $row)->lockForUpdate()->first(), 404);
        $row->whereNull('completed_at')->update(['completed_at' => now('UTC')]);

        return ApiResponse::success(['id' => $task]);
    }
}
