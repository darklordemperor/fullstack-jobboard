<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobListings\Entities\JobListing as JobListingEntity;
use App\Domain\JobListings\Enums\EmploymentType;
use App\Domain\JobListings\Enums\JobListingStatus;
use App\Domain\JobListings\Repositories\JobListingRepository;
use App\Domain\JobListings\ValueObjects\JobListingDeadline;
use App\Domain\JobListings\ValueObjects\JobListingFacets;
use App\Domain\JobListings\ValueObjects\JobListingPage;
use App\Domain\JobListings\ValueObjects\JobListingSearchCriteria;
use App\Domain\JobListings\ValueObjects\JobListingStatusCounts;
use App\Domain\JobListings\ValueObjects\SalaryRange;
use App\Models\JobListing as JobListingModel;
use App\Models\User;
use App\Support\LikeQuery;
use App\Support\ThaiText;
use Closure;
use DateTimeImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;

final class EloquentJobListingRepository implements JobListingRepository
{
    /** Search results leave out the long texts, because sorting rows that carry them is much slower. */
    private const array SUMMARY_COLUMNS = [
        'job_listings.id', 'job_listings.employer_id', 'job_listings.title', 'job_listings.location', 'job_listings.employment_type',
        'job_listings.work_mode', 'job_listings.category', 'job_listings.salary_minimum', 'job_listings.salary_maximum',
        'job_listings.currency', 'job_listings.status', 'job_listings.published_at', 'job_listings.created_at', 'job_listings.updated_at',
        'job_listings.hiring_target', 'job_listings.moderation_hidden_at', 'job_listings.application_deadline',
    ];

    private const int FACETS_SECONDS = 60;

    public function searchPublished(JobListingSearchCriteria $criteria): JobListingPage
    {
        $query = $this->withSummary($this->matchingPublished($criteria));

        $this->orderPublished($query, $criteria);

        $paginator = $query->paginate(
            perPage: $criteria->perPage,
            columns: ['*'],
            pageName: 'page',
            page: $criteria->page,
        );

        return new JobListingPage(
            items: array_values(array_map($this->toEntity(...), $paginator->items())),
            currentPage: $paginator->currentPage(),
            perPage: $paginator->perPage(),
            lastPage: $paginator->lastPage(),
            total: $paginator->total(),
        );
    }

    /**
     * @param  Builder<JobListingModel>  $query
     * @return Builder<JobListingModel>
     */
    private function withSummary(Builder $query): Builder
    {
        return $query->select(self::SUMMARY_COLUMNS)
            ->selectRaw("'' as description")
            ->addSelect(['has_company_logo' => DB::table('company_profiles')
                ->selectRaw('1')
                ->whereColumn('company_profiles.employer_id', 'job_listings.employer_id')
                ->whereNotNull('company_profiles.logo_path')])
            ->with('employer:id,name');
    }

    public function similarTo(JobListingEntity $jobListing, int $limit): array
    {
        $jobs = $this->withSummary(JobListingModel::query()->acceptingApplications())
            ->where('category', $jobListing->category)
            ->whereKeyNot($jobListing->id)
            ->orderByRaw(
                '(CASE WHEN location = ? THEN 2 ELSE 0 END) + (CASE WHEN salary_maximum >= ? AND salary_minimum <= ? THEN 1 ELSE 0 END) DESC',
                [$jobListing->location, $jobListing->salary->minimum, $jobListing->salary->maximum],
            )
            ->orderByDesc('published_at')->orderByDesc('id')->limit($limit)->get();

        return array_values($jobs->map($this->toEntity(...))->all());
    }

    public function publishedIds(int $limit): array
    {
        return JobListingModel::query()->acceptingApplications()
            ->orderByDesc('published_at')->orderByDesc('id')->limit($limit)->pluck('id')->all();
    }

