<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobApplications\Enums\ProfileVisibility;
use App\Domain\JobApplications\Repositories\SharedProfileRepository;
use App\Domain\JobApplications\ValueObjects\OnlineResume;
use App\Models\JobListing;
use App\Models\User;
use App\Notifications\EmployerMessage;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use stdClass;

final class EloquentSharedProfileRepository implements SharedProfileRepository
{
    private const int PAGE_SIZE = 20;

    public function sharing(int $jobseekerId): array
    {
        $row = DB::table('career_profiles')->where('jobseeker_id', $jobseekerId)->first(['visibility', 'shared_resume_id']);

        return [
            'visibility' => $row->visibility ?? ProfileVisibility::Private->value,
            'resumeId' => isset($row->shared_resume_id) ? (int) $row->shared_resume_id : null,
        ];
    }

    public function share(int $jobseekerId, ProfileVisibility $visibility, ?int $resumeId): bool
    {
        return DB::transaction(function () use ($jobseekerId, $visibility, $resumeId): bool {
            if ($resumeId !== null && ! DB::table('saved_resumes')->where('applicant_id', $jobseekerId)->where('id', $resumeId)->lockForUpdate()->exists()) {
                return false;
            }
            $details = DB::table('career_profiles')->where('jobseeker_id', $jobseekerId)->lockForUpdate()->value('details');
            $resume = OnlineResume::fromDetails($details === null ? [] : json_decode($details, true, flags: JSON_THROW_ON_ERROR));
            DB::table('career_profiles')->upsert([
                'jobseeker_id' => $jobseekerId,
                'details' => json_encode($resume->details(), JSON_THROW_ON_ERROR),
                'search_text' => $resume->searchText(),
                'visibility' => $visibility->value,
                'shared_resume_id' => $resumeId,
            ], ['jobseeker_id'], ['search_text', 'visibility', 'shared_resume_id']);

            return true;
        }, 3);
    }

    public function page(string $viewerRole, string $search, int $page): array
    {
        $query = $this->visibleTo($viewerRole);
        // LIKE wildcards count as spaces, so every database searches the same way.
        $words = preg_split('/[\s%_\\\\]+/u', mb_strtolower($search), 6, PREG_SPLIT_NO_EMPTY) ?: [];
        foreach ($words as $word) {
            $query->where(fn (Builder $match) => $match->whereLike('u.name', "%{$word}%")->orWhereLike('p.search_text', "%{$word}%"));
        }
        $result = $query->orderByDesc('u.id')->paginate(self::PAGE_SIZE, $this->columns(), page: $page);

        return [
            'items' => array_map($this->person(...), $result->items()),
            'page' => $result->currentPage(),
            'lastPage' => $result->lastPage(),
            'total' => $result->total(),
        ];
    }

    public function find(int $viewerId, string $viewerRole, int $personId): ?array
    {
        $row = $this->one($viewerId, $viewerRole, $personId);

        return $row === null ? null : $this->person($row) + ['resume' => (object) $this->resume($row)->forPeople()];
    }

    public function photo(int $viewerId, string $viewerRole, int $personId): ?string
    {
        $path = $this->one($viewerId, $viewerRole, $personId)?->photo_path;

        return $path === null ? null : Storage::disk('local')->get($path);
    }

    public function resumeId(int $viewerId, string $viewerRole, int $personId): ?int
    {
        $id = $this->one($viewerId, $viewerRole, $personId)?->resume_id;

        return $id === null ? null : (int) $id;
    }

    public function openJobs(int $employerId, int $personId): array
    {
        $heard = DB::table('profile_contacts')->where(['employer_id' => $employerId, 'candidate_id' => $personId])->pluck('job_listing_id')
            ->merge(DB::table('job_applications')->where('applicant_id', $personId)->pluck('job_listing_id'))->flip();

        return JobListing::query()->acceptingApplications()->where('employer_id', $employerId)->orderByDesc('id')->get(['id', 'title'])
            ->map(static fn (JobListing $job): array => ['id' => $job->id, 'title' => $job->title, 'sent' => $heard->has($job->id)])->all();
    }

    public function contact(int $employerId, int $personId, int $listingId, string $message): ?bool
    {
        return DB::transaction(function () use ($employerId, $personId, $listingId, $message): ?bool {
            $job = JobListing::query()->acceptingApplications()->where('employer_id', $employerId)->find($listingId);
            if ($job === null || ! $this->visibleTo('employer')->where('u.id', $personId)->exists()) {
                return null;
            }
            if (DB::table('job_applications')->where(['applicant_id' => $personId, 'job_listing_id' => $listingId])->exists()) {
                return false;
            }
            $sent = DB::table('profile_contacts')->insertOrIgnore([
                'employer_id' => $employerId, 'candidate_id' => $personId, 'job_listing_id' => $listingId, 'message' => $message, 'sent_at' => now(),
            ]);
            if ($sent === 0) {
                return false;
            }
            $company = DB::table('company_profiles')->where('employer_id', $employerId)->value('name')
                ?? User::query()->whereKey($employerId)->value('name');
            User::query()->findOrFail($personId)->notify(new EmployerMessage($company, $job->id, $job->title, $message));

            return true;
        }, 3);
    }

    private function visibleTo(string $viewerRole): Builder
    {
        return $this->people()->whereIn('p.visibility', array_column(ProfileVisibility::openTo($viewerRole), 'value'));
    }

    private function people(): Builder
    {
        return DB::table('career_profiles as p')->join('users as u', 'u.id', '=', 'p.jobseeker_id')
            ->leftJoin('saved_resumes as r', 'r.id', '=', 'p.shared_resume_id')
            ->leftJoin('private_file_scans as s', 's.path', '=', 'r.path')
            ->where('u.role', 'jobseeker')->whereNull('u.suspended_at')->whereNull('u.closed_at');
    }

    /** Jobseekers can always open their own page to see what others would see. */
    private function one(int $viewerId, string $viewerRole, int $personId): ?stdClass
    {
        $query = $viewerId === $personId ? $this->people() : $this->visibleTo($viewerRole);

        return $query->where('u.id', $personId)->first($this->columns());
    }

    /** @return list<mixed> Only a resume that passed the virus scan counts. */
    private function columns(): array
    {
        return ['u.id', 'u.name', 'p.details', 'p.photo_path', DB::raw("case when s.status is null or s.status = 'clean' then r.id end as resume_id")];
    }

    /** @return array<string, mixed> */
    private function person(stdClass $row): array
    {
        $resume = $this->resume($row);
        $career = $resume->careerProfile();

        return [
            'id' => (int) $row->id,
            'name' => $row->name,
            'skills' => $career->skills,
            'experience' => $career->experience,
            'portfolioUrl' => $career->portfolioUrl,
            'headline' => $resume->headline(),
            'province' => $resume->province(),
            // Every upload gets a new file name, so the name tells browsers when the picture changed.
            'photoUrl' => $row->photo_path === null ? null
                : route('people.photo', ['person' => $row->id, 'v' => hash('xxh64', $row->photo_path)], absolute: false),
            'hasResume' => $row->resume_id !== null,
        ];
    }

    private function resume(stdClass $row): OnlineResume
    {
        return OnlineResume::fromDetails(json_decode($row->details, true, flags: JSON_THROW_ON_ERROR));
    }
}
