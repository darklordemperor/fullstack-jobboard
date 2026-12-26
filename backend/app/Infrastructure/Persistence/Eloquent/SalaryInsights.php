<?php

namespace App\Infrastructure\Persistence\Eloquent;

use App\Domain\JobListings\Enums\EmploymentType;
use App\Domain\JobListings\Enums\JobListingStatus;
use App\Models\JobListing;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

/** Typical advertised salaries. Small groups are left out, so nobody can tell what one company pays. */
final class SalaryInsights
{
    public const int MONTHS = 12;

    public const int MINIMUM_JOBS = 5;

    public const int MINIMUM_COMPANIES = 3;

    private const int MAX_ROWS = 100;

    /**
     * @return array{categories: list<string>, groups: list<array<string, int|string|null>>}
     */
    public function read(?string $category): array
    {
        // Fresh for an hour. After that one visitor's request renews it while everyone still gets the last answer.
        $all = Cache::flexible('salary-insights', [3600, 86400], fn (): array => [...$this->groups(['category']), ...$this->groups(['category', 'location'])]);
        $totals = array_values(array_filter($all, static fn (array $group): bool => $group['location'] === null));

        return [
            'categories' => array_column($totals, 'category'),
            'groups' => array_slice($category === null ? $totals : array_values(array_filter($all, static fn (array $group): bool => $group['category'] === $category)), 0, self::MAX_ROWS),
        ];
    }

    /**
     * @param  list<string>  $columns
     * @return list<array<string, int|string|null>>
     */
    private function groups(array $columns): array
    {
        $by = implode(', ', $columns);
        // Twice the middle of the advertised range, which keeps every number whole.
        $middle = 'salary_minimum + salary_maximum';
        $numbered = JobListing::query()
            ->whereIn('status', [JobListingStatus::Published->value, JobListingStatus::Closed->value])
            ->where('published_at', '>=', now()->subMonths(self::MONTHS))
            ->whereNull('moderation_hidden_at')
            ->whereNotIn('employment_type', [EmploymentType::PartTime->value, EmploymentType::Internship->value])
            ->where('salary_maximum', '>', 0)
            ->whereHas('employer', static fn (Builder $employer) => $employer->whereNull('suspended_at'))
            ->select([...$columns, 'employer_id'])
            ->selectRaw("{$middle} as middle")
            ->selectRaw("row_number() over (partition by {$by} order by {$middle}, id) as position")
            ->selectRaw("count(*) over (partition by {$by}) as jobs")
            ->selectRaw("count(*) over (partition by {$by}, employer_id) as own");
        $quarter = static fn (int $part): string => "max(case when position * 4 >= jobs * {$part} and (position - 1) * 4 < jobs * {$part} then middle end)";

        return DB::query()->fromSub($numbered, 'numbered')->select($columns)
            ->selectRaw("max(jobs) as total, {$quarter(1)} as low, {$quarter(2)} as median, {$quarter(3)} as high")
            ->groupBy($columns)
            ->havingRaw('max(jobs) >= ? and count(distinct employer_id) >= ? and max(own) * 2 <= max(jobs)', [self::MINIMUM_JOBS, self::MINIMUM_COMPANIES])
            ->orderByDesc('total')->orderBy('category')->get()
            ->map(static fn (object $row): array => [
                'category' => $row->category, 'location' => $row->location ?? null, 'jobs' => (int) $row->total,
                'low' => self::salary($row->low), 'median' => self::salary($row->median), 'high' => self::salary($row->high),
            ])->values()->all();
    }

    /** An exact amount could point to one job, so amounts are rounded to 500. */
    private static function salary(int|string $middle): int
    {
        return (int) round((int) $middle / 1000) * 500;
    }
}