    /** @return Builder<JobListingModel> */
    public function matchingPublished(JobListingSearchCriteria $criteria, ?DateTimeImmutable $asOf = null): Builder
    {
        return JobListingModel::query()->acceptingApplications()
            ->when($criteria->employerId !== null, fn (Builder $query) => $query->where('employer_id', $criteria->employerId))
            ->when($criteria->keyword !== null && $criteria->keyword !== '', function (Builder $query) use ($criteria): void {
                foreach ($this->keywordTerms($criteria->keyword) as $term) {
                    $pattern = self::wordsInOrder($term);
                    $query->where(function (Builder $query) use ($pattern, $criteria): void {
                        $query->whereRaw("lower(title) LIKE lower(?) ESCAPE '!'", [$pattern])
                            ->orWhereRaw("lower(category) LIKE lower(?) ESCAPE '!'", [$pattern])
                            ->orWhereIn('employer_id', User::query()->select('id')->whereRaw("lower(name) LIKE lower(?) ESCAPE '!'", [$pattern]))
                            ->when($criteria->keywordMayBeLocation, fn (Builder $query) => $query->orWhereRaw("lower(location) LIKE lower(?) ESCAPE '!'", [$pattern]));
                    });
                }
            })
            ->when($criteria->location, fn (Builder $query, string $location) => $query->where('location', $location))
            ->when($criteria->workMode, fn (Builder $query, string $mode) => $query->where(function (Builder $q) use ($mode) {
                $q->where('work_mode', $mode);
                if ($mode === 'remote') {
                    $q->orWhere('employment_type', 'remote');
                }
            }))
            ->when($criteria->employmentTypes !== [], fn (Builder $query) => $query->where(function (Builder $q) use ($criteria) {
                $q->whereIn('employment_type', array_map(fn (EmploymentType $type): string => $type->value, $criteria->employmentTypes));
                if (in_array(EmploymentType::Remote, $criteria->employmentTypes, true)) {
                    $q->orWhere('work_mode', 'remote');
                }
            }))
            ->when($criteria->salaryCap !== null, fn (Builder $query) => $query->where('salary_minimum', '<=', $criteria->salaryCap))
            ->when($criteria->salaryFloor !== null, fn (Builder $query) => $query->where('salary_maximum', '>=', $criteria->salaryFloor))
            ->when($criteria->salaryFloor !== null && $criteria->salaryCap !== null && $criteria->salaryFloor > $criteria->salaryCap, fn (Builder $query) => $query->whereRaw('1 = 0'))
            ->when($criteria->category, fn (Builder $query, string $category) => $query->where('category', $category))
            ->when($criteria->closingWithinDays !== null, fn (Builder $query) => $query
                ->where('job_listings.application_deadline', '<=', JobListingDeadline::today(
                    ($asOf ?? Date::now('UTC')->toDateTimeImmutable())->modify("+{$criteria->closingWithinDays} days"))))
            ->when($criteria->postedWithinDays !== null, fn (Builder $query) => $query
                ->where('job_listings.published_at', '>=', ($asOf ?? Date::now('UTC')->toDateTimeImmutable())
                    ->modify("-{$criteria->postedWithinDays} days")))
            ->when($criteria->savedByUserId !== null, function (Builder $query) use ($criteria): void {
                $query->whereIn('id', function ($subquery) use ($criteria): void {
                    $subquery->select('job_listing_id')
                        ->from('saved_job_listings')
                        ->where('user_id', $criteria->savedByUserId);
                });
            });

    }

    /** @param Builder<JobListingModel>|QueryBuilder $query */
    public function orderPublished(Builder|QueryBuilder $query, JobListingSearchCriteria $criteria): void
    {
        if ($criteria->sort === 'closing_soon') {
            $query->orderByRaw('job_listings.application_deadline IS NULL')->orderBy('job_listings.application_deadline')->orderByDesc('job_listings.id');

            return;
        }

        if ($criteria->sort === 'salary_desc') {
            $query->orderByDesc('job_listings.salary_maximum')->orderByDesc('job_listings.id');

            return;
        }

        if ($criteria->sort === 'relevance' && $criteria->keyword !== null && $criteria->keyword !== '') {
            $terms = $this->keywordTerms($criteria->keyword);
            $term = LikeQuery::escape(implode(' ', $terms));
            $contains = '%'.$term.'%';
            $titleTokens = implode(' AND ', array_fill(0, count($terms), "lower(job_listings.title) LIKE lower(?) ESCAPE '!'"));
            $query->orderByRaw(
                "CASE WHEN lower(job_listings.title) LIKE lower(?) ESCAPE '!' THEN 0
                    WHEN lower(job_listings.title) LIKE lower(?) ESCAPE '!' THEN 1
                    WHEN lower(job_listings.title) LIKE lower(?) ESCAPE '!' THEN 2
                    WHEN {$titleTokens} THEN 3
                    WHEN lower(job_listings.category) LIKE lower(?) ESCAPE '!' THEN 4 ELSE 5 END",
                [$term, $term.'%', $contains, ...array_map(self::wordsInOrder(...), $terms), $contains],
            );
        }

        $query->orderByDesc('job_listings.published_at')->orderByDesc('job_listings.id');
    }

