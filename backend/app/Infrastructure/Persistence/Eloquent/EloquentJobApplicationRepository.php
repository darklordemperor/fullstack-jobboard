<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Application\JobListings\Exceptions\JobListingNotFound;
use App\Domain\JobApplications\Entities\JobApplication as JobApplicationEntity;
use App\Domain\JobApplications\Enums\JobApplicationStatus;
use App\Domain\JobApplications\Repositories\JobApplicationRepository;
use App\Domain\JobApplications\ValueObjects\CareerProfile;
use App\Domain\JobApplications\ValueObjects\JobApplicationPage;
use App\Domain\JobApplications\ValueObjects\JobApplicationStatusCounts;
use App\Domain\JobApplications\ValueObjects\JobOffer;
use App\Domain\JobApplications\ValueObjects\JobOfferPage;
use App\Domain\JobApplications\ValueObjects\ResumeAttachment;
use App\Models\JobApplication as JobApplicationModel;
use App\Models\JobListing;
use App\Models\JobOffer as JobOfferModel;
use App\Models\User;
use App\Support\LikeQuery;
use DateTimeImmutable;
use DateTimeZone;
use DomainException;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

final class EloquentJobApplicationRepository implements JobApplicationRepository
{
    public function __construct(private readonly EloquentJobApplicationTimeline $timeline) {}

    public function existsForApplicantAndJob(int $applicantId, int $jobListingId): bool
    {
        return JobApplicationModel::query()
            ->where('applicant_id', $applicantId)
            ->where('job_listing_id', $jobListingId)
            ->exists();
    }

    public function create(
        int $jobListingId,
        int $applicantId,
        string $coverLetter,
        ?ResumeAttachment $resume,
        ?CareerProfile $careerProfile = null,
        array $screeningResponses = [],
        ?string $source = null,
    ): JobApplicationEntity {
        return DB::transaction(function () use ($jobListingId, $applicantId, $coverLetter, $resume, $careerProfile, $screeningResponses, $source): JobApplicationEntity {
            $listing = JobListing::query()->lockForUpdate()->find($jobListingId) ?? throw new JobListingNotFound;
            $applicant = User::query()->whereKey([$listing->employer_id, $applicantId])->orderBy('id')->lockForUpdate()->get()->find($applicantId);
            if ($applicant === null || $applicant->isSuspended()) {
                throw new DomainException('This account cannot submit applications.');
            }

            if (! JobListing::query()->acceptingApplications()->whereKey($jobListingId)->exists()) {
                throw new JobListingNotFound;
            }

            $model = JobApplicationModel::query()->firstOrCreate([
                'job_listing_id' => $jobListingId,
                'applicant_id' => $applicantId,
            ], [
                'cover_letter' => $coverLetter,
                'career_profile' => $careerProfile?->toArray(),
                'screening_responses' => $screeningResponses,
                'source' => $source,
                'resume_path' => $resume?->path,
                'resume_original_name' => $resume?->originalName,
                'resume_mime_type' => $resume?->mimeType,
                'resume_size' => $resume?->size,
                'status' => JobApplicationStatus::Submitted,
                'status_changed_at' => now(),
            ]);

            if (! $model->wasRecentlyCreated) {
                throw new DomainException('You have already applied to this job listing.');
            }

            $this->timeline->record((int) $model->getKey(), 'application_submitted', DateTimeImmutable::createFromInterface($model->created_at));

            return $this->toEntity($model->load($this->relations()));
        }, attempts: 3);
    }

