<?php

namespace App\Http\Controllers\Api;

use App\Domain\JobListings\Repositories\RecruitingTeamRepository;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Infrastructure\Persistence\Eloquent\AssignmentEscalation;
use App\Infrastructure\Persistence\Eloquent\RecruiterForecast;
use App\Infrastructure\Persistence\Eloquent\RecruitingSlaReminders;
use App\Infrastructure\Persistence\Eloquent\RecruitmentAnalytics;
use App\Infrastructure\Persistence\Eloquent\ScheduledReassignments;
use App\Infrastructure\Persistence\Eloquent\SlaTrends;
use App\Infrastructure\Persistence\Eloquent\WorkloadRebalance;
use App\Support\ApiResponse;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

final class RecruiterWorkdayController
{
    public function __construct(private readonly RecruitingTeamRepository $teams) {}

    private const array STAGES = RecruitingSlaReminders::STAGES;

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
        $workspace = RecruitingWorkspaceAccess::employerId($request);
        $today = Date::now('Asia/Bangkok')->startOfDay();
        $scoped = DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
            ->where('j.employer_id', $workspace);
        $assigned = (clone $scoped)->where('a.assigned_recruiter_id', $actor)
            ->whereIn('a.status', ['submitted', 'reviewing', 'shortlisted'])->orderByDesc('a.id');
        $waitingForReply = (clone $scoped)->join('application_messages as latest', function ($join): void {
            $join->on('latest.job_application_id', '=', 'a.id')->whereRaw('latest.id = (SELECT MAX(m.id) FROM application_messages AS m WHERE m.job_application_id = a.id)');
        })->where('latest.author_role', 'jobseeker')->orderByDesc('latest.id');
        $interviews = (clone $scoped)->join('interviews as i', 'i.job_application_id', '=', 'a.id')
            ->where('i.scheduled_at', '>=', $today->copy()->utc())->where('i.scheduled_at', '<', $today->copy()->addDay()->utc())
            ->whereIn('i.status', ['scheduled', 'confirmed'])->orderBy('i.scheduled_at');
        $offers = (clone $scoped)->whereExists(fn (Builder $query) => $query->selectRaw('1')->from('offer_approvals as approval')
            ->whereColumn('approval.job_application_id', 'a.id')->where('approval.status', 'pending'))->orderByDesc('a.id');
        $stored = DB::table('recruiting_stage_limits')->where('employer_id', $workspace)->value('days');
        $limits = $stored === null ? null : json_decode($stored, true, flags: JSON_THROW_ON_ERROR);
        $rule = DB::table('assignment_rules')->where('employer_id', $workspace)->first();
        $overdue = $limits === null ? null : $this->overdue($scoped, $limits, $filters);

