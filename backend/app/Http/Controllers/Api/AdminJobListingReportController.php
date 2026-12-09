<?php

namespace App\Http\Controllers\Api;

use App\Application\Admin\UseCases\ManageJobListingReports;
use App\Application\JobListings\Exceptions\JobListingReportNotFound;
use App\Domain\JobListings\Enums\JobListingReviewAction;
use App\Http\Controllers\Controller;
use App\Http\Requests\Api\Admin\SearchJobListingReportsRequest;
use App\Http\Requests\Api\Admin\StoreJobListingReviewRequest;
use App\Support\ApiResponse;
use DomainException;
use Illuminate\Http\JsonResponse;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

final class AdminJobListingReportController extends Controller
{
    public function index(SearchJobListingReportsRequest $request, ManageJobListingReports $reports): JsonResponse
    {
        return ApiResponse::success($reports->search(
            $request->validated('status', 'pending'),
            $request->integer('page', 1),
            $request->integer('perPage', 10),
        ));
    }

    public function show(SearchJobListingReportsRequest $request, int $report, ManageJobListingReports $reports): JsonResponse
    {
        try {
            return ApiResponse::success($reports->show($report, $request->integer('historyPage', 1)));
        } catch (JobListingReportNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        }
    }

    public function storeDecision(StoreJobListingReviewRequest $request, int $report, ManageJobListingReports $reports): JsonResponse
    {
        try {
            $reports->review(
                $report,
                (int) $request->user()->getAuthIdentifier(),
                JobListingReviewAction::from($request->validated('action')),
                $request->validated('reason'),
                $request->validated('employerFeedback'),
                $request->has('revisionId') ? $request->integer('revisionId') : null,
            );
        } catch (JobListingReportNotFound $exception) {
            throw new NotFoundHttpException($exception->getMessage(), $exception);
        } catch (DomainException $exception) {
            return ApiResponse::error($exception->getMessage(), 409);
        }

        return ApiResponse::success(message: 'Review decision saved.');
    }
}
