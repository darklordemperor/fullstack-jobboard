<?php

namespace App\Http\Controllers\Api;

use App\Domain\JobListings\Repositories\RecruitingTeamRepository;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Infrastructure\Persistence\Eloquent\RecruiterForecast;
use App\Infrastructure\Persistence\Eloquent\RecruiterWorkday;
use App\Infrastructure\Persistence\Eloquent\RecruitingSlaReminders;
use App\Infrastructure\Persistence\Eloquent\RecruitmentAnalytics;
use App\Infrastructure\Persistence\Eloquent\ScheduledReassignments;
use App\Infrastructure\Persistence\Eloquent\SlaTrends;
use App\Infrastructure\Persistence\Eloquent\WorkloadRebalance;
use App\Support\ApiResponse;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

final class RecruiterWorkdayController
{
    private const array STAGES = RecruitingSlaReminders::STAGES;

    public function __construct(private readonly RecruiterWorkday $workday, private readonly RecruitingTeamRepository $teams) {}

    public function __invoke(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $actor = (int) $request->user()->id;
        $filters = $request->validate([
            'listing' => ['sometimes', 'integer', 'min:1'],
            'recruiter' => ['sometimes', 'integer', 'min:0'],
            'stage' => ['sometimes', Rule::in(self::STAGES)],
            'overduePage' => ['sometimes', 'integer', 'between:1,10000'],
        ]);

        return ApiResponse::success($this->workday->dashboard(RecruitingWorkspaceAccess::employerId($request), $actor, $filters))
            ->header('Cache-Control', 'private, no-store');
    }

    public function assignment(Request $request): JsonResponse
    {
        $workspace = RecruitingWorkspaceAccess::employerId($request);
        abort_unless($request->user()->role === 'employer' && (int) $request->user()->id === $workspace, 403);
        $rules = $request->validate(['enabled' => ['required', 'boolean'], 'hours' => ['required', 'integer', 'between:1,720'], 'automatic' => ['required', 'boolean'], 'capacities' => ['sometimes', 'array', 'max:500'], 'capacities.*' => ['nullable', 'integer', 'min:0', 'max:10000']]);
        abort_unless($this->workday->saveAssignmentRules($workspace, $rules), 422);

        return ApiResponse::success($rules);
    }

    public function trends(Request $request, SlaTrends $trends): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $filters = $request->validate(['period' => ['required', 'in:week,month'], 'listing' => ['integer', 'min:1'], 'recruiter' => ['integer', 'min:1']]);

        return ApiResponse::success($trends->report(RecruitingWorkspaceAccess::employerId($request), $filters))->header('Cache-Control', 'private, no-store');
    }

    public function configure(Request $request): JsonResponse
    {
        $actor = $request->user();
        $workspace = RecruitingWorkspaceAccess::employerId($request);
        abort_unless($actor->role === 'employer' && (int) $actor->id === $workspace, 403);
        $rules = array_fill_keys(self::STAGES, ['required', 'integer', 'min:1', 'max:365']);
        $limits = array_map(intval(...), $request->validate($rules));
        $this->workday->saveStageLimits($workspace, $limits);

        return ApiResponse::success($limits);
    }

    public function analytics(Request $request, RecruitmentAnalytics $report): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $data = $request->validate(['from' => 'required|date_format:Y-m-d', 'to' => 'required|date_format:Y-m-d|after_or_equal:from', 'listing' => 'sometimes|integer|min:1', 'page' => 'sometimes|integer|min:1|max:1000000', 'stage' => 'sometimes|string|max:50', 'source' => 'sometimes|string|max:255', 'recruiter' => 'sometimes|string|max:300']);
        $start = CarbonImmutable::parse($data['from'], 'Asia/Bangkok');
        $end = CarbonImmutable::parse($data['to'], 'Asia/Bangkok');
        abort_if($start->diffInDays($end) > 365, 422);

        return ApiResponse::success($report->compare(RecruitingWorkspaceAccess::employerId($request), $start, $end, $data))->header('Cache-Control', 'private, no-store');
    }

    public function rebalance(Request $request, WorkloadRebalance $service): JsonResponse
    {
        $owner = RecruitingWorkspaceAccess::employerId($request);
        abort_unless($request->user()->role === 'employer' && (int) $request->user()->id === $owner, 403);
        $data = $request->validate(['date' => 'sometimes|date_format:Y-m-d|after_or_equal:'.CarbonImmutable::now('Asia/Bangkok')->subDay()->toDateString().'|before_or_equal:'.CarbonImmutable::now('Asia/Bangkok')->addDays(30)->toDateString(), 'excluded' => 'present|array', 'excluded.*' => 'integer|min:1|distinct', 'token' => 'sometimes|string|size:64']);
        try {
            return ApiResponse::success($service->plan($owner, $data['excluded'], $data['token'] ?? null, $data['date'] ?? null))->header('Cache-Control', 'private, no-store');
        } catch (\DomainException) {
            return ApiResponse::error('Refresh the preview.', 409);
        }
    }

    public function forecast(Request $request, RecruiterForecast $service): JsonResponse
    {
        $owner = RecruitingWorkspaceAccess::employerId($request);
        abort_unless($request->user()->role === 'employer' && (int) $request->user()->id === $owner, 403);
        $request->validate(['days' => 'required|integer|in:7,14,30']);

        return ApiResponse::success(['items' => $service->days($owner, $this->teams->applicationAssignees($owner), $request->integer('days'))])->header('Cache-Control', 'private, no-store');
    }

    public function listings(Request $request, RecruitmentAnalytics $report): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $input = $request->validate(['search' => 'nullable|string|max:120', 'page' => 'sometimes|integer|min:1|max:100000']);

        return ApiResponse::success($report->listings(RecruitingWorkspaceAccess::employerId($request), $input['search'] ?? '', $request->integer('page', 1)))->header('Cache-Control', 'private, no-store');
    }

    private function requireOwner(Request $request): int
    {
        $owner = RecruitingWorkspaceAccess::employerId($request);
        abort_unless($request->user()->role === 'employer' && (int) $request->user()->id === $owner, 403);

        return $owner;
    }

    public function plans(Request $request, ScheduledReassignments $service): JsonResponse
    {
        return ApiResponse::success(['items' => $service->history($this->requireOwner($request))])->header('Cache-Control', 'private, no-store');
    }

    public function schedule(Request $request, ScheduledReassignments $service): JsonResponse
    {
        $owner = $this->requireOwner($request);
        $today = CarbonImmutable::now('Asia/Bangkok');
        $data = $request->validate(['date' => 'required|date_format:Y-m-d|after:'.$today->toDateString().'|before_or_equal:'.$today->addDays(30)->toDateString(), 'excluded' => 'present|array', 'excluded.*' => 'integer|min:1|distinct', 'token' => 'required|string|size:64']);
        try {
            return ApiResponse::success(['id' => $service->schedule($owner, $data)]);
        } catch (\DomainException) {
            return ApiResponse::error('Refresh the preview or cancel overlapping moves.', 409);
        }
    }

    public function cancelPlan(Request $request, ScheduledReassignments $service, int $plan): JsonResponse
    {
        abort_unless($service->cancel($this->requireOwner($request), $plan), 404);

        return ApiResponse::success(['id' => $plan]);
    }
}