    public function searchByEmployerJob(
        int $employerId,
        int $jobListingId,
        ?JobApplicationStatus $status,
        int $page,
        int $perPage,
        ?string $search = null,
        ?int $assignedRecruiterId = null,
    ): JobApplicationPage {
        $paginator = $this->ownedJobQuery($employerId, $jobListingId)
            ->with($this->relations())
            ->when($assignedRecruiterId !== null, fn (Builder $query) => $query->where('assigned_recruiter_id', $assignedRecruiterId))
            ->when($status, fn (Builder $query, JobApplicationStatus $status) => $query->where('status', $status->value))
            ->when($search !== null && $search !== '', function (Builder $query) use ($search): void {
                $pattern = LikeQuery::pattern($search);
                $query->where(function (Builder $nested) use ($pattern): void {
                    $nested->whereRaw("cover_letter LIKE ? ESCAPE '!'", [$pattern])
                        ->orWhereHas('applicant', function (Builder $applicantQuery) use ($pattern): void {
                            $applicantQuery->whereRaw("name LIKE ? ESCAPE '!'", [$pattern])
                                ->orWhereRaw("email LIKE ? ESCAPE '!'", [$pattern]);
                        });
                });
            })
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->paginate(
                perPage: $perPage,
                columns: ['*'],
                pageName: 'page',
                page: $page,
            );

        return new JobApplicationPage(
            items: array_values(array_map($this->toEntity(...), $paginator->items())),
            currentPage: $paginator->currentPage(),
            perPage: $paginator->perPage(),
            lastPage: $paginator->lastPage(),
            total: $paginator->total(),
        );
    }

    public function statusCountsByEmployerJob(int $employerId, int $jobListingId, ?int $assignedRecruiterId = null): JobApplicationStatusCounts
    {
        return $this->statusCounts($this->ownedJobQuery($employerId, $jobListingId)
            ->when($assignedRecruiterId !== null, fn (Builder $query) => $query->where('assigned_recruiter_id', $assignedRecruiterId)));
    }

    public function assignRecruiter(int $applicationId, int $employerId, int $actorId, ?int $recruiterId, string $reason = 'manual'): bool
    {
        return DB::transaction(function () use ($applicationId, $employerId, $actorId, $recruiterId, $reason) {
            $application = JobApplicationModel::query()->whereKey($applicationId)
                ->whereHas('jobListing', fn (Builder $query) => $query->where('employer_id', $employerId))
                ->lockForUpdate()->first();
            if ($application === null) {
                return false;
            }

            if ($application->assigned_recruiter_id === $recruiterId) {
                return true;
            }
            DB::table('application_assignments')->insert(['application_id' => $applicationId, 'actor_id' => $actorId, 'from_id' => $application->assigned_recruiter_id, 'to_id' => $recruiterId, 'assigned_at' => now('UTC')->format('Y-m-d H:i:s.u'), 'reason' => $reason]);
            $application->forceFill([
                'assigned_recruiter_id' => $recruiterId,
                'assigned_by_id' => $actorId,
            ])->save();

            return true;
        });
    }

    public function assignRecruiters(array $recruiters, int $employerId, int $actorId, string $reason): bool
    {
        return DB::transaction(function () use ($recruiters, $employerId, $actorId, $reason): bool {
            $at = now('UTC')->format('Y-m-d H:i:s.u');
            foreach (array_chunk($recruiters, 500, true) as $chunk) {
                $current = JobApplicationModel::query()->whereKey(array_keys($chunk))
                    ->whereHas('jobListing', fn (Builder $query) => $query->where('employer_id', $employerId))
                    ->orderBy('id')->lockForUpdate()->pluck('assigned_recruiter_id', 'id');
                if ($current->count() !== count($chunk)) {
                    return false;
                }

                $changed = array_filter($chunk, fn (int $recruiter, int $id): bool => $current[$id] !== $recruiter, ARRAY_FILTER_USE_BOTH);
                DB::table('application_assignments')->insert(array_map(fn (int $id, int $recruiter): array => [
                    'application_id' => $id, 'actor_id' => $actorId, 'from_id' => $current[$id], 'to_id' => $recruiter, 'assigned_at' => $at, 'reason' => $reason,
                ], array_keys($changed), $changed));
                foreach (array_unique($changed) as $recruiter) {
                    JobApplicationModel::query()->whereKey(array_keys($changed, $recruiter, true))
                        ->update(['assigned_recruiter_id' => $recruiter, 'assigned_by_id' => $actorId]);
                }
            }

            return true;
        });
    }

