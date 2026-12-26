<?php

namespace App\Http\Controllers\Api;

use App\Application\JobListings\DTOs\JobListingData;
use App\Application\JobListings\DTOs\ListEmployerJobListingsData;
use App\Application\JobListings\Exceptions\JobListingAccessDenied;
use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Application\JobListings\UseCases\CloseJobListing;
use App\Application\JobListings\UseCases\CreateJobListing;
use App\Application\JobListings\UseCases\DuplicateJobListing;
use App\Application\JobListings\UseCases\GetEmployerJobListing;
use App\Application\JobListings\UseCases\KeepJobListingOpen;
use App\Application\JobListings\UseCases\ListEmployerJobListings;
use App\Application\JobListings\UseCases\PublishJobListing;
use App\Application\JobListings\UseCases\StartRecruitingRound;
use App\Application\JobListings\UseCases\UpdateJobListing;
use App\Domain\JobApplications\Repositories\JobHiringFunnelRepository;
use App\Domain\JobListings\Entities\JobListing;
use App\Domain\JobListings\Enums\EmploymentType;
use App\Domain\JobListings\Enums\JobListingStatus;
use App\Domain\JobListings\Repositories\JobListingRounds;
use App\Domain\JobListings\ValueObjects\JobListingDeadline;
use App\Domain\JobListings\ValueObjects\ScreeningQuestionnaire;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Requests\Api\JobListings\SearchEmployerJobListingsRequest;
use App\Http\Requests\Api\JobListings\StoreJobListingRequest;
use App\Http\Requests\Api\JobListings\UpdateJobListingRequest;
use App\Http\Resources\EmployerJobListingResource;
use App\Http\Resources\EmployerJobListingSummaryResource;
use App\Support\ApiResponse;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class EmployerJobListingController extends Controller
{
    public function index(
        SearchEmployerJobListingsRequest $request,
        ListEmployerJobListings $listEmployerJobListings,
    ): JsonResponse {
        $result = $listEmployerJobListings->execute(new ListEmployerJobListingsData(
            employerId: RecruitingWorkspaceAccess::employerId($request),
            status: $request->enum('status', JobListingStatus::class),
            page: $request->integer('page', 1),
            perPage: $request->integer('perPage', 10),
            search: $request->validated('search'),
        ));

        return ApiResponse::success([
            'items' => EmployerJobListingSummaryResource::collection($result->page->items)->resolve($request),
            'pagination' => [
                'currentPage' => $result->page->currentPage,
                'perPage' => $result->page->perPage,
                'lastPage' => $result->page->lastPage,
                'total' => $result->page->total,
            ],
            'counts' => [
                'total' => $result->counts->total,
                'draft' => $result->counts->draft,
                'published' => $result->counts->published,
                'closed' => $result->counts->closed,
            ],
        ]);
    }

    public function show(Request $request, int $jobListing, GetEmployerJobListing $getEmployerJobListing): JsonResponse
    {
        $this->ensureEmployer($request);

        return $this->managedResponse(
            fn (): JobListing => $getEmployerJobListing->execute(
                $jobListing,
                RecruitingWorkspaceAccess::employerId($request),
            ),
            'Job listing retrieved.',
            $getEmployerJobListing->moderationStatus(...),
        );
    }

    public function store(StoreJobListingRequest $request, CreateJobListing $createJobListing): JsonResponse
    {
        $jobListing = $createJobListing->execute(
            employerId: RecruitingWorkspaceAccess::employerId($request),
            data: $this->dataFrom($request),
        );

        return ApiResponse::success(EmployerJobListingResource::make($jobListing), 'Job listing created.', 201);
    }

    public function update(
        UpdateJobListingRequest $request,
        int $jobListing,
        UpdateJobListing $updateJobListing,
        GetEmployerJobListing $getEmployerJobListing,
    ): JsonResponse {
        $submitForReview = $request->boolean('submitForReview');

        return $this->managedResponse(fn (): JobListing => $updateJobListing->execute(
            id: $jobListing,
            employerId: RecruitingWorkspaceAccess::employerId($request),
            data: $this->dataFrom($request),
            submitForReview: $submitForReview,
        ), $submitForReview ? 'Job listing submitted for review.' : 'Job listing updated.',
            $submitForReview ? $getEmployerJobListing->moderationStatus(...) : null);
    }

    public function publish(Request $request, int $jobListing, PublishJobListing $publishJobListing): JsonResponse
    {
        $this->ensureEmployer($request);

        return $this->managedResponse(
            fn (): JobListing => $publishJobListing->execute($jobListing, RecruitingWorkspaceAccess::employerId($request)),
            'Job listing published.',
        );
    }

    public function duplicate(Request $request, int $jobListing, DuplicateJobListing $duplicateJobListing): JsonResponse
    {
        $this->ensureEmployer($request);

        return $this->managedResponse(
            fn (): JobListing => $duplicateJobListing->execute($jobListing, RecruitingWorkspaceAccess::employerId($request)),
            'Job listing duplicated as a draft.',
            status: 201,
        );
    }

    public function close(Request $request, int $jobListing, CloseJobListing $closeJobListing): JsonResponse
    {
        $this->ensureEmployer($request);

        return $this->managedResponse(
            fn (): JobListing => $closeJobListing->execute($jobListing, RecruitingWorkspaceAccess::employerId($request)),
            'Job listing closed.',
        );
    }

    public function keepOpen(Request $request, int $jobListing, KeepJobListingOpen $keepOpen): JsonResponse
    {
        $this->ensureEmployer($request);

        return $this->managedResponse(
            fn (): JobListing => $keepOpen->execute($jobListing, RecruitingWorkspaceAccess::employerId($request)),
            'Job listing kept open.',
        );
    }

    public function rounds(Request $request, int $jobListing, GetEmployerJobListing $getListing, JobListingRounds $rounds, JobHiringFunnelRepository $reports): JsonResponse
    {
        $this->ensureEmployer($request);
        $employer = RecruitingWorkspaceAccess::employerId($request);
        try {
            $getListing->execute($jobListing, $employer);
        } catch (JobListingAccessDenied|JobListingNotFound) {
            abort(404);
        }

        $items = array_map(static function (array $round) use ($reports): array {
            $report = $reports->forListing($round['id'], null, null);

            return $round + ['reviewed' => $report->reviewed, 'shortlisted' => $report->shortlisted,
                'interviews' => $report->interviews, 'offers' => $report->offers];
        }, $rounds->history($employer, $jobListing));

        return ApiResponse::success(['items' => $items])->header('Cache-Control', 'private, no-store');
    }

    public function startRound(Request $request, int $jobListing, StartRecruitingRound $startRound): JsonResponse
    {
        $this->ensureEmployer($request);
        $deadline = $request->validate([
            'applicationDeadline' => ['required', 'date_format:Y-m-d', 'after_or_equal:'.JobListingDeadline::today(Date::now('UTC'))],
        ])['applicationDeadline'];
        try {
            $id = $startRound->execute($jobListing, RecruitingWorkspaceAccess::employerId($request), $deadline);
        } catch (JobListingAccessDenied|JobListingNotFound) {
            abort(404);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422);
        }

        return ApiResponse::success(['id' => $id]);
    }

    private function dataFrom(StoreJobListingRequest|UpdateJobListingRequest $request): JobListingData
    {
        return new JobListingData(
            title: $request->validated('title'),
            description: $request->validated('description'),
            location: $request->validated('location'),
            employmentType: EmploymentType::from($request->validated('employmentType')),
            category: $request->validated('category'),
            salaryMinimum: $request->integer('salaryMinimum'),
            salaryMaximum: $request->integer('salaryMaximum'),
            hiringTarget: $request->validated('hiringTarget') === null ? null : $request->integer('hiringTarget'),
            hasHiringTarget: array_key_exists('hiringTarget', $request->validated()),
            workMode: $request->validated('employmentType') === 'remote' ? 'remote' : $request->validated('workMode'),
            hasWorkMode: $request->validated('employmentType') === 'remote' || array_key_exists('workMode', $request->validated()),
            applicationDeadline: $request->validated('applicationDeadline'),
            hasApplicationDeadline: array_key_exists('applicationDeadline', $request->validated()),
            screeningQuestions: $request->has('screeningQuestions')
                ? new ScreeningQuestionnaire($request->validated('screeningQuestions'))->questions
                : null,
        );
    }

    /**
     * @param  callable(): JobListing  $action
     * @param  (callable(JobListing): (array<string, mixed>|null))|null  $moderation
     */
    private function managedResponse(callable $action, string $message, ?callable $moderation = null, int $status = 200): JsonResponse
    {
        try {
            $jobListing = $action();
        } catch (JobListingNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (JobListingAccessDenied $exception) {
            throw new AccessDeniedHttpException($exception->getMessage(), $exception);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422, [
                'status' => [$exception->getMessage()],
            ]);
        }

        return ApiResponse::success(new EmployerJobListingResource(
            $jobListing,
            $moderation === null ? null : $moderation($jobListing),
        ), $message, $status);
    }

    private function ensureEmployer(Request $request): void
    {
        if ($request->user()?->role !== 'employer') {
            throw new AccessDeniedHttpException('Only employers can manage job listings.');
        }
    }
}
