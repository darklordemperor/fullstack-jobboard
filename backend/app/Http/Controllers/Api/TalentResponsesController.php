<?php

namespace App\Http\Controllers\Api;

use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Models\JobListing;
use App\Support\ApiResponse;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class TalentResponsesController
{
    private function scope(Request $request)
    {
        $employer = $request->is('api/v1/employer/*');
        abort_unless($request->user()->role === ($employer ? 'employer' : 'jobseeker'), 403);

        return DB::table('talent_invitations as i')->join('talent_memberships as m', 'm.id', '=', 'i.membership_id')
            ->where($employer ? 'm.owner_id' : 'm.candidate_id', $employer ? RecruitingWorkspaceAccess::employerId($request) : $request->user()->id)
            ->where('m.expires_at', '>', now('UTC'));
    }

    public function index(Request $request): JsonResponse
    {
        $rows = $this->scope($request)->join('job_listings as j', 'j.id', '=', 'i.listing_id')
            ->join('users as u', 'u.id', '=', $request->is('api/v1/employer/*') ? 'm.candidate_id' : 'm.owner_id')
            ->leftJoin('job_applications as a', fn ($q) => $q->on('a.job_listing_id', '=', 'i.listing_id')->on('a.applicant_id', '=', 'm.candidate_id')->on('a.created_at', '>=', 'i.invited_at'))
            ->orderByDesc('i.invited_at')->get(['i.membership_id as member', 'i.listing_id as listing', 'i.status', 'i.invited_at', 'm.expires_at', 'u.name', 'j.title', 'a.id as application']);
        $open = JobListing::query()->acceptingApplications()->whereIn('id', $rows->pluck('listing'))->pluck('id')->flip();
        $items = $rows->map(function ($r) use ($open) {
            $sent = $r->invited_at ? CarbonImmutable::parse($r->invited_at, 'UTC') : null;
            $expires = $sent?->addDays(14)->min(CarbonImmutable::parse($r->expires_at, 'UTC'));
            if ($r->status === 'pending' && (! $open->has($r->listing) || ! $expires?->isFuture())) {
                $r->status = 'expired';
            }

            return ['invitedAt' => $sent?->toISOString(), 'expiresAt' => $expires?->toISOString(), 'member' => $r->member, 'listing' => $r->listing, 'name' => $r->name, 'title' => $r->title, 'status' => $r->status, 'applied' => $r->application !== null];
        });

        return ApiResponse::success(['items' => $items])->header('Cache-Control', 'private, no-store');
    }

    public function decide(Request $request, int $member, int $listing): JsonResponse
    {
        $allowed = $request->is('api/v1/employer/*') ? 'cancelled' : 'accepted,declined';
        $status = $request->validate(['status' => 'required|in:'.$allowed])['status'];

        return DB::transaction(function () use ($request, $member, $listing, $status) {
            $row = $this->scope($request)->where('membership_id', $member)->where('listing_id', $listing)->lockForUpdate()->first(['i.status', 'i.invited_at']);
            abort_unless($row, 404);
            abort_unless($row->status === 'pending' && CarbonImmutable::parse($row->invited_at, 'UTC')->addDays(14)->isFuture() && JobListing::query()->acceptingApplications()->whereKey($listing)->exists(), 409);
            DB::table('talent_invitations')->where(['membership_id' => $member, 'listing_id' => $listing])->update(['status' => $status, 'responded_at' => now('UTC')]);

            return ApiResponse::success(['status' => $status]);
        }, 3);
    }
}
