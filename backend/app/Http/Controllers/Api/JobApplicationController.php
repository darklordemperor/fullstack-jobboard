<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\DTOs\ListEmployerJobApplicationsData;
use App\Application\JobApplications\DTOs\ListJobseekerApplicationsData;
use App\Application\JobApplications\DTOs\SubmitJobApplicationData;
use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Application\JobApplications\Exceptions\JobApplicationResumeNotFound;
use App\Application\JobApplications\Exceptions\SavedResumeNotFound;
use App\Application\JobApplications\UseCases\GetJobApplicationDetail;
use App\Application\JobApplications\UseCases\GetJobApplicationResume;
use App\Application\JobApplications\UseCases\ListEmployerJobApplications;
use App\Application\JobApplications\UseCases\ListJobseekerApplications;
use App\Application\JobApplications\UseCases\SubmitJobApplication;
use App\Application\JobApplications\UseCases\UpdateJobApplicationStatus;
use App\Application\JobApplications\UseCases\WithdrawJobApplication;
use App\Application\JobListings\Exceptions\JobListingAccessDenied;
use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobApplications\Repositories\CandidateComparison;
use App\Domain\JobApplications\ValueObjects\JobApplicationTimelineEvent;
use App\Domain\JobListings\Exceptions\ScreeningQuestionsChanged;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Requests\Api\JobApplications\SearchEmployerJobApplicationsRequest;
use App\Http\Requests\Api\JobApplications\SearchJobseekerApplicationsRequest;
use App\Http\Requests\Api\JobApplications\StoreJobApplicationRequest;
use App\Http\Requests\Api\JobApplications\UpdateJobApplicationStatusRequest;
use App\Http\Resources\JobApplicationResource;
use App\Http\Resources\ResumeHttpFile;
use App\Support\ApiResponse;
use DateTimeZone;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class JobApplicationController extends Controller
{
    public function compare(Request $request, int $jobListing, CandidateComparison $comparison): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $data = $request->validate(['ids' => ['required', 'array', 'list', 'min:2', 'max:3'], 'ids.*' => ['required', 'integer', 'distinct', 'min:1']]);
        try {
            return ApiResponse::success($comparison->forListing(RecruitingWorkspaceAccess::employerId($request), $jobListing, $data['ids']))->header('Cache-Control', 'private, no-store');
        } catch (JobApplicationNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        }
    }

    public function store(
        StoreJobApplicationRequest $request,
        int $jobListing,
        SubmitJobApplication $submitJobApplication,
    ): JsonResponse {
        try {
            $application = $submitJobApplication->execute(new SubmitJobApplicationData(
                jobListingId: $jobListing,
                applicantId: (int) $request->user()->getAuthIdentifier(),
                coverLetter: $request->validated('coverLetter'),
                resume: ResumeHttpFile::upload($request->file('resume')),
                draftResumeRevision: $request->validated('draftResumeRevision'),
                savedResumeId: $request->has('savedResumeId') ? $request->integer('savedResumeId') : null,
                careerProfile: $request->careerProfile(),
                screening: $request->screening(),
                source: $request->validated('source'),
            ));
        } catch (JobListingNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (SavedResumeNotFound $exception) {
            return ApiResponse::error($exception->getMessage(), 422, ['savedResumeId' => [$exception->getMessage()]]);
        } catch (ScreeningQuestionsChanged $exception) {
            return ApiResponse::error($exception->getMessage(), 422, ['screeningVersion' => [$exception->getMessage()]]);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422, [
                'jobListing' => [$exception->getMessage()],
            ]);
        }

        return ApiResponse::success(
            JobApplicationResource::make($application),
            'Application submitted.',
            201,
        );
    }

    public function index(
        SearchEmployerJobApplicationsRequest $request,
        int $jobListing,
        ListEmployerJobApplications $listEmployerJobApplications,
    ): JsonResponse {
        try {
            $result = $listEmployerJobApplications->execute(new ListEmployerJobApplicationsData(
                employerId: RecruitingWorkspaceAccess::employerId($request),
                jobListingId: $jobListing,
                status: $request->enum('status', JobApplicationStatus::class),
                page: $request->integer('page', 1),
                perPage: $request->integer('perPage', 10),
                search: $request->validated('search'),
                assignedRecruiterId: $request->boolean('assignedToMe') ? (int) $request->user()->id : null,
            ));
        } catch (JobListingNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (JobListingAccessDenied $exception) {
            throw new AccessDeniedHttpException($exception->getMessage(), $exception);
        }

        return ApiResponse::success([
            'items' => JobApplicationResource::collection($result->page->items)->resolve($request),
            'pagination' => [
                'currentPage' => $result->page->currentPage,
                'perPage' => $result->page->perPage,
                'lastPage' => $result->page->lastPage,
                'total' => $result->page->total,
            ],
            'counts' => [
                'total' => $result->counts->total,
                'submitted' => $result->counts->submitted,
                'reviewing' => $result->counts->reviewing,
                'shortlisted' => $result->counts->shortlisted,
                'rejected' => $result->counts->rejected,
                'hired' => $result->counts->hired,
                'withdrawn' => $result->counts->withdrawn,
            ],
        ]);
    }

    public function jobseekerIndex(
        SearchJobseekerApplicationsRequest $request,
        ListJobseekerApplications $listJobseekerApplications,
    ): JsonResponse {
        $result = $listJobseekerApplications->execute(new ListJobseekerApplicationsData(
            applicantId: (int) $request->user()->getAuthIdentifier(),
            status: $request->enum('status', JobApplicationStatus::class),
            page: $request->integer('page', 1),
            perPage: $request->integer('perPage', 10),
            jobListingId: $request->integer('jobListingId') ?: null,
            search: $request->validated('search'),
        ));

        return ApiResponse::success([
            'items' => JobApplicationResource::collection($result->page->items)->resolve($request),
            'pagination' => [
                'currentPage' => $result->page->currentPage,
                'perPage' => $result->page->perPage,
                'lastPage' => $result->page->lastPage,
                'total' => $result->page->total,
            ],
            'counts' => [
                'total' => $result->counts->total,
                'submitted' => $result->counts->submitted,
                'reviewing' => $result->counts->reviewing,
                'shortlisted' => $result->counts->shortlisted,
                'rejected' => $result->counts->rejected,
                'hired' => $result->counts->hired,
                'withdrawn' => $result->counts->withdrawn,
            ],
        ]);
    }

    public function updateStatus(
        UpdateJobApplicationStatusRequest $request,
        int $jobApplication,
        UpdateJobApplicationStatus $updateJobApplicationStatus,
    ): JsonResponse {
        try {
            $application = $updateJobApplicationStatus->execute(
                applicationId: $jobApplication,
                employerId: RecruitingWorkspaceAccess::employerId($request),
                status: $request->enum('status', JobApplicationStatus::class),
            );
        } catch (JobApplicationNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (JobApplicationAccessDenied $exception) {
            throw new AccessDeniedHttpException($exception->getMessage(), $exception);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422, [
                'status' => [$exception->getMessage()],
            ]);
        }

        return ApiResponse::success(
            JobApplicationResource::make($application),
            'Application status updated.',
        );
    }

    public function withdraw(
        Request $request,
        int $jobApplication,
        WithdrawJobApplication $withdrawJobApplication,
    ): JsonResponse {
        if ($request->user()?->role !== 'jobseeker') {
            throw new AccessDeniedHttpException('Only jobseekers can withdraw applications.');
        }

        try {
            $application = $withdrawJobApplication->execute(
                applicationId: $jobApplication,
                applicantId: (int) $request->user()->getAuthIdentifier(),
            );
        } catch (JobApplicationNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (JobApplicationAccessDenied $exception) {
            throw new AccessDeniedHttpException($exception->getMessage(), $exception);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422, [
                'status' => [$exception->getMessage()],
            ]);
        }

        return ApiResponse::success(
            JobApplicationResource::make($application),
            'Application withdrawn.',
        );
    }

    public function show(Request $request, int $jobApplication, GetJobApplicationDetail $getDetail): JsonResponse
    {
        $request->validate(['group' => 'sometimes|in:application,interview,offer,message,onboarding', 'page' => ['sometimes', 'integer', 'min:1']]);

        try {
            $detail = $getDetail->execute($jobApplication, RecruitingWorkspaceAccess::employerId($request), UserRole::from($request->user()->role), $request->integer('page', 1), $request->query('group'));
        } catch (JobApplicationNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (JobApplicationAccessDenied $exception) {
            throw new AccessDeniedHttpException($exception->getMessage(), $exception);
        }

        $page = $detail['timeline'];
        $utc = new DateTimeZone('UTC');

        return ApiResponse::success([
            'application' => JobApplicationResource::make($detail['application'])->resolve($request),
            'nextAction' => [
                'type' => $detail['action']->value,
                'actor' => $detail['action']->actor(),
                'relatedAt' => $detail['relatedAt']?->setTimezone($utc)->format('Y-m-d\TH:i:s.u\Z'),
            ],
            'timeline' => [
                'items' => array_map(static fn (JobApplicationTimelineEvent $event): array => [
                    'key' => $event->key,
                    'type' => $event->type,
                    'occurredAt' => $event->occurredAt->setTimezone($utc)->format('Y-m-d\TH:i:s.u\Z'),
                    'relatedAt' => $event->relatedAt?->setTimezone($utc)->format('Y-m-d\TH:i:s.u\Z'),
                ], $page->items),
                'pagination' => ['currentPage' => $page->currentPage, 'perPage' => $page->perPage, 'lastPage' => $page->lastPage, 'total' => $page->total],
            ],
        ])->header('Cache-Control', 'private, no-store');
    }

    public function resume(
        Request $request,
        int $jobApplication,
        GetJobApplicationResume $getJobApplicationResume,
    ): Response {
        try {
            $resume = $getJobApplicationResume->execute(
                applicationId: $jobApplication,
                requesterId: RecruitingWorkspaceAccess::employerId($request),
                requesterRole: (string) $request->user()->role,
            );
        } catch (JobApplicationNotFound|JobApplicationResumeNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (JobApplicationAccessDenied $exception) {
            throw new AccessDeniedHttpException($exception->getMessage(), $exception);
        }

        return ResumeHttpFile::download($resume);
    }
}
