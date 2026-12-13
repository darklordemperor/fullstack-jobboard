<?php

namespace App\Http\Controllers\Api;

use App\Application\Interviews\DTOs\ScheduleInterviewData;
use App\Application\Interviews\Exceptions\InterviewConflict;
use App\Application\Interviews\UseCases\ConfirmInterview;
use App\Application\Interviews\UseCases\ScheduleInterview;
use App\Application\JobApplications\UseCases\SendJobOffer;
use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobApplications\Entities\JobApplication;
use App\Domain\JobApplications\Repositories\InterviewChoices;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use App\Domain\JobApplications\Repositories\OfferApprovals;
use App\Domain\JobApplications\Repositories\OnboardingChecklist;
use App\Domain\JobApplications\Repositories\StageDurationReport;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Requests\Api\JobApplications\GetJobHiringFunnelRequest;
use App\Http\Requests\Api\JobApplications\SendJobOfferRequest;
use App\Support\ApiResponse;
use DateTimeImmutable;
use DateTimeZone;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class RecruitingApplicationController extends Controller
{
    public function __construct(private readonly JobApplicationRepository $applications) {}

    private function application(Request $request, int $id, ?string $role = null): JobApplication
    {
        abort_if($role !== null && $request->user()->role !== $role, 403);
        $application = $this->applications->findById($id);
        abort_unless($application && $application->canBeViewedBy(RecruitingWorkspaceAccess::employerId($request), UserRole::from($request->user()->role)), 404);

        return $application;
    }

    public function approval(Request $request, int $jobApplication, OfferApprovals $approvals): JsonResponse
    {
        $this->application($request, $jobApplication, 'employer');

        return ApiResponse::success(['review' => $approvals->latest($jobApplication)]);
    }

    public function draft(SendJobOfferRequest $request, int $jobApplication, OfferApprovals $approvals): JsonResponse
    {
        $this->application($request, $jobApplication, 'employer');
        $expires = $request->validated('expiresAt');
        abort_if($expires !== null && strtotime($expires) <= time(), 422);
        try {
            $approvals->draft($jobApplication, (int) $request->user()->id, $request->validated('terms'), $expires === null ? null : gmdate('Y-m-d H:i:s', strtotime($expires)));

            return ApiResponse::success(message: 'Offer submitted for review.');
        } catch (DomainException $e) {
            return ApiResponse::error($e->getMessage(), 409);
        }
    }

    public function resolveOffer(Request $request, int $jobApplication, int $approval, OfferApprovals $approvals, SendJobOffer $send): JsonResponse
    {
        $app = $this->application($request, $jobApplication, 'employer');
        abort_unless($app->employerId === (int) $request->user()->id, 403);
        $data = $request->validate(['decision' => ['required', 'in:approve,return'], 'reason' => ['required_if:decision,return', 'nullable', 'string', 'max:1000']]);
        try {
            $approvals->resolve($app->id, $approval, $data['decision'] === 'approve', $data['reason'] ?? null, fn ($terms, $expires) => $send->execute($app->id, $app->employerId, $terms, $expires ? new DateTimeImmutable($expires, new DateTimeZone('UTC')) : null));

            return ApiResponse::success(message: 'Review saved.');
        } catch (DomainException $e) {
            return ApiResponse::error($e->getMessage(), 409);
        }
    }

    public function checklist(Request $request, int $jobApplication, OnboardingChecklist $checklist): JsonResponse
    {
        $app = $this->application($request, $jobApplication);
        abort_unless($app->offer?->status->value === 'accepted', 409);
        $items = $checklist->items($app->id, $app->offer->id);
        if ($items === []) {
            $checklist->initialize($app->id, $app->offer->id, $app->offer->resolvedAt ?? $app->statusChangedAt);
            $items = $checklist->items($app->id, $app->offer->id);
        }

        return ApiResponse::success($items);
    }

    public function completeTask(Request $request, int $jobApplication, int $task, OnboardingChecklist $checklist): JsonResponse
    {
        $app = $this->application($request, $jobApplication);
        abort_unless($app->offer?->status->value === 'accepted', 409);
        abort_unless($checklist->complete($app->id, $app->offer->id, $task, $request->user()->role), 403);

        return ApiResponse::success(message: 'Task completed.');
    }

    public function durationReport(GetJobHiringFunnelRequest $request, StageDurationReport $report): JsonResponse
    {
        $data = $request->validate(['listing' => ['sometimes', 'integer', 'min:1'], 'stage' => ['sometimes', 'in:submitted,reviewing,shortlisted'], 'page' => ['sometimes', 'integer', 'min:1']]);

        return ApiResponse::success($report->summary(RecruitingWorkspaceAccess::employerId($request), $data['listing'] ?? null, $request->validated('from'), $request->validated('to'), $data['stage'] ?? null, $data['page'] ?? 1));
    }

    public function times(Request $request, int $jobApplication, InterviewChoices $choices): JsonResponse
    {
        $app = $this->application($request, $jobApplication);
        abort_unless($app->status->value === 'shortlisted', 409);

        return ApiResponse::success($choices->available($app->jobListingId, $app->employerId, $request->user()->role === 'jobseeker' ? $app->applicantId : null, $app->assignedRecruiterId));
    }

    public function offerTimes(Request $request, int $jobApplication, InterviewChoices $choices): JsonResponse
    {
        $app = $this->application($request, $jobApplication, 'employer');
        abort_unless($app->status->value === 'shortlisted', 409);
        $data = $request->validate(['times' => ['required', 'array', 'list', 'min:1', 'max:12'], 'times.*' => ['required', 'date', 'after:now', 'distinct'],
            'minutes' => ['required', 'integer', 'between:15,480'], 'location' => ['required', 'string', 'max:255']]);
        try {
            $choices->offer($app->jobListingId, $data['times'], $data['minutes'], $data['location'], $app->assignedRecruiterId);
        } catch (DomainException $e) {
            return ApiResponse::error($e->getMessage(), 409);
        }

        return ApiResponse::success($choices->available($app->jobListingId, $app->employerId, recruiterId: $app->assignedRecruiterId));
    }

    public function book(Request $request, int $jobApplication, int $choice, InterviewChoices $choices, ScheduleInterview $schedule, ConfirmInterview $confirm): JsonResponse
    {
        $app = $this->application($request, $jobApplication, 'jobseeker');
        try {
            $id = $choices->reserve($app->jobListingId, $choice, $app->id, function ($time, $minutes, $location) use ($app, $schedule, $confirm): int {
                $interview = $schedule->execute(new ScheduleInterviewData(
                    $app->employerId, $app->id, new DateTimeImmutable($time, new DateTimeZone('UTC')), $minutes, 'UTC', $location, null,
                ));

                return $confirm->execute($interview->id, $app->applicantId)->id;
            }, $app->assignedRecruiterId);

            return ApiResponse::success(['interviewId' => $id]);
        } catch (DomainException|InterviewConflict $e) {
            return ApiResponse::error($e->getMessage(), 409);
        }
    }
}
