<?php

namespace App\Http\Controllers\Api;

use App\Application\Admin\UseCases\ViewAccountActivity;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Requests\Api\Admin\ShowAdminDashboardRequest;
use App\Http\Requests\Api\JobListings\ManageSavedJobListingsRequest;
use App\Infrastructure\Persistence\Eloquent\ActivityCounters;
use App\Infrastructure\Persistence\Eloquent\ActivityReports;
use App\Support\ApiResponse;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class ActivityReportController
{
    public function __construct(private readonly ActivityReports $reports) {}

    public function platform(ShowAdminDashboardRequest $request): JsonResponse
    {
        return $this->answer($this->reports->platform(...$this->period($request)));
    }

    public function account(ShowAdminDashboardRequest $request, int $user, ViewAccountActivity $activity): JsonResponse
    {
        $found = $activity->execute((int) $request->user()->id, $user);
        abort_if($found === null, 404);

        return $this->answer([
            'id' => $found->user->id, 'name' => $found->user->name, 'role' => $found->user->role->value,
            'lastActiveOn' => $found->lastActiveOn, 'jobs' => $found->jobs, 'applications' => $found->applications,
        ]);
    }

    public function jobViews(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $request->validate(['page' => ['sometimes', 'integer', 'between:1,100000']]);

        return $this->answer($this->reports->jobViews(
            RecruitingWorkspaceAccess::employerId($request), ...[...$this->period($request), $request->integer('page', 1)],
        ));
    }

    public function candidate(ManageSavedJobListingsRequest $request): JsonResponse
    {
        $request->validate(['days' => ['required', 'integer', 'in:30,90,365']]);

        return $this->answer($this->reports->forCandidate((int) $request->user()->id, $request->integer('days')));
    }

    /** @return array{CarbonImmutable, CarbonImmutable} */
    private function period(Request $request): array
    {
        $data = $request->validate(['from' => ['required', 'date_format:Y-m-d'], 'to' => ['required', 'date_format:Y-m-d', 'after_or_equal:from']]);
        [$from, $to] = [CarbonImmutable::parse($data['from'], ActivityCounters::TIME_ZONE), CarbonImmutable::parse($data['to'], ActivityCounters::TIME_ZONE)];
        abort_if($from->diffInDays($to) > 365, 422, 'Choose up to 366 days.');

        return [$from, $to];
    }

    private function answer(array $data): JsonResponse
    {
        return ApiResponse::success($data)->header('Cache-Control', 'private, no-store');
    }
}
