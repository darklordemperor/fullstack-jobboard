<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobListings\Entities\SavedJobSearch;
use App\Domain\JobListings\Enums\EmploymentType;
use App\Domain\JobListings\Repositories\SavedJobSearchRepository;
use App\Domain\JobListings\ValueObjects\JobListingSearchCriteria;
use App\Models\User;
use Closure;
use DateTimeImmutable;
use DateTimeZone;
use Illuminate\Database\Query\Builder;
use Illuminate\Database\Query\JoinClause;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use stdClass;

final readonly class EloquentSavedJobSearchRepository implements SavedJobSearchRepository
{
    public function __construct(private EloquentJobListingRepository $listings) {}

    public function listForUser(int $userId): array
    {
        return $this->searches()->where('user_id', $userId)->latest('id')->get()->map($this->entity(...))->all();
    }

    public function create(int $userId, string $name, array $filters, ?DateTimeImmutable $enabledAt): SavedJobSearch
    {
        $values = [
            'user_id' => $userId,
            'name' => $name,
            'filters' => json_encode($filters, JSON_THROW_ON_ERROR),
            'digest_enabled_at' => $enabledAt?->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s'),
            'last_digest_on' => null,
        ];
        $id = $this->searches()->insertGetId($values);

        return $this->entity((object) (['id' => $id] + $values));
    }

    public function updateDigest(int $id, int $userId, bool $enabled, DateTimeImmutable $at, ?array $delivery = null): ?SavedJobSearch
    {
        return DB::transaction(function () use ($id, $userId, $enabled, $at, $delivery): ?SavedJobSearch {
            $row = $this->searches()->where('user_id', $userId)->lockForUpdate()->find($id);
            if ($row === null) {
                return null;
            }

            $row->digest_enabled_at = $enabled
                ? $row->digest_enabled_at ?? $at->setTimezone(new DateTimeZone('UTC'))->format('Y-m-d H:i:s')
                : null;
            if ($delivery !== null) {
                $row->delivery = json_encode($delivery, JSON_THROW_ON_ERROR);
            }
            $this->searches()->where('id', $id)->update(['digest_enabled_at' => $row->digest_enabled_at, 'delivery' => $row->delivery]);

            return $this->entity($row);
        }, attempts: 3);
    }

    public function remove(int $id, int $userId): bool
    {
        return $this->searches()->where('user_id', $userId)->where('id', $id)->delete() > 0;
    }

    public function replace(int $id, int $userId, string $name, array $filters): ?SavedJobSearch
    {
        return DB::transaction(function () use ($id, $userId, $name, $filters): ?SavedJobSearch {
            $owned = $this->searches()->where('user_id', $userId)->where('id', $id);
            $row = $owned->lockForUpdate()->first();
            if ($row === null) {
                return null;
            }

            $row->name = $name;
            $row->filters = json_encode($filters, JSON_THROW_ON_ERROR);
            $owned->update(['name' => $row->name, 'filters' => $row->filters]);

            return $this->entity($row);
        }, attempts: 3);
    }

    public function enabledIds(string $day): iterable
    {
        foreach ($this->searches()->whereNotNull('digest_enabled_at')->where(function (Builder $query) use ($day): void {
            $query->whereNotNull('delivery')->orWhereNull('last_digest_on')->orWhere('last_digest_on', '<', $day);
        })->select('id')->lazyById() as $row) {
            yield (int) $row->id;
        }
    }

    public function withDigestLock(int $id, Closure $operation): bool
    {
        return DB::transaction(function () use ($id, $operation): bool {
            $row = $this->searches()->whereNotNull('digest_enabled_at')->lockForUpdate()->find($id);
            if ($row === null) {
                return false;
            }

            $owner = User::query()->lockForUpdate()->find($row->user_id, ['id', 'role', 'suspended_at']);
            if ($owner?->role !== 'jobseeker' || $owner->suspended_at !== null) {
                return false;
            }

            return $operation($this->entity($row));
        }, attempts: 3);
    }

    public function claimMatches(SavedJobSearch $search, DateTimeImmutable $at): array
    {
        $id = (string) Str::uuid();
        $matches = $this->listings->matchingPublished($search->criteria, $at)
            ->leftJoin('saved_job_search_deliveries as delivered', function (JoinClause $join) use ($search): void {
                $join->on('delivered.job_listing_id', '=', 'job_listings.id')
                    ->where('delivered.saved_job_search_id', $search->id);
            })
            ->whereNull('delivered.job_listing_id')
            ->where('job_listings.published_at', '>=', $search->digestEnabledAt)
            ->where('job_listings.published_at', '<=', $at)
            ->selectRaw('?, job_listings.id, ?', [$search->id, $id]);

        $count = DB::table('saved_job_search_deliveries')->insertUsing(
            ['saved_job_search_id', 'job_listing_id', 'notification_id'],
            $matches->toBase(),
        );
        $jobs = DB::table('saved_job_search_deliveries')
            ->where('notification_id', $id)
            ->join('job_listings', 'job_listings.id', '=', 'saved_job_search_deliveries.job_listing_id');
        $this->listings->orderPublished($jobs, $search->criteria);
        $titles = $count === 0 ? [] : $jobs->limit(3)->pluck('job_listings.title')->all();

        return ['id' => $id, 'count' => $count, 'titles' => $titles];
    }

    public function markDigestSent(SavedJobSearch $search, string $day, int $count, DateTimeImmutable $at): void
    {
        $record = ['at' => $at->format(DATE_ATOM), 'count' => $count, 'channel' => $search->delivery['channel'] ?? 'in_app'];
        $this->searches()->where('id', $search->id)->update(['last_digest_on' => $day,
            'delivery_history' => json_encode(array_slice([$record, ...$search->history], 0, 5), JSON_THROW_ON_ERROR)]);
    }

    private function searches(): Builder
    {
        return DB::table('saved_job_searches');
    }

    private function entity(stdClass $row): SavedJobSearch
    {
        $filters = json_decode($row->filters, true, flags: JSON_THROW_ON_ERROR);

        return new SavedJobSearch(
            id: (int) $row->id,
            userId: (int) $row->user_id,
            name: $row->name,
            criteria: new JobListingSearchCriteria(
                keyword: $filters['keyword'] ?? null,
                location: $filters['location'] ?? null,
                employmentTypes: array_values(array_map(EmploymentType::from(...), array_unique($filters['employmentTypes'] ?? []))),
                salaryCap: isset($filters['salaryCap']) ? (int) $filters['salaryCap'] : null,
                salaryFloor: isset($filters['salaryFloor']) ? (int) $filters['salaryFloor'] : null,
                category: $filters['category'] ?? null,
                sort: $filters['sort'] ?? 'newest',
                page: 1,
                perPage: 8,
                postedWithinDays: isset($filters['postedWithinDays']) ? (int) $filters['postedWithinDays'] : null,
                workMode: $filters['workMode'] ?? null,
                closingWithinDays: isset($filters['closingWithinDays']) ? (int) $filters['closingWithinDays'] : null,
            ),
            digestEnabledAt: $row->digest_enabled_at === null ? null : new DateTimeImmutable($row->digest_enabled_at, new DateTimeZone('UTC')),
            lastDigestOn: $row->last_digest_on,
            history: isset($row->delivery_history) ? json_decode($row->delivery_history, true, flags: JSON_THROW_ON_ERROR) : [],
            delivery: isset($row->delivery) ? json_decode($row->delivery, true, flags: JSON_THROW_ON_ERROR) : null,
        );
    }
}
