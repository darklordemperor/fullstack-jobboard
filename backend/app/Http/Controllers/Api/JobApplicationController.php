<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\DTOs\ListEmployerJobApplicationsData;
use App\Application\JobApplications\DTOs\ListJobseekerApplicationsData;
use App\Application\JobApplications\DTOs\SubmitJobApplicationData;
use App\Application\JobApplications\Exceptions\JobApplicationAccessDenied;
use App\Application\JobApplications\Exceptions\JobApplicationDraftConflict;
use App\Application\JobApplications\Exceptions\JobApplicationNotFound;
use App\Application\JobApplications\Exceptions\JobApplicationResumeNotFound;
use App\Application\JobApplications\Exceptions\SavedResumeNotFound;
use App\Application\JobApplications\UseCases\GetJobApplicationDetail;
use App\Application\JobApplications\UseCases\GetJobApplicationResume;
use App\Application\JobApplications\UseCases\GetJobHiringFunnel;
use App\Application\JobApplications\UseCases\ListEmployerJobApplications;
use App\Application\JobApplications\UseCases\ListJobOffers;
use App\Application\JobApplications\UseCases\ListJobseekerApplications;
use App\Application\JobApplications\UseCases\ManageJobApplicationDraft;
use App\Application\JobApplications\UseCases\RespondToJobOffer;
use App\Application\JobApplications\UseCases\RevokeJobOffer;
use App\Application\JobApplications\UseCases\SendJobOffer;
use App\Application\JobApplications\UseCases\SubmitJobApplication;
use App\Application\JobApplications\UseCases\UpdateJobApplicationStatus;
use App\Application\JobApplications\UseCases\WithdrawJobApplication;
use App\Application\JobListings\Exceptions\JobListingAccessDenied;
use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobApplications\Entities\JobApplication;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobApplications\Repositories\CandidateComparison;
use App\Domain\JobApplications\ValueObjects\JobApplicationTimelineEvent;
use App\Domain\JobListings\Exceptions\ScreeningQuestionsChanged;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Requests\Api\JobApplications\GetJobHiringFunnelRequest;
use App\Http\Requests\Api\JobApplications\RespondToJobOfferRequest;
use App\Http\Requests\Api\JobApplications\SearchEmployerJobApplicationsRequest;
use App\Http\Requests\Api\JobApplications\SearchJobseekerApplicationsRequest;
use App\Http\Requests\Api\JobApplications\SendJobOfferRequest;
use App\Http\Requests\Api\JobApplications\StoreJobApplicationDraftRequest;
use App\Http\Requests\Api\JobApplications\StoreJobApplicationRequest;
use App\Http\Requests\Api\JobApplications\UpdateJobApplicationStatusRequest;
use App\Http\Resources\JobApplicationDraftResource;
use App\Http\Resources\JobApplicationResource;
use App\Http\Resources\JobOfferResource;
use App\Http\Resources\ResumeHttpFile;
use App\Support\ApiResponse;
use Closure;
use DateTimeImmutable;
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

    public function showDraft(Request $request, int $jobListing, ManageJobApplicationDraft $drafts): JsonResponse
    {
        $draft = $drafts->find($jobListing, $this->draftOwner($request));

        return ApiResponse::success($draft === null ? null : JobApplicationDraftResource::make($draft))
            ->header('Cache-Control', 'private, no-store');
    }

    public function storeDraft(StoreJobApplicationDraftRequest $request, int $jobListing, ManageJobApplicationDraft $drafts): JsonResponse
    {
        try {
            $draft = $drafts->save(
                $jobListing,
                $this->draftOwner($request),
                $request->validated('coverLetter') ?? '',
                ResumeHttpFile::upload($request->file('resume')),
                $request->boolean('removeResume'),
                $request->has('savedResumeId') ? $request->integer('savedResumeId') : null,
                $request->careerProfile(),
                $request->screening(),
                $request->validated('expectedRevision'),
            );
        } catch (JobListingNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (ScreeningQuestionsChanged $exception) {
            return ApiResponse::error($exception->getMessage(), 422, ['screeningVersion' => [$exception->getMessage()]]);
        } catch (JobApplicationDraftConflict $exception) {
            return ApiResponse::error($exception->getMessage(), 409, ['expectedRevision' => [$exception->getMessage()]]);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422);
        }

        return ApiResponse::success(JobApplicationDraftResource::make($draft), 'Application draft saved.')
            ->header('Cache-Control', 'private, no-store');
    }

    public function destroyDraft(Request $request, int $jobListing, ManageJobApplicationDraft $drafts): JsonResponse
    {
        $validated = $request->validate(['expectedRevision' => StoreJobApplicationDraftRequest::REVISION_RULES]);

        try {
            $drafts->discard($jobListing, $this->draftOwner($request), $validated['expectedRevision'] ?? null);
        } catch (JobApplicationDraftConflict $exception) {
            return ApiResponse::error($exception->getMessage(), 409, ['expectedRevision' => [$exception->getMessage()]]);
        }

        return ApiResponse::success(message: 'Application draft discarded.');
    }

    public function hiringFunnel(GetJobHiringFunnelRequest $request, int $jobListing, GetJobHiringFunnel $report): JsonResponse
    {
        try {
            return ApiResponse::success($report->execute(
                $jobListing,
                RecruitingWorkspaceAccess::employerId($request),
                $request->validated('from'),
                $request->validated('to'),
            ))->header('Cache-Control', 'private, no-store');
        } catch (JobListingNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (JobListingAccessDenied $exception) {
            throw new AccessDeniedHttpException($exception->getMessage(), $exception);
        }
    }

    public function workspaceHiringFunnel(GetJobHiringFunnelRequest $request, GetJobHiringFunnel $report): JsonResponse
    {
        return ApiResponse::success($report->workspace(
            RecruitingWorkspaceAccess::employerId($request),
            $request->validated('from'),
            $request->validated('to'),
        ))->header('Cache-Control', 'private, no-store');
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

    public function sendOffer(SendJobOfferRequest $request, int $jobApplication, SendJobOffer $sendOffer): JsonResponse
    {
        abort_unless((int) $request->user()->id === RecruitingWorkspaceAccess::employerId($request), 403, 'Submit the offer to the workspace owner for review.');
        $expiresAt = $request->validated('expiresAt');

        return $this->offerResponse(
            fn () => $sendOffer->execute(
                $jobApplication,
                RecruitingWorkspaceAccess::employerId($request),
                $request->validated('terms'),
                $expiresAt === null ? null : new DateTimeImmutable($expiresAt),
            ),
            'Job offer sent.',
            201,
        );
    }

    public function revokeOffer(Request $request, int $jobApplication, string $offer, RevokeJobOffer $revokeOffer): JsonResponse
    {
        if ($request->user()?->role !== UserRole::Employer->value) {
            throw new AccessDeniedHttpException('Only employers can withdraw job offers.');
        }

        return $this->offerResponse(
            fn () => $revokeOffer->execute($jobApplication, RecruitingWorkspaceAccess::employerId($request), $offer),
            'Job offer withdrawn.',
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

    public function offerHistory(Request $request, int $jobApplication, ListJobOffers $listJobOffers): JsonResponse
    {
        $request->validate(['page' => ['sometimes', 'integer', 'min:1'], 'perPage' => ['sometimes', 'integer', 'min:1', 'max:50']]);

        try {
            $result = $listJobOffers->execute(
                $jobApplication,
                RecruitingWorkspaceAccess::employerId($request),
                UserRole::from($request->user()->role),
                $request->integer('page', 1),
                $request->integer('perPage', 10),
            );
        } catch (JobApplicationNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (JobApplicationAccessDenied $exception) {
            throw new AccessDeniedHttpException($exception->getMessage(), $exception);
        }

        return ApiResponse::success([
            'items' => JobOfferResource::collection($result->items)->resolve($request),
            'pagination' => [
                'currentPage' => $result->currentPage,
                'perPage' => $result->perPage,
                'lastPage' => $result->lastPage,
                'total' => $result->total,
            ],
        ]);
    }

    public function respondToOffer(RespondToJobOfferRequest $request, int $jobApplication, string $offer, RespondToJobOffer $respondToOffer): JsonResponse
    {
        return $this->offerResponse(
            fn () => $respondToOffer->execute(
                $jobApplication,
                (int) $request->user()->getAuthIdentifier(),
                $offer,
                $request->validated('decision') === 'accept',
            ),
            'Job offer response saved.',
        );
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

    /** @param Closure(): JobApplication $action */
    private function offerResponse(Closure $action, string $message, int $httpStatus = 200): JsonResponse
    {
        try {
            $application = $action();
        } catch (JobApplicationNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (JobApplicationAccessDenied $exception) {
            throw new AccessDeniedHttpException($exception->getMessage(), $exception);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 422, ['offer' => [$exception->getMessage()]]);
        }

        return ApiResponse::success(JobApplicationResource::make($application), $message, $httpStatus);
    }

    private function draftOwner(Request $request): int
    {
        if ($request->user()?->role !== UserRole::Jobseeker->value) {
            throw new AccessDeniedHttpException('Only candidates can manage application drafts.');
        }

        return (int) $request->user()->getAuthIdentifier();
    }
}