        return ApiResponse::success([
            'date' => $today->toDateString(),
            'unassigned' => $this->items((clone $scoped)->whereNull('a.assigned_recruiter_id')->whereIn('a.status', self::STAGES)->orderBy('a.created_at')),
            'workloads' => $actor === $workspace ? $this->workloads($workspace, $rule) : [],
            'decisions' => $actor === $workspace ? $this->decisions($workspace) : [],
            'assignment' => $rule ? ['enabled' => (bool) $rule->enabled, 'hours' => (int) $rule->hours, 'automatic' => (bool) $rule->automatic] : null,
            'assigned' => $this->items($assigned),
            'waitingForReply' => $this->items($waitingForReply),
            'interviews' => $this->items($interviews),
            'pendingOffers' => $this->items($offers),
            'stageLimits' => $limits,
            'canConfigureStageLimits' => $workspace === $actor,
            'overdue' => $overdue['items'] ?? [],
            'overduePagination' => $overdue['pagination'] ?? null,
            'overdueFilters' => [
                'listings' => (clone $scoped)->distinct()->orderBy('j.title')->orderBy('j.id')->get(['j.id', 'j.title as name']),
                'recruiters' => (clone $scoped)->join('users as assigned', 'assigned.id', '=', 'a.assigned_recruiter_id')
                    ->distinct()->orderBy('assigned.name')->orderBy('assigned.id')->get(['assigned.id', 'assigned.name']),
            ],
        ])->header('Cache-Control', 'private, no-store');
    }

    public function assignment(Request $request): JsonResponse
    {
        $workspace = RecruitingWorkspaceAccess::employerId($request);
        abort_unless($request->user()->role === 'employer' && (int) $request->user()->id === $workspace, 403);
        $rules = $request->validate(['enabled' => ['required', 'boolean'], 'hours' => ['required', 'integer', 'between:1,720'], 'automatic' => ['required', 'boolean'], 'capacities' => ['sometimes', 'array', 'max:500'], 'capacities.*' => ['nullable', 'integer', 'min:0', 'max:10000']]);
        $payload = $rules;
        if (isset($rules['capacities'])) {
            $valid = array_column($this->teams->applicationAssignees($workspace), 'id');
            abort_if(array_diff(array_keys($rules['capacities']), $valid), 422);
            $rules['capacities'] = json_encode($rules['capacities'], JSON_THROW_ON_ERROR);
        }
        DB::table('assignment_rules')->upsert([['employer_id' => $workspace] + $rules], ['employer_id'], array_keys($rules));

        return ApiResponse::success($payload);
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
        DB::transaction(function () use ($workspace, $limits) {
            DB::table('recruiting_stage_limits')->upsert([
                ['employer_id' => $workspace, 'days' => json_encode($limits, JSON_THROW_ON_ERROR)],
            ], ['employer_id'], ['days']);
            DB::table('stage_limit_history')->insert(['employer_id' => $workspace, 'days' => json_encode($limits, JSON_THROW_ON_ERROR), 'effective_at' => now('UTC')->format('Y-m-d H:i:s.u')]);
        });

        return ApiResponse::success($limits);
    }

    private function overdue(Builder $scoped, array $limits, array $filters): array
    {
        $now = Date::now('UTC');

        $page = (clone $scoped)->join('users as applicant', 'applicant.id', '=', 'a.applicant_id')
            ->leftJoin('users as recruiter', 'recruiter.id', '=', 'a.assigned_recruiter_id')
            ->when(isset($filters['listing']), fn (Builder $query) => $query->where('j.id', $filters['listing']))
            ->when(isset($filters['stage']), fn (Builder $query) => $query->where('a.status', $filters['stage']))
            ->when(isset($filters['recruiter']), fn (Builder $query) => (int) $filters['recruiter'] === 0
                ? $query->whereNull('a.assigned_recruiter_id')
                : $query->where('a.assigned_recruiter_id', $filters['recruiter']))
            ->where(function (Builder $query) use ($now, $limits): void {
                foreach (self::STAGES as $stage) {
                    $cutoff = $now->copy()->subDays($limits[$stage]);
                    $query->orWhere(fn (Builder $item) => $item->where('a.status', $stage)
                        ->whereRaw('COALESCE(a.status_changed_at, a.created_at) <= ?', [$cutoff]));
                }
            })->orderByRaw('COALESCE(a.status_changed_at, a.created_at)')->orderBy('a.id')
            ->select(['a.id as applicationId', 'j.title as jobTitle', 'applicant.name as applicant', 'recruiter.name as recruiter', 'a.status as stage'])
            ->selectRaw('COALESCE(a.status_changed_at, a.created_at) as entered_at')
            ->paginate(20, pageName: 'overduePage', page: $filters['overduePage'] ?? 1);
        $items = $page->getCollection()->map(function ($row) use ($limits, $now): array {
            $entered = CarbonImmutable::parse($row->entered_at, 'UTC');
            $due = $entered->addDays($limits[$row->stage]);
            unset($row->entered_at);

            return (array) $row + [
                'enteredStageAt' => $entered->toIso8601String(),
                'dueAt' => $due->toIso8601String(),
                'overdueDays' => (int) $due->diffInDays($now),
            ];
        })->all();

        return ['items' => $items, 'pagination' => [
            'currentPage' => $page->currentPage(), 'lastPage' => $page->lastPage(), 'total' => $page->total(),
        ]];
    }

    private function items(Builder $query): array
    {
        return $query->join('users as applicant', 'applicant.id', '=', 'a.applicant_id')->limit(20)
            ->get(['a.id as applicationId', 'j.title as jobTitle', 'applicant.name as applicant'])->all();
    }

    private function workloads(int $owner, ?object $rule): array
    {
        $loads = AssignmentEscalation::loads($owner);
        $caps = json_decode($rule->capacities ?? '{}', true);

        return array_map(fn ($member) => $member + ['active' => (int) ($loads[$member['id']] ?? 0), 'capacity' => $caps[$member['id']] ?? null], $this->teams->applicationAssignees($owner));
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

    private function decisions(int $owner): array
    {
        $names = array_column($this->teams->applicationAssignees($owner), 'name', 'id');

        return DB::table('assignment_decisions')->where('employer_id', $owner)->latest('decided_at')->limit(20)->get(['application_id', 'reason', 'decided_at', 'code', 'recruiter_id', 'active_count'])->map(function ($row) use ($names) {
            if (! $row->code && preg_match('/^Least active workload · #(\d+) · (\d+)$/u', $row->reason, $matches)) {
                $row->code = 'least_loaded';
                $row->recruiter_id = (int) $matches[1];
                $row->active_count = (int) $matches[2];
            }
            $row->code ??= match ($row->reason) {
                'At capacity' => 'capacity','No available recruiter' => 'unavailable',default => 'legacy'
            };
            $row->recruiterName = $names[$row->recruiter_id] ?? null;

            return $row;
        })->all();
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
