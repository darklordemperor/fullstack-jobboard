<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\Exceptions\JobApplicationDraftConflict;
use App\Application\JobApplications\UseCases\ManageJobApplicationDraft;
use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Domain\Auth\Enums\UserRole;
use App\Domain\JobListings\Exceptions\ScreeningQuestionsChanged;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\JobApplications\StoreJobApplicationDraftRequest;
use App\Http\Resources\JobApplicationDraftResource;
use App\Http\Resources\ResumeHttpFile;
use App\Support\ApiResponse;
use DomainException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class JobApplicationDraftController extends Controller
{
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

    private function draftOwner(Request $request): int
    {
        if ($request->user()?->role !== UserRole::Jobseeker->value) {
            throw new AccessDeniedHttpException('Only candidates can manage application drafts.');
        }

        return (int) $request->user()->getAuthIdentifier();
    }
}
