<?php

namespace App\Http\Controllers\Api;

use App\Domain\JobListings\Repositories\JobListingRepository;
use App\Infrastructure\Persistence\Eloquent\RecruitingWorkspaceRecords;
use App\Support\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

final class RecruitingCampaignEventController
{
    public function __invoke(Request $request, int $jobListing, JobListingRepository $listings, RecruitingWorkspaceRecords $records): JsonResponse
    {
        abort_if($listings->findPublishedById($jobListing) === null, 404);
        $data = $request->validate([
            'campaign' => ['required', 'string', 'regex:/\A[a-z0-9][a-z0-9_-]{0,64}\z/'],
            'visitKey' => ['required', 'uuid'],
            'event' => ['required', 'in:opened,started'],
        ]);
        $records->recordCampaignEvent($jobListing, $data['campaign'], $data['visitKey'], $data['event']);

        return ApiResponse::success();
    }
}
