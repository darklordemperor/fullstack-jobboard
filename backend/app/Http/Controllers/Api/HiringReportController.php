<?php

namespace App\Http\Controllers\Api;

use App\Application\JobApplications\UseCases\GetJobHiringFunnel;
use App\Application\JobListings\Exceptions\JobListingAccessDenied;
use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Http\Controllers\Controller;
use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Requests\Api\JobApplications\GetJobHiringFunnelRequest;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

class HiringReportController extends Controller
{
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
}
