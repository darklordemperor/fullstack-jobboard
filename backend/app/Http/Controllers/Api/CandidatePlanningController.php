<?php

namespace App\Http\Controllers\Api;

use App\Domain\JobApplications\Repositories\JobApplicationTimeline;
use App\Http\Requests\Api\JobListings\ManageSavedJobListingsRequest;
use App\Infrastructure\Persistence\Eloquent\CandidateProgress;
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

    public function goals(ManageSavedJobListingsRequest $request, CandidateProgress $progress): JsonResponse
    {
        $id = $request->user()->id;
        if ($request->isMethod('put')) {
            $data = $request->validate(['target' => 'required|integer|min:1|max:500', 'notify' => 'required|boolean']);
            DB::table('application_goals')->upsert([['user_id' => $id, ...$data]], ['user_id'], ['target', 'notify']);
        }
        $goal = DB::table('application_goals')->where('user_id', $id)->first();

        return ApiResponse::success(['target' => $goal?->target, 'notify' => (bool) ($goal?->notify ?? false), 'weeks' => $progress->weeks($id)])->header('Cache-Control', 'private, no-store');
    }

    public function extension(Request $request, string $offer, JobApplicationTimeline $timeline): JsonResponse
    {
        return DB::transaction(function () use ($request, $offer, $timeline) {
            $user = $request->user();
            $candidate = $user->role === 'jobseeker';
            abort_unless($candidate || $user->role === 'employer', 403);
            $app = DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
                ->join('job_offers as o', 'o.job_application_id', '=', 'a.id')->where('o.offer_key', $offer)
                ->where($candidate ? 'a.applicant_id' : 'j.employer_id', $user->id)->select('a.id')->lockForUpdate()->first();
            abort_unless($app, 404);
            $query = DB::table('job_offers')->where('offer_key', $offer);
            $row = $query->lockForUpdate()->first();
            $now = CarbonImmutable::now('UTC');
            abort_unless($row->status === 'pending' && $row->expires_at && CarbonImmutable::parse($row->expires_at, 'UTC')->gt($now), 409);
            if ($request->isMethod('post')) {
                if ($candidate) {
                    abort_if($row->extension_status, 409);
                    $days = $request->validate(['days' => 'required|integer|between:1,14'])['days'];
                    $until = CarbonImmutable::parse($row->expires_at, 'UTC')->addDays((int) $days);
                    $changes = ['extension_status' => 'requested', 'requested_until' => $until->format('Y-m-d H:i:s.u')];
                } else {
                    abort_unless($row->extension_status === 'requested', 409);
                    $status = $request->validate(['decision' => 'required|in:approved,rejected'])['decision'];
                    $changes = ['extension_status' => $status];
                    $until = CarbonImmutable::parse($row->requested_until, 'UTC');
                    if ($status === 'approved') {
                        $changes += ['expires_at' => $row->requested_until];
                    }
                }
                $query->update($changes);
                $timeline->record($app->id, 'offer_extension_'.$changes['extension_status'], $now, $until);
                $row = (object) $changes;
                $row->requested_until = $until->format('Y-m-d H:i:s.u');
            }

            return ApiResponse::success(['status' => $row->extension_status, 'until' => $row->requested_until ? CarbonImmutable::parse($row->requested_until, 'UTC')->toISOString() : null])->header('Cache-Control', 'private, no-store');
        }, 3);
    }
}