    public function searchByApplicant(
        int $applicantId,
        ?JobApplicationStatus $status,
        int $page,
        int $perPage,
        ?int $jobListingId = null,
        ?string $search = null,
    ): JobApplicationPage {
        $paginator = JobApplicationModel::query()
            ->with($this->relations())
            ->where('applicant_id', $applicantId)
            ->when($status, fn (Builder $query, JobApplicationStatus $status) => $query->where('status', $status->value))
            ->when($jobListingId !== null, fn (Builder $query) => $query->where('job_listing_id', $jobListingId))
            ->when($search !== null && $search !== '', function (Builder $query) use ($search): void {
                $pattern = LikeQuery::pattern($search);
                $query->where(function (Builder $nested) use ($pattern): void {
                    $nested->whereRaw("cover_letter LIKE ? ESCAPE '!'", [$pattern])
                        ->orWhereHas('jobListing', function (Builder $jobQuery) use ($pattern): void {
                            $jobQuery->whereRaw("title LIKE ? ESCAPE '!'", [$pattern])
                                ->orWhereRaw("location LIKE ? ESCAPE '!'", [$pattern])
                                ->orWhereRaw("category LIKE ? ESCAPE '!'", [$pattern]);
                        });
                });
            })
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->paginate(
                perPage: $perPage,
                columns: ['*'],
                pageName: 'page',
                page: $page,
            );

        return new JobApplicationPage(
            items: array_values(array_map($this->toEntity(...), $paginator->items())),
            currentPage: $paginator->currentPage(),
            perPage: $paginator->perPage(),
            lastPage: $paginator->lastPage(),
            total: $paginator->total(),
        );
    }

    public function statusCountsByApplicant(int $applicantId): JobApplicationStatusCounts
    {
        return $this->statusCounts(
            JobApplicationModel::query()->where('applicant_id', $applicantId),
        );
    }

    public function findById(int $id): ?JobApplicationEntity
    {
        $model = JobApplicationModel::query()->with($this->relations())->find($id);

        return $model === null ? null : $this->toEntity($model);
    }

    public function save(JobApplicationEntity $application): JobApplicationEntity
    {
        $model = JobApplicationModel::query()->findOrFail($application->id);
        $previousStatus = $model->status;
        $offer = $application->offer;
        $model->forceFill(['updated_at' => $application->updatedAt])->update([
            'status' => $application->status,
            'status_changed_at' => $application->statusChangedAt,
            'withdrawn_at' => $application->withdrawnAt,
        ]);

        if ($previousStatus !== $application->status) {
            $this->timeline->record($application->id, 'application_'.$application->status->value, $application->statusChangedAt);
        }

        if ($offer !== null) {
            $utc = new DateTimeZone('UTC');
            $model->offers()->updateOrCreate(['offer_key' => $offer->id], [
                'terms' => $offer->terms,
                'status' => $offer->status,
                'sent_at' => $offer->sentAt->setTimezone($utc)->format('Y-m-d H:i:s.u'),
                'resolved_at' => $offer->resolvedAt?->setTimezone($utc)->format('Y-m-d H:i:s.u'),
                'expires_at' => $offer->expiresAt?->setTimezone($utc)->format('Y-m-d H:i:s.u'),
            ]);
        }

        return $this->toEntity($model->refresh()->load($this->relations()));
    }

    public function listOffers(int $applicationId, int $page, int $perPage): JobOfferPage
    {
        $paginator = JobOfferModel::query()
            ->where('job_application_id', $applicationId)
            ->orderByDesc('id')
            ->paginate(perPage: $perPage, page: $page);

        return new JobOfferPage(
            items: array_values(array_map($this->toOffer(...), $paginator->items())),
            currentPage: $paginator->currentPage(),
            perPage: $paginator->perPage(),
            lastPage: $paginator->lastPage(),
            total: $paginator->total(),
        );
    }

    /**
     * @return Builder<JobApplicationModel>
     */
    private function ownedJobQuery(int $employerId, int $jobListingId): Builder
    {
        return JobApplicationModel::query()
            ->where('job_listing_id', $jobListingId)
            ->whereHas('jobListing', fn (Builder $query) => $query->where('employer_id', $employerId));
    }

