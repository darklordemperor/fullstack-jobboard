<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\Exceptions\SavedResumeNotFound;
use App\Application\JobApplications\UseCases\ManageSavedResumes;
use App\Domain\Auth\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\JobApplications\StoreSavedResumeRequest;
use App\Http\Resources\ResumeHttpFile;
use App\Http\Resources\SavedResumeResource;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class SavedResumeController extends Controller
{
    public function index(Request $request, ManageSavedResumes $resumes): JsonResponse
    {
        return ApiResponse::success([
            'items' => SavedResumeResource::collection($resumes->list($this->applicantId($request)))->resolve($request),
        ])->header('Cache-Control', 'private, no-store');
    }

    public function store(StoreSavedResumeRequest $request, ManageSavedResumes $resumes): JsonResponse
    {
        return ApiResponse::success(SavedResumeResource::make($resumes->upload(
            $this->applicantId($request),
            ResumeHttpFile::upload($request->file('resume')),
        )), 'Resume saved.', 201)->header('Cache-Control', 'private, no-store');
    }

    public function download(Request $request, int $resume, ManageSavedResumes $resumes): Response
    {
        try {
            return ResumeHttpFile::download($resumes->read($this->applicantId($request), $resume));
        } catch (SavedResumeNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        }
    }

    public function destroy(Request $request, int $resume, ManageSavedResumes $resumes): JsonResponse
    {
        try {
            $resumes->delete($this->applicantId($request), $resume);
        } catch (SavedResumeNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        }

        return ApiResponse::success(message: 'Resume removed.');
    }

    private function applicantId(Request $request): int
    {
        if ($request->user()?->role !== UserRole::Jobseeker->value) {
            throw new AccessDeniedHttpException('Only candidates can manage saved resumes.');
        }

        return (int) $request->user()->getAuthIdentifier();
    }
}
