<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Models\JobListing;
use App\Models\User;
use App\Notifications\TalentInvitation;
use Carbon\CarbonImmutable;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

final class TalentPool
{
    public function page(int $owner, array $filters): array
    {
        return DB::transaction(fn (): array => $this->members($owner, $filters));
    }

    public function annotate(int $owner, int $member, array $fields): bool
    {
        return DB::transaction(function () use ($owner, $member, $fields): bool {
            $membership = $this->membership($owner, $member);
            if (! (clone $membership)->lockForUpdate()->exists()) {
                return false;
            }
            $membership->update($fields);

            return true;
        }, 3);
    }

    /** Returns null for an unknown member and false when the candidate cannot be invited to the listing. */
    public function invite(int $owner, int $member, int $listing): ?bool
    {
        return DB::transaction(function () use ($owner, $member, $listing): ?bool {
            $membership = $this->membership($owner, $member)->lockForUpdate()->first();
            if ($membership === null) {
                return null;
            }
            $job = JobListing::query()->acceptingApplications()->where('employer_id', $owner)->findOrFail($listing);
            $candidate = User::findOrFail($membership->candidate_id);
            if ($candidate->isSuspended() || DB::table('job_applications')->where('applicant_id', $candidate->id)->where('job_listing_id', $listing)->exists()) {
                return false;
            }
            if (! DB::table('talent_invitations')->insertOrIgnore(['membership_id' => $member, 'listing_id' => $listing, 'status' => 'pending', 'invited_at' => now('UTC')])) {
                return false;
            }
            $candidate->notify(new TalentInvitation($job->id, $job->title));

            return true;
        }, 3);
    }

    private function membership(int $owner, int $member): Builder
    {
        return DB::table('talent_memberships')->where('owner_id', $owner)->where('id', $member)->where('expires_at', '>', now('UTC'));
    }

    private function members(int $owner, array $filters): array
    {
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
        $results = $query->orderByDesc('m.id')->paginate(20, ['m.id', 'm.tags', 'm.notes', 'u.name', DB::raw('(select career_profile from job_applications where id=m.application_id) as career_profile'), 'm.expires_at'], page: (int) ($filters['page'] ?? 1), total: $total);
        $items = $results->getCollection()->map(function ($r) {
            $profile = json_decode($r->career_profile ?? '{}', true);

            return ['id' => $r->id, 'name' => $r->name, 'tags' => $r->tags ?? '', 'notes' => $r->notes ?? '', 'skills' => $profile['skills'] ?? [], 'experience' => $profile['experience'] ?? '', 'expires' => CarbonImmutable::parse($r->expires_at, 'UTC')->toISOString()];
        });
        $jobs = JobListing::query()->acceptingApplications()->where('employer_id', $owner)->orderByDesc('id')->get(['id', 'title']);

        return ['items' => $items, 'jobs' => $jobs, 'lastPage' => $results->lastPage()];
    }
}
