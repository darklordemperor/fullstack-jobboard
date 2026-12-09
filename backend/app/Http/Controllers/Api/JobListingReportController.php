<?php

namespace App\Http\Controllers\Api;

use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Application\JobListings\UseCases\ReportJobListing;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\JobListings\StoreJobListingReportRequest;
use App\Support\ApiResponse;
use DomainException;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class JobListingReportController extends Controller
{
    public function __invoke(StoreJobListingReportRequest $request, int $jobListing, ReportJobListing $report): JsonResponse
    {
        try {
            $id = $report->execute(
                $jobListing,
                (int) $request->user()->getAuthIdentifier(),
                $request->validated('category'),
                $request->validated('details'),
            );
        } catch (JobListingNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 409);
        }

        return ApiResponse::success(['id' => $id], 'Report submitted.', 201);
    }
}
