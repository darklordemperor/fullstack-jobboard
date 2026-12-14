<?php

namespace App\Http\Controllers\Api;

use App\Domain\JobApplications\Repositories\JobApplicationTimeline;
use App\Http\Requests\Api\JobListings\ManageSavedJobListingsRequest;
use App\Support\ApiResponse;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class CandidatePlanningController
{
    public function offers(ManageSavedJobListingsRequest $request): JsonResponse
    {
        $offers = DB::table('job_offers as o')->join('job_applications as a', 'a.id', '=', 'o.job_application_id')
            ->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')->join('users as u', 'u.id', '=', 'j.employer_id')
            ->where('a.applicant_id', $request->user()->id)->where('o.status', 'pending')
            ->where(fn ($q) => $q->whereNull('o.expires_at')->orWhere('o.expires_at', '>', now('UTC')))
            ->orderBy('o.expires_at')->get(['a.id', 'j.title', 'u.name as company', 'o.terms', 'j.work_mode as mode', 'j.location', 'j.salary_minimum as minimum', 'j.salary_maximum as maximum', 'j.currency', 'o.expires_at as deadline']);
        foreach ($offers as $offer) {
            if ($offer->deadline) {
                $offer->deadline = CarbonImmutable::parse($offer->deadline, 'UTC')->toISOString();
            }
        }

        return ApiResponse::success(['items' => $offers])->header('Cache-Control', 'private, no-store');
    }
}