    /** Thai has no spaces between words, so "พนักงานขาย" also finds "พนักงานฝ่ายขาย". */
    private static function wordsInOrder(string $term): string
    {
        return '%'.implode('%', array_map(LikeQuery::escape(...), ThaiText::words($term))).'%';
    }

    /** @return list<string> */
    private function keywordTerms(string $keyword): array
    {
        $terms = preg_split('/\s+/u', $keyword, -1, PREG_SPLIT_NO_EMPTY);

        return $terms === false || $terms === [] ? [$keyword] : $terms;
    }

    public function searchByEmployer(
        int $employerId,
        ?JobListingStatus $status,
        int $page,
        int $perPage,
        ?string $search = null,
    ): JobListingPage {
        $paginator = JobListingModel::query()
            ->with('employer:id,name')
            ->withCount('hiredApplications')
            ->withCount([
                'applications',
                'applications as shortlisted_applications_count' => fn (Builder $query) => $query->where('status', 'shortlisted'),
            ])
            ->where('employer_id', $employerId)
            ->when($status, fn (Builder $query, JobListingStatus $status) => $query->where('status', $status->value))
            ->when($search !== null && $search !== '', function (Builder $query) use ($search): void {
                $pattern = LikeQuery::pattern($search);
                $query->where(function (Builder $nested) use ($pattern): void {
                    $nested->whereRaw("lower(title) LIKE lower(?) ESCAPE '!'", [$pattern])
                        ->orWhereRaw("lower(location) LIKE lower(?) ESCAPE '!'", [$pattern])
                        ->orWhereRaw("lower(category) LIKE lower(?) ESCAPE '!'", [$pattern]);
                });
            })
            // Jobs that wait for the employer's answer come first.
            ->orderByRaw("CASE WHEN status = 'published' AND application_deadline IS NULL AND open_check_sent_at IS NOT NULL THEN 0 ELSE 1 END")
            ->orderByDesc('updated_at')
            ->orderByDesc('id')
            ->paginate(
                perPage: $perPage,
                columns: ['*'],
                pageName: 'page',
                page: $page,
            );

        return new JobListingPage(
            items: array_values(array_map($this->toEntity(...), $paginator->items())),
            currentPage: $paginator->currentPage(),
            perPage: $paginator->perPage(),
            lastPage: $paginator->lastPage(),
            total: $paginator->total(),
        );
    }

    public function statusCountsByEmployer(int $employerId): JobListingStatusCounts
    {
        $counts = JobListingModel::query()
            ->where('employer_id', $employerId)
            ->selectRaw('COUNT(*) as total')
            ->selectRaw("SUM(CASE WHEN status = 'draft' THEN 1 ELSE 0 END) as draft")
            ->selectRaw("SUM(CASE WHEN status = 'published' THEN 1 ELSE 0 END) as published")
            ->selectRaw("SUM(CASE WHEN status = 'closed' THEN 1 ELSE 0 END) as closed")
            ->first();

        return new JobListingStatusCounts(
            total: (int) ($counts?->total ?? 0),
            draft: (int) ($counts?->draft ?? 0),
            published: (int) ($counts?->published ?? 0),
            closed: (int) ($counts?->closed ?? 0),
        );
    }

    public function facets(): JobListingFacets
    {
        // Changing a job starts a new key. The time limit covers changes that send no model event.
        $names = Cache::remember('job-facets:'.JobRecommendations::catalogVersion(), self::FACETS_SECONDS, static function (): array {
            $published = static fn (string $column): array => JobListingModel::query()->acceptingApplications()
                ->select($column)->distinct()->orderBy($column)->pluck($column)->all();

            return ['locations' => $published('location'), 'categories' => $published('category')];
        });

        return new JobListingFacets(
            locations: $names['locations'],
            employmentTypes: EmploymentType::cases(),
            categories: $names['categories'],
        );
    }

    public function findById(int $id): ?JobListingEntity
    {
        $model = JobListingModel::query()->with('employer:id,name')->withCount('hiredApplications')->find($id);

        return $model === null ? null : $this->toEntity($model);
    }

    public function withLock(int $id, Closure $operation): mixed
    {
        return DB::transaction(function () use ($id, $operation): mixed {
            JobListingModel::query()->lockForUpdate()->find($id, ['id']);

            return $operation();
        }, attempts: 3);
    }

    public function atomically(Closure $operation): mixed
    {
        return DB::transaction($operation, attempts: 3);
    }

