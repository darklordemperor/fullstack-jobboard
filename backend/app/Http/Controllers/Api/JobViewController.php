<?php

namespace App\Http\Controllers\Api;

use App\Infrastructure\Persistence\Eloquent\ActivityCounters;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class JobViewController
{
    /** Signed-in jobseekers are counted by their view history, and other roles are not an audience. */
    public function __invoke(Request $request, int $jobListing, ActivityCounters $counters): JsonResponse
    {
        abort_if($request->user('sanctum') === null && ! $counters->guestViewed($jobListing), 404);

        return ApiResponse::success();
    }
}