    /**
     * @return array<array-key, mixed>
     */
    private function relations(): array
    {
        return [
            'jobListing' => fn ($query) => $query->select('id', 'employer_id', 'title', 'hiring_target')->withCount('hiredApplications'),
            'applicant:id,name,email',
            'latestOffer',
        ];
    }

    /**
     * @param  Builder<JobApplicationModel>  $query
     */
    private function statusCounts(Builder $query): JobApplicationStatusCounts
    {
        $counts = $query
            ->selectRaw('COUNT(*) as total')
            ->selectRaw("SUM(CASE WHEN status = 'submitted' THEN 1 ELSE 0 END) as submitted")
            ->selectRaw("SUM(CASE WHEN status = 'reviewing' THEN 1 ELSE 0 END) as reviewing")
            ->selectRaw("SUM(CASE WHEN status = 'shortlisted' THEN 1 ELSE 0 END) as shortlisted")
            ->selectRaw("SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected")
            ->selectRaw("SUM(CASE WHEN status = 'hired' THEN 1 ELSE 0 END) as hired")
            ->selectRaw("SUM(CASE WHEN status = 'withdrawn' THEN 1 ELSE 0 END) as withdrawn")
            ->first();

        return new JobApplicationStatusCounts(
            total: (int) ($counts?->total ?? 0),
            submitted: (int) ($counts?->submitted ?? 0),
            reviewing: (int) ($counts?->reviewing ?? 0),
            shortlisted: (int) ($counts?->shortlisted ?? 0),
            rejected: (int) ($counts?->rejected ?? 0),
            hired: (int) ($counts?->hired ?? 0),
            withdrawn: (int) ($counts?->withdrawn ?? 0),
        );
    }

    private function toEntity(JobApplicationModel $model): JobApplicationEntity
    {
        $offer = $model->latestOffer;
        $listing = $model->jobListing;

        return new JobApplicationEntity(
            id: (int) $model->getKey(),
            jobListingId: (int) $model->job_listing_id,
            jobTitle: $model->jobListing->title,
            employerId: (int) $model->jobListing->employer_id,
            applicantId: (int) $model->applicant_id,
            applicantName: $model->applicant->name,
            applicantEmail: $model->applicant->email,
            coverLetter: $model->cover_letter,
            resume: $model->resume_path === null ? null : new ResumeAttachment(
                path: $model->resume_path,
                originalName: $model->resume_original_name,
                mimeType: $model->resume_mime_type,
                size: (int) $model->resume_size,
            ),
            status: $model->status,
            statusChangedAt: DateTimeImmutable::createFromInterface($model->status_changed_at),
            withdrawnAt: $model->withdrawn_at === null ? null : DateTimeImmutable::createFromInterface($model->withdrawn_at),
            createdAt: DateTimeImmutable::createFromInterface($model->created_at),
            updatedAt: DateTimeImmutable::createFromInterface($model->updated_at),
            offer: $offer === null ? null : $this->toOffer($offer),
            hiringTargetReached: $listing->hiring_target !== null && $listing->hired_applications_count >= $listing->hiring_target,
            careerProfile: $model->career_profile === null ? null : CareerProfile::fromArray($model->career_profile),
            screeningResponses: $model->screening_responses ?? [],
            assignedRecruiterId: $model->assigned_recruiter_id === null ? null : (int) $model->assigned_recruiter_id,
        );
    }

    private function toOffer(JobOfferModel $offer): JobOffer
    {
        $utc = new DateTimeZone('UTC');

        return new JobOffer(
            id: $offer->offer_key,
            terms: $offer->terms,
            sentAt: new DateTimeImmutable($offer->sent_at, $utc),
            status: $offer->status,
            resolvedAt: $offer->resolved_at === null ? null : new DateTimeImmutable($offer->resolved_at, $utc),
            expiresAt: $offer->expires_at === null ? null : new DateTimeImmutable($offer->expires_at, $utc),
        );
    }
}
