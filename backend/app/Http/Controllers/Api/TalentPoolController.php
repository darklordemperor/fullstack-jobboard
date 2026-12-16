<?php

namespace App\Http\Controllers\Api;

use App\Http\Middleware\RecruitingWorkspaceAccess;
use App\Http\Requests\Api\JobListings\ManageSavedJobListingsRequest;
use App\Infrastructure\Persistence\Eloquent\TalentConsents;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\TalentInvitation;
use App\Support\ApiResponse;
use Carbon\CarbonImmutable;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

final class TalentPoolController
{
    public function memberships(ManageSavedJobListingsRequest $request, TalentConsents $consents): JsonResponse
    {
        return ApiResponse::success(['items' => $consents->active($request->user()->id)])->header('Cache-Control', 'private, no-store');
    }

    public function manage(ManageSavedJobListingsRequest $request, int $member): JsonResponse
    {
        return DB::transaction(function () use ($request, $member) {
            $row = DB::table('talent_memberships')->where('candidate_id', $request->user()->id)->where('id', $member)->where('expires_at', '>', now('UTC'));
            abort_unless((clone $row)->lockForUpdate()->first(), 404);
            if ($request->isMethod('put')) {
                $row->update(['consented_at' => now('UTC'), 'expires_at' => now('UTC')->addDays(90)]);
            } else {
                $row->delete();
            }

            return ApiResponse::success(['id' => $member]);
        });
    }

    public function consent(ManageSavedJobListingsRequest $request, int $jobApplication): JsonResponse
    {
        return DB::transaction(function () use ($request, $jobApplication) {
            $candidate = $request->user()->id;
            $owner = DB::table('job_applications as a')->join('job_listings as j', 'j.id', '=', 'a.job_listing_id')
                ->where('a.id', $jobApplication)->where('a.applicant_id', $candidate)->lockForUpdate()->value('j.employer_id');
            abort_unless($owner, 404);
            $pair = ['candidate_id' => $candidate, 'owner_id' => $owner];
            $members = DB::table('talent_memberships')->where($pair);
            if ($request->isMethod('delete')) {
                $members->delete();
            }
            if ($request->isMethod('post')) {
                (clone $members)->where('expires_at', '<=', now('UTC'))->delete();
                DB::table('talent_memberships')->insertOrIgnore($pair + ['application_id' => $jobApplication, 'consented_at' => now('UTC'), 'expires_at' => now('UTC')->addDays(90)]);
            }
            $expiry = $members->where('expires_at', '>', now('UTC'))->value('expires_at');

            return ApiResponse::success(['expires' => $expiry ? CarbonImmutable::parse($expiry, 'UTC')->toISOString() : null])->header('Cache-Control', 'private, no-store');
        });
    }

    public function index(Request $request): JsonResponse
    {
        return DB::transaction(fn () => $this->pool($request));
    }

    private function pool(Request $request): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $owner = RecruitingWorkspaceAccess::employerId($request);
        $filters = $request->validate(['search' => 'nullable|string|max:100', 'skill' => 'nullable|string|max:80', 'experience' => 'nullable|string|max:100', 'page' => 'integer|min:1']);
        $query = DB::table('talent_memberships as m')->when(! empty($filters['experience']) || ! empty($filters['skill']), fn ($q) => $q->join('job_applications as a', 'a.id', '=', 'm.application_id'))->when(DB::getDriverName() !== 'pgsql' && empty($filters['skill']) && empty($filters['experience']), fn ($q) => $q->forceIndex('pool_page_idx'))->join('users as u', 'u.id', '=', 'm.candidate_id')
            ->where('m.owner_id', $owner)->where('m.expires_at', '>', now('UTC'))->whereNull('u.suspended_at')->whereNull('u.closed_at');
        if (! empty($filters['search'])) {
            $term = '%'.$filters['search'].'%';
            $query->where(fn ($q) => $q->whereLike('u.name', $term)->orWhereLike('m.tags', $term));
        }
        foreach (['skill' => 'skills', 'experience' => 'experience'] as $filter => $key) {
            if (! empty($filters[$filter])) {
                $query->whereLike('a.career_profile->'.$key, '%'.$filters[$filter].'%');
            }
        }
        $total = null;
        if (empty($filters['search']) && empty($filters['experience']) && empty($filters['skill'])) {
            $inactive = DB::table('users')->select('id')->whereNotNull('suspended_at')->unionAll(DB::table('users')->select('id')->whereNotNull('closed_at'));
            $members = DB::table('talent_memberships')->when(DB::getDriverName() !== 'pgsql', fn ($q) => $q->forceIndex('pool_page_idx'))->where('owner_id', $owner)->where('expires_at', '>', now('UTC'));
            $hidden = DB::query()->fromSub($inactive, 'inactive')->select('id');
            if ((clone $hidden)->exists()) {
                $members->whereNotIn('candidate_id', $hidden);
            }
            $total = $members->count();
        }
        $results = $query->orderByDesc('m.id')->paginate(20, ['m.id', 'm.tags', 'm.notes', 'u.name', DB::raw('(select career_profile from job_applications where id=m.application_id) as career_profile'), 'm.expires_at'], total: $total);
        $items = $results->getCollection()->map(function ($r) {
            $profile = json_decode($r->career_profile ?? '{}', true);

            return ['id' => $r->id, 'name' => $r->name, 'tags' => $r->tags ?? '', 'notes' => $r->notes ?? '', 'skills' => $profile['skills'] ?? [], 'experience' => $profile['experience'] ?? '', 'expires' => CarbonImmutable::parse($r->expires_at, 'UTC')->toISOString()];
        });
        $jobs = JobListing::query()->acceptingApplications()->where('employer_id', $owner)->orderByDesc('id')->get(['id', 'title']);

        return ApiResponse::success(['items' => $items, 'jobs' => $jobs, 'lastPage' => $results->lastPage()])->header('Cache-Control', 'private, no-store');
    }

    public function update(Request $request, int $member): JsonResponse
    {
        abort_unless($request->user()->role === 'employer', 403);
        $owner = RecruitingWorkspaceAccess::employerId($request);

        return DB::transaction(function () use ($member, $request, $owner) {
            $query = DB::table('talent_memberships')->where('owner_id', $owner)->where('id', $member)->where('expires_at', '>', now('UTC'));
            $row = (clone $query)->lockForUpdate()->first();
            abort_unless($row, 404);
            if ($request->isMethod('put')) {
                $query->update($request->validate(['tags' => 'present|nullable|string|max:200', 'notes' => 'present|nullable|string|max:2000']));
            } else {
                $id = $request->validate(['listing' => 'required|integer|min:1'])['listing'];
                $job = JobListing::query()->acceptingApplications()->where('employer_id', $owner)->findOrFail($id);
                $candidate = User::findOrFail($row->candidate_id);
                abort_if($candidate->isSuspended() || DB::table('job_applications')->where('applicant_id', $candidate->id)->where('job_listing_id', $id)->exists(), 409);
                abort_unless(DB::table('talent_invitations')->insertOrIgnore(['membership_id' => $member, 'listing_id' => $id, 'status' => 'pending', 'invited_at' => now('UTC')]), 409);
                $candidate->notify(new TalentInvitation($job->id, $job->title));
            }

            return ApiResponse::success(['id' => $member]);
        }, 3);
    }
}