    public function openTitles(int $employerId): array
    {
        return array_values(JobListingModel::query()->where('employer_id', $employerId)->where('status', '!=', JobListingStatus::Closed->value)
            ->toBase()->get(['title', 'location'])->map(static fn (object $job): string => mb_strtolower($job->title.'|'.$job->location))->all());
    }

    public function findPublishedById(int $id): ?JobListingEntity
    {
        $model = JobListingModel::query()->acceptingApplications()
            ->with('employer:id,name')
            ->find($id);

        return $model === null ? null : $this->toEntity($model);
    }

    public function create(
        int $employerId,
        string $title,
        string $description,
        string $location,
        EmploymentType $employmentType,
        string $category,
        SalaryRange $salary,
        string $currency,
        ?int $hiringTarget = null,
        ?string $applicationDeadline = null,
        array $screeningQuestions = [],
        ?string $workMode = null,
    ): JobListingEntity {
        $model = JobListingModel::query()->create([
            'employer_id' => $employerId,
            'title' => $title,
            'description' => $description,
            'location' => $location,
            'employment_type' => $employmentType,
            'work_mode' => $employmentType === EmploymentType::Remote ? 'remote' : $workMode,
            'category' => $category,
            'salary_minimum' => $salary->minimum,
            'salary_maximum' => $salary->maximum,
            'currency' => $currency,
            'status' => JobListingStatus::Draft,
            'hiring_target' => $hiringTarget,
            'application_deadline' => $applicationDeadline,
            'screening_questions' => $screeningQuestions,
        ])->load('employer:id,name');

        return $this->toEntity($model);
    }

    public function save(JobListingEntity $jobListing): JobListingEntity
    {
        $model = JobListingModel::query()->findOrFail($jobListing->id);
        $model->update([
            'title' => $jobListing->title,
            'description' => $jobListing->description,
            'location' => $jobListing->location,
            'employment_type' => $jobListing->employmentType,
            'work_mode' => $jobListing->workMode,
            'category' => $jobListing->category,
            'salary_minimum' => $jobListing->salary->minimum,
            'salary_maximum' => $jobListing->salary->maximum,
            'currency' => $jobListing->currency,
            'status' => $jobListing->status,
            'published_at' => $jobListing->publishedAt,
            'hiring_target' => $jobListing->hiringTarget,
            'application_deadline' => $jobListing->applicationDeadline,
            'screening_questions' => $jobListing->screeningQuestions,
            'kept_open_at' => $jobListing->keptOpenAt,
            'open_check_sent_at' => $jobListing->openCheckSentAt,
        ]);

        return $this->toEntity($model->refresh()->load('employer:id,name')->loadCount('hiredApplications'));
    }

    public function closeExpiredBefore(string $today, DateTimeImmutable $closedAt): int
    {
        return JobListingModel::query()
            ->where('status', JobListingStatus::Published->value)
            ->where('application_deadline', '<', $today)
            ->update(['status' => JobListingStatus::Closed->value, 'updated_at' => $closedAt]);
    }

    private function toEntity(JobListingModel $model): JobListingEntity
    {
        return new JobListingEntity(
            id: (int) $model->getKey(),
            employerId: (int) $model->employer_id,
            employerName: $model->employer->name,
            title: $model->title,
            description: $model->description,
            location: $model->location,
            employmentType: $model->employment_type,
            workMode: $model->employment_type === EmploymentType::Remote ? 'remote' : $model->work_mode,
            category: $model->category,
            salary: new SalaryRange($model->salary_minimum, $model->salary_maximum),
            currency: $model->currency,
            status: $model->status,
            publishedAt: $model->published_at === null ? null : DateTimeImmutable::createFromInterface($model->published_at),
            createdAt: DateTimeImmutable::createFromInterface($model->created_at),
            updatedAt: DateTimeImmutable::createFromInterface($model->updated_at),
            applicationsCount: (int) ($model->applications_count ?? 0),
            shortlistedCount: (int) ($model->shortlisted_applications_count ?? 0),
            hiringTarget: $model->hiring_target,
            hiredCount: (int) ($model->hired_applications_count ?? 0),
            moderationHidden: $model->moderation_hidden_at !== null,
            applicationDeadline: $model->application_deadline,
            screeningQuestions: $model->screening_questions ?? [],
            hasCompanyLogo: (bool) ($model->has_company_logo ?? false),
            keptOpenAt: $model->kept_open_at,
            openCheckSentAt: $model->open_check_sent_at,
        );
    }
}
