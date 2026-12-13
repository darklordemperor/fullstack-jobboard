<?php

namespace App\Http\Controllers\Api;

use App\Domain\JobListings\Repositories\JobListingRepository;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class RecruitingCampaignEventController
{
    public function __invoke(Request $request, int $jobListing, JobListingRepository $listings): JsonResponse
    {
        abort_if($listings->findPublishedById($jobListing) === null, 404);
        $data = $request->validate([
            'campaign' => ['required', 'string', 'regex:/\A[a-z0-9][a-z0-9_-]{0,64}\z/'],
            'visitKey' => ['required', 'uuid'],
            'event' => ['required', 'in:opened,started'],
        ]);
        DB::table('recruiting_campaign_events')->insertOrIgnore([
            'job_listing_id' => $jobListing, 'campaign' => $data['campaign'], 'visit_key' => $data['visitKey'],
            'event' => $data['event'], 'occurred_at' => now(),
        ]);

        return ApiResponse::success();
    }
}
